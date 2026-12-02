import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  DOCUMENT_KEYS,
  DRIVER_DOCUMENT_KEYS,
  DRIVER_STATUSES,
  MAINTENANCE_TYPES,
  TASK_STATUSES,
  VEHICLE_STATUSES,
  VEHICLE_TYPES,
  type ActivityEntry,
  type AppData,
  type AutoBackupResult,
  type DatabaseSchema,
  type DemoDataResult,
  type DocumentKey,
  type Driver,
  type DriverDocumentKey,
  type DriverDocuments,
  type DriverInput,
  type DriverStatus,
  type FollowUpTask,
  type FollowUpTaskInput,
  type HealthCheckResult,
  type MaintenanceEntry,
  type MaintenanceInput,
  type MaintenanceType,
  type NotificationSettings,
  type RenewalInput,
  type SystemSettings,
  type TaskStatus,
  type Vehicle,
  type VehicleDocuments,
  type VehicleInput,
  type VehicleStatus,
  type VehicleType,
} from '../shared/types';

const DB_VERSION = 6;
const MAX_ACTIVITY_ENTRIES = 500;
const MAX_AUTO_BACKUPS = 7;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Dată ISO (YYYY-MM-DD) relativă la ziua curentă a sistemului. */
function isoDaysFromToday(days: number): string {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function vehicleDocs(values: Partial<VehicleDocuments> = {}): VehicleDocuments {
  const documents = {} as VehicleDocuments;
  for (const key of DOCUMENT_KEYS) documents[key] = values[key] ?? null;
  return documents;
}

function driverDocs(values: Partial<DriverDocuments> = {}): DriverDocuments {
  const documents = {} as DriverDocuments;
  for (const key of DRIVER_DOCUMENT_KEYS) documents[key] = values[key] ?? null;
  return documents;
}

function emptySchema(): DatabaseSchema {
  return {
    version: DB_VERSION,
    vehicles: [],
    drivers: [],
    maintenance: [],
    tasks: [],
    activity: [],
    lastBackupAt: null,
    notificationSettings: { enabled: false, time: '08:00' },
    systemSettings: {
      autoBackupEnabled: false,
      autoBackupTime: '03:00',
      lastAutoBackupAt: null,
      lastHealthCheckAt: null,
      healthOk: true,
      healthMessage: 'Baza de date locală nu a fost încă verificată.',
    },
  };
}

function normalizeNotificationSettings(value: unknown): NotificationSettings {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const time = typeof raw.time === 'string' && TIME_PATTERN.test(raw.time) ? raw.time : '08:00';
  return { enabled: raw.enabled === true, time };
}

function normalizeSystemSettings(value: unknown): SystemSettings {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const time = typeof raw.autoBackupTime === 'string' && TIME_PATTERN.test(raw.autoBackupTime)
    ? raw.autoBackupTime
    : '03:00';
  return {
    autoBackupEnabled: raw.autoBackupEnabled === true,
    autoBackupTime: time,
    lastAutoBackupAt: typeof raw.lastAutoBackupAt === 'string' ? raw.lastAutoBackupAt : null,
    lastHealthCheckAt: typeof raw.lastHealthCheckAt === 'string' ? raw.lastHealthCheckAt : null,
    healthOk: raw.healthOk !== false,
    healthMessage:
      typeof raw.healthMessage === 'string' && raw.healthMessage
        ? raw.healthMessage
        : 'Baza de date locală nu a fost încă verificată.',
  };
}

function normalizeVehicleStatus(value: unknown): VehicleStatus {
  return VEHICLE_STATUSES.includes(value as VehicleStatus) ? (value as VehicleStatus) : 'Activ';
}

function normalizeTaskStatus(value: unknown): TaskStatus {
  return TASK_STATUSES.includes(value as TaskStatus) ? (value as TaskStatus) : 'De făcut';
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function timestampForFileName(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Bază de date JSON complet locală. Toate scrierile sunt atomice (scriere în
 * fișier temporar + rename) pentru a nu pierde date în caz de întrerupere.
 */
export class JsonDatabase {
  readonly filePath: string;
  private data: DatabaseSchema;

  constructor(filePath: string) {
    this.filePath = filePath;
    fs.mkdirSync(path.dirname(filePath), { recursive: true });

    if (!fs.existsSync(filePath)) {
      this.data = emptySchema();
      this.persist();
      return;
    }

    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<DatabaseSchema>;
      const vehicles = Array.isArray(parsed.vehicles) ? parsed.vehicles : [];
      const maintenance = Array.isArray(parsed.maintenance)
        ? parsed.maintenance
            .map((entry) => this.normalizeStoredMaintenance(entry))
            .filter((entry): entry is MaintenanceEntry => entry !== null)
            .filter((entry) => vehicles.some((vehicle) => vehicle.id === entry.vehicleId))
        : [];
      this.data = {
        ...emptySchema(),
        version: DB_VERSION,
        lastBackupAt: typeof parsed.lastBackupAt === 'string' ? parsed.lastBackupAt : null,
        notificationSettings: normalizeNotificationSettings(parsed.notificationSettings),
        systemSettings: normalizeSystemSettings(parsed.systemSettings),
        vehicles: vehicles.map((vehicle) => this.normalizeStoredVehicle(vehicle)),
        drivers: Array.isArray(parsed.drivers)
          ? parsed.drivers.map((driver) => this.normalizeStoredDriver(driver))
          : [],
        maintenance,
        tasks: Array.isArray(parsed.tasks)
          ? parsed.tasks
              .map((task) => this.normalizeStoredTask(task))
              .filter((task): task is FollowUpTask => task !== null)
          : [],
        activity: Array.isArray(parsed.activity)
          ? parsed.activity
              .map((entry) => this.normalizeStoredActivity(entry))
              .filter((entry): entry is ActivityEntry => entry !== null)
              .slice(0, MAX_ACTIVITY_ENTRIES)
          : [],
      };
      if (parsed.version !== DB_VERSION) {
        this.persist();
      }
    } catch {
      const backup = `${filePath}.corupt-${Date.now()}.json`;
      fs.renameSync(filePath, backup);
      this.data = emptySchema();
      this.persist();
    }
  }

  getDatabasePath(): string {
    return this.filePath;
  }



  getData(): AppData {
    return {
      vehicles: clone(this.data.vehicles),
      drivers: clone(this.data.drivers),
      maintenance: clone(this.data.maintenance),
      tasks: clone(this.data.tasks),
      activity: clone(this.data.activity),
      systemSettings: clone(this.data.systemSettings),
      lastBackupAt: this.data.lastBackupAt,
    };
  }

  /** Înregistrează o acțiune în jurnalul local de audit (maxim 500 de intrări). */
  private log(action: string, label: string, details = ''): void {
    this.data.activity.unshift({
      id: randomUUID(),
      at: new Date().toISOString(),
      action,
      label,
      details,
    });
    if (this.data.activity.length > MAX_ACTIVITY_ENTRIES) {
      this.data.activity.length = MAX_ACTIVITY_ENTRIES;
    }
  }

  getNotificationSettings(): NotificationSettings {
    return clone(this.data.notificationSettings);
  }

  setNotificationSettings(input: NotificationSettings): NotificationSettings {
    this.data.notificationSettings = normalizeNotificationSettings(input);
    this.persist();
    return clone(this.data.notificationSettings);
  }

  // ---------------------------------------------------------------- Vehicule

  createVehicle(input: VehicleInput): Vehicle {
    const now = new Date().toISOString();
    const vehicle: Vehicle = {
      id: randomUUID(),
      plate: this.normalizePlate(input.plate),
      type: this.normalizeVehicleType(input.type),
      model: String(input.model ?? '').trim(),
      mileage: this.normalizeMileage(input.mileage),
      status: normalizeVehicleStatus(input.status),
      documents: this.normalizeDocuments(DOCUMENT_KEYS, input.documents),
      createdAt: now,
      updatedAt: now,
    };
    this.data.vehicles.push(vehicle);
    this.log('vehicul.create', `Vehicul adăugat: ${vehicle.plate}`, vehicle.model);
    this.persist();
    return clone(vehicle);
  }

  updateVehicle(vehicle: Vehicle): Vehicle {
    const index = this.data.vehicles.findIndex((item) => item.id === vehicle.id);
    if (index === -1) {
      throw new Error('Vehiculul nu a fost găsit în baza de date.');
    }
    const updated: Vehicle = {
      ...this.data.vehicles[index],
      plate: this.normalizePlate(vehicle.plate),
      type: this.normalizeVehicleType(vehicle.type),
      model: String(vehicle.model ?? '').trim(),
      mileage: this.normalizeMileage(vehicle.mileage),
      status: normalizeVehicleStatus(vehicle.status),
      documents: this.normalizeDocuments(DOCUMENT_KEYS, vehicle.documents),
      updatedAt: new Date().toISOString(),
    };
    this.data.vehicles[index] = updated;
    this.log('vehicul.update', `Vehicul actualizat: ${updated.plate}`, `Status: ${updated.status}`);
    this.persist();
    return clone(updated);
  }

  deleteVehicle(id: string): void {
    const removed = this.data.vehicles.find((item) => item.id === id);
    const before = this.data.vehicles.length;
    this.data.vehicles = this.data.vehicles.filter((item) => item.id !== id);
    if (this.data.vehicles.length === before) {
      throw new Error('Vehiculul nu a fost găsit în baza de date.');
    }
    this.data.maintenance = this.data.maintenance.filter((entry) => entry.vehicleId !== id);
    this.log('vehicul.delete', `Vehicul șters: ${removed?.plate ?? id}`);
    this.persist();
  }

  // ------------------------------------------------------------------ Șoferi

  createDriver(input: DriverInput): Driver {
    const now = new Date().toISOString();
    const driver: Driver = {
      id: randomUUID(),
      fullName: this.normalizeFullName(input.fullName),
      phone: String(input.phone ?? '').trim(),
      assignedVehicleId: this.normalizeAssignedVehicle(input.assignedVehicleId),
      status: this.normalizeDriverStatus(input.status),
      documents: this.normalizeDocuments(DRIVER_DOCUMENT_KEYS, input.documents),
      createdAt: now,
      updatedAt: now,
    };
    this.data.drivers.push(driver);
    this.log('sofer.create', `Șofer adăugat: ${driver.fullName}`);
    this.persist();
    return clone(driver);
  }

  updateDriver(driver: Driver): Driver {
    const index = this.data.drivers.findIndex((item) => item.id === driver.id);
    if (index === -1) {
      throw new Error('Șoferul nu a fost găsit în baza de date.');
    }
    const updated: Driver = {
      ...this.data.drivers[index],
      fullName: this.normalizeFullName(driver.fullName),
      phone: String(driver.phone ?? '').trim(),
      assignedVehicleId: this.normalizeAssignedVehicle(driver.assignedVehicleId),
      status: this.normalizeDriverStatus(driver.status),
      documents: this.normalizeDocuments(DRIVER_DOCUMENT_KEYS, driver.documents),
      updatedAt: new Date().toISOString(),
    };
    this.data.drivers[index] = updated;
    this.log('sofer.update', `Șofer actualizat: ${updated.fullName}`, `Status: ${updated.status}`);
    this.persist();
    return clone(updated);
  }

  deleteDriver(id: string): void {
    const removed = this.data.drivers.find((item) => item.id === id);
    const before = this.data.drivers.length;
    this.data.drivers = this.data.drivers.filter((item) => item.id !== id);
    if (this.data.drivers.length === before) {
      throw new Error('Șoferul nu a fost găsit în baza de date.');
    }
    this.log('sofer.delete', `Șofer șters: ${removed?.fullName ?? id}`);
    this.persist();
  }

  // ------------------------------------------------ Jurnal Mentenanță (HDD)

  createMaintenance(input: MaintenanceInput): MaintenanceEntry {
    if (!this.data.vehicles.some((vehicle) => vehicle.id === input.vehicleId)) {
      throw new Error('Vehiculul selectat nu există în baza de date locală.');
    }
    const now = new Date().toISOString();
    const entry: MaintenanceEntry = {
      id: randomUUID(),
      vehicleId: input.vehicleId,
      date: this.normalizeMaintenanceDate(input.date),
      type: this.normalizeMaintenanceType(input.type),
      mileage: this.normalizeMileage(input.mileage),
      service: String(input.service ?? '').trim(),
      cost: this.normalizeMaintenanceCost(input.cost),
      notes: String(input.notes ?? '').trim(),
      createdAt: now,
      updatedAt: now,
    };
    this.data.maintenance.push(entry);
    this.log('mentenanta.create', `Intervenție adăugată: ${entry.type}`, `${entry.date} · ${entry.cost.toFixed(2)} RON`);
    this.persist();
    return clone(entry);
  }

  updateMaintenance(entry: MaintenanceEntry): MaintenanceEntry {
    const index = this.data.maintenance.findIndex((item) => item.id === entry.id);
    if (index === -1) {
      throw new Error('Intervenția nu a fost găsită în jurnalul de mentenanță.');
    }
    if (!this.data.vehicles.some((vehicle) => vehicle.id === entry.vehicleId)) {
      throw new Error('Vehiculul selectat nu există în baza de date locală.');
    }
    const updated: MaintenanceEntry = {
      ...this.data.maintenance[index],
      vehicleId: entry.vehicleId,
      date: this.normalizeMaintenanceDate(entry.date),
      type: this.normalizeMaintenanceType(entry.type),
      mileage: this.normalizeMileage(entry.mileage),
      service: String(entry.service ?? '').trim(),
      cost: this.normalizeMaintenanceCost(entry.cost),
      notes: String(entry.notes ?? '').trim(),
      updatedAt: new Date().toISOString(),
    };
    this.data.maintenance[index] = updated;
    this.log('mentenanta.update', `Intervenție actualizată: ${updated.type}`, updated.date);
    this.persist();
    return clone(updated);
  }

  deleteMaintenance(id: string): void {
    const removed = this.data.maintenance.find((entry) => entry.id === id);
    const before = this.data.maintenance.length;
    this.data.maintenance = this.data.maintenance.filter((entry) => entry.id !== id);
    if (this.data.maintenance.length === before) {
      throw new Error('Intervenția nu a fost găsită în jurnalul de mentenanță.');
    }
    this.log('mentenanta.delete', `Intervenție ștearsă: ${removed?.type ?? id}`);
    this.persist();
  }

  // --------------------------------------------------- Sarcini de urmărire

  createTask(input: FollowUpTaskInput): FollowUpTask {
    const now = new Date().toISOString();
    const task: FollowUpTask = {
      id: randomUUID(),
      title: this.normalizeTaskTitle(input.title),
      details: String(input.details ?? '').trim(),
      dueDate: this.normalizeTaskDate(input.dueDate),
      status: normalizeTaskStatus(input.status ?? 'De făcut'),
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    };
    this.data.tasks.push(task);
    this.log('sarcina.create', `Sarcină adăugată: ${task.title}`, task.dueDate ?? 'fără termen');
    this.persist();
    return clone(task);
  }

  updateTask(task: FollowUpTask): FollowUpTask {
    const index = this.data.tasks.findIndex((item) => item.id === task.id);
    if (index === -1) throw new Error('Sarcina nu a fost găsită în baza de date.');
    const status = normalizeTaskStatus(task.status);
    const updated: FollowUpTask = {
      ...this.data.tasks[index],
      title: this.normalizeTaskTitle(task.title),
      details: String(task.details ?? '').trim(),
      dueDate: this.normalizeTaskDate(task.dueDate),
      status,
      completedAt: status === 'Finalizată' ? this.data.tasks[index].completedAt ?? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    };
    this.data.tasks[index] = updated;
    this.log('sarcina.update', `Sarcină actualizată: ${updated.title}`, `Status: ${updated.status}`);
    this.persist();
    return clone(updated);
  }

  deleteTask(id: string): void {
    const removed = this.data.tasks.find((item) => item.id === id);
    const before = this.data.tasks.length;
    this.data.tasks = this.data.tasks.filter((item) => item.id !== id);
    if (this.data.tasks.length === before) throw new Error('Sarcina nu a fost găsită în baza de date.');
    this.log('sarcina.delete', `Sarcină ștearsă: ${removed?.title ?? id}`);
    this.persist();
  }

  // --------------------------------- Auto-backup local & sănătate bază (v6)

  getSystemSettings(): SystemSettings {
    return clone(this.data.systemSettings);
  }

  setAutoBackup(enabled: boolean, time: string): SystemSettings {
    const safeTime = TIME_PATTERN.test(time) ? time : this.data.systemSettings.autoBackupTime;
    this.data.systemSettings = {
      ...this.data.systemSettings,
      autoBackupEnabled: Boolean(enabled),
      autoBackupTime: safeTime,
    };
    this.log(
      'sistem.autoBackup',
      enabled ? 'Auto-backup zilnic activat' : 'Auto-backup zilnic dezactivat',
      enabled ? `Ora ${safeTime}` : '',
    );
    this.persist();
    return clone(this.data.systemSettings);
  }

    /** Copie locala in folderul `backups` din userData, pastrand ultimele 7 fisiere. */
  createAutoBackup(): AutoBackupResult {
    try {
      const directory = path.join(path.dirname(this.filePath), 'backups');
      fs.mkdirSync(directory, { recursive: true });
      const filePath = path.join(directory, `database-${timestampForFileName()}.json`);
      fs.writeFileSync(filePath, JSON.stringify(this.data, null, 2), 'utf8');

      const files = fs
        .readdirSync(directory)
        .filter((name) => /^database-.*\.json$/.test(name))
        .map((name) => ({ name, full: path.join(directory, name) }))
        .sort((left, right) => right.name.localeCompare(left.name));
      for (const file of files.slice(MAX_AUTO_BACKUPS)) {
        try {
          fs.unlinkSync(file.full);
        } catch {
          // Un fișier blocat nu trebuie să eșueze backupul curent.
        }
      }

      this.data.systemSettings.lastAutoBackupAt = new Date().toISOString();
      this.log('sistem.autoBackup', 'Copie automată locală creată', path.basename(filePath));
      this.persist();
      return { ok: true, filePath, kept: Math.min(files.length + 1, MAX_AUTO_BACKUPS) };
    } catch (reason) {
      return { ok: false, error: reason instanceof Error ? reason.message : String(reason) };
    }
  }

  /** Verifică integritatea fișierului JSON și a legăturilor dintre înregistrări. */
  checkHealth(): HealthCheckResult {
    const issues: string[] = [];
    let parsed: Partial<DatabaseSchema> | null = null;
    try {
      parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<DatabaseSchema>;
    } catch {
      issues.push('Fișierul JSON nu poate fi citit sau parsing-ul eșuează.');
    }

    if (parsed) {
      for (const key of ['vehicles', 'drivers', 'maintenance', 'tasks', 'activity'] as const) {
        if (!Array.isArray(parsed[key])) issues.push(`Colecția ${key} lipsește sau este invalidă.`);
      }
      const vehicleIds = new Set((parsed.vehicles ?? []).map((vehicle) => vehicle.id));
      for (const driver of parsed.drivers ?? []) {
        if (driver.assignedVehicleId && !vehicleIds.has(driver.assignedVehicleId)) {
          issues.push(`Șoferul „${driver.fullName}” are un vehicul alocat inexistent.`);
        }
      }
      for (const entry of parsed.maintenance ?? []) {
        if (!vehicleIds.has(entry.vehicleId)) {
          issues.push(`O intervenție de mentenanță referă un vehicul inexistent.`);
        }
      }
    }

    const checkedAt = new Date().toISOString();
    const ok = issues.length === 0;
    const message = ok
      ? 'Bază de date verificată — toate înregistrările sunt coerente.'
      : `Bază de date cu ${issues.length} problem${issues.length === 1 ? 'ă' : 'e'} detectată${issues.length === 1 ? '' : 'e'}.`;
    this.data.systemSettings = {
      ...this.data.systemSettings,
      lastHealthCheckAt: checkedAt,
      healthOk: ok,
      healthMessage: message,
    };
    this.log(ok ? 'sistem.sanatate' : 'sistem.sanatateEroare', message, issues.slice(0, 3).join(' | '));
    this.persist();
    return { ok, message, checkedAt, issues };
  }

  // --------------------------------------------------- Reînnoire acte (rapid)

  renewDocument(input: RenewalInput): void {
    const newExpiry = String(input.newExpiry ?? '');
    if (!DATE_PATTERN.test(newExpiry) || Number.isNaN(new Date(newExpiry).getTime())) {
      throw new Error('Data de expirare introdusă nu este validă.');
    }
    const now = new Date().toISOString();
    let entityLabel = input.entityId;

    if (input.entityType === 'vehicle') {
      if (!DOCUMENT_KEYS.includes(input.documentKey as DocumentKey)) {
        throw new Error('Documentul vehiculului nu este valid.');
      }
      const index = this.data.vehicles.findIndex((item) => item.id === input.entityId);
      if (index === -1) throw new Error('Vehiculul nu a fost găsit în baza de date.');
      const vehicle = this.data.vehicles[index];
      entityLabel = vehicle.plate;
      this.data.vehicles[index] = {
        ...vehicle,
        documents: { ...vehicle.documents, [input.documentKey]: newExpiry },
        updatedAt: now,
      };
    } else if (input.entityType === 'driver') {
      if (!DRIVER_DOCUMENT_KEYS.includes(input.documentKey as DriverDocumentKey)) {
        throw new Error('Documentul șoferului nu este valid.');
      }
      const index = this.data.drivers.findIndex((item) => item.id === input.entityId);
      if (index === -1) throw new Error('Șoferul nu a fost găsit în baza de date.');
      const driver = this.data.drivers[index];
      entityLabel = driver.fullName;
      this.data.drivers[index] = {
        ...driver,
        documents: { ...driver.documents, [input.documentKey]: newExpiry },
        updatedAt: now,
      };
    } else {
      throw new Error('Tipul entității nu este valid.');
    }

    this.log('document.renew', `Act reînnoit: ${input.documentKey} — ${entityLabel}`, newExpiry);
    this.persist();
  }

  // ------------------------------------------------------------- Backup HDD

  exportBackup(): {
    format: string;
    version: number;
    exportedAt: string;
    vehicles: Vehicle[];
    drivers: Driver[];
    maintenance: MaintenanceEntry[];
    tasks: FollowUpTask[];
  } {
    return {
      format: 'flota-si-soferi-backup',
      version: DB_VERSION,
      exportedAt: new Date().toISOString(),
      vehicles: clone(this.data.vehicles),
      drivers: clone(this.data.drivers),
      maintenance: clone(this.data.maintenance),
      tasks: clone(this.data.tasks),
    };
  }

  markBackupExported(): void {
    this.data.lastBackupAt = new Date().toISOString();
    this.log('backup.export', 'Copie de siguranță exportată pe disc');
    this.persist();
  }

  /** Validează și normalizează un fișier de backup fără a modifica baza curentă. */
  parseBackup(raw: unknown): {
    vehicles: Vehicle[];
    drivers: Driver[];
    maintenance: MaintenanceEntry[];
    tasks: FollowUpTask[];
    exportedAt: string | null;
  } {
    if (!raw || typeof raw !== 'object') {
      throw new Error('Fișierul selectat nu conține un obiect JSON valid.');
    }
    const payload = raw as Record<string, unknown>;
    if (!Array.isArray(payload.vehicles) || !Array.isArray(payload.drivers)) {
      throw new Error('Fisierul nu este o copie de siguranta valida pentru Flota si Soferi.');
    }

    const format = typeof payload.format === 'string' ? payload.format : '';
    if (format && format !== 'flota-si-soferi-backup' && format !== 'cosmos-niga-backup') {
      throw new Error('Fisierul nu este o copie de siguranta valida pentru Flota si Soferi.');
    }

    const vehicles = payload.vehicles.map((item, index) => this.normalizeBackupVehicle(item, index + 1));
    const drivers = payload.drivers.map((item, index) =>
      this.normalizeBackupDriver(item, vehicles, index + 1),
    );
    const maintenance = Array.isArray(payload.maintenance)
      ? payload.maintenance.map((item, index) =>
          this.normalizeBackupMaintenance(item, vehicles, index + 1),
        )
      : [];
    const tasks = Array.isArray(payload.tasks)
      ? payload.tasks
          .map((task, index) => this.normalizeBackupTask(task, index + 1))
          .filter((task): task is FollowUpTask => task !== null)
      : [];
    return {
      vehicles,
      drivers,
      maintenance,
      tasks,
      exportedAt: typeof payload.exportedAt === 'string' ? payload.exportedAt : null,
    };
  }

  /** Inlocuieste datele curente cu cele din backup. */
  importBackup(raw: unknown): { vehicles: number; drivers: number; maintenance: number; tasks: number } {
    const parsed = this.parseBackup(raw);
    this.data.vehicles = parsed.vehicles;
    this.data.drivers = parsed.drivers;
    this.data.maintenance = parsed.maintenance;
    this.data.tasks = parsed.tasks;
    this.log('backup.import', 'Date restaurate din fișierul de siguranță');
    this.persist();
    return {
      vehicles: parsed.vehicles.length,
      drivers: parsed.drivers.length,
      maintenance: parsed.maintenance.length,
      tasks: parsed.tasks.length,
    };
  }

  // -------------------------------------------------- Date demonstrative

  /**
   * Înlocuiește datele curente cu un set realist de test, cu termene calculate
   * fata de data de azi, astfel incat alertele sa apara imediat.
   */
  loadDemoData(): DemoDataResult {
    const now = new Date().toISOString();

    const capTractor: Vehicle = {
      id: randomUUID(),
      plate: 'SV-01-CNL',
      type: 'Cap Tractor',
      model: 'Volvo FH 500',
      mileage: 420_500,
      status: 'Activ',
      documents: vehicleDocs({
        rca: isoDaysFromToday(12),
        casco: isoDaysFromToday(210),
        itp: isoDaysFromToday(-5),
        rovinieta: isoDaysFromToday(35),
        tahograf: isoDaysFromToday(95),
        cmr: isoDaysFromToday(150),
        copieConformaLicenta: isoDaysFromToday(280),
        agreareAdr: isoDaysFromToday(240),
      }),
      createdAt: now,
      updatedAt: now,
    };

    const semiremorca: Vehicle = {
      id: randomUUID(),
      plate: 'SV-02-CNL',
      type: 'Semiremorcă',
      model: 'Schmitz Cargobull',
      mileage: 238_400,
      status: 'Activ',
      documents: vehicleDocs({
        rca: isoDaysFromToday(165),
        casco: isoDaysFromToday(190),
        itp: isoDaysFromToday(140),
        rovinieta: isoDaysFromToday(25),
        tahograf: isoDaysFromToday(120),
        cmr: isoDaysFromToday(175),
        copieConformaLicenta: isoDaysFromToday(260),
        agreareAdr: null,
      }),
      createdAt: now,
      updatedAt: now,
    };

    const actros: Vehicle = {
      id: randomUUID(),
      plate: 'SV-03-CNL',
      type: 'Cap Tractor',
      model: 'Mercedes-Benz Actros',
      mileage: 185_000,
      status: 'În service',
      documents: vehicleDocs({
        rca: isoDaysFromToday(230),
        casco: isoDaysFromToday(250),
        itp: isoDaysFromToday(270),
        rovinieta: isoDaysFromToday(215),
        tahograf: isoDaysFromToday(240),
        cmr: isoDaysFromToday(260),
        copieConformaLicenta: isoDaysFromToday(300),
        agreareAdr: isoDaysFromToday(290),
      }),
      createdAt: now,
      updatedAt: now,
    };

    const master: Vehicle = {
      id: randomUUID(),
      plate: 'SV-04-CNL',
      type: 'Autoutilitară 3.5t',
      model: 'Renault Master',
      mileage: 95_000,
      status: 'Activ',
      documents: vehicleDocs({
        rca: isoDaysFromToday(190),
        casco: isoDaysFromToday(200),
        itp: isoDaysFromToday(220),
        rovinieta: isoDaysFromToday(205),
        tahograf: isoDaysFromToday(-2),
        cmr: null,
        copieConformaLicenta: isoDaysFromToday(240),
        agreareAdr: null,
      }),
      createdAt: now,
      updatedAt: now,
    };

    const vehicles = [capTractor, semiremorca, actros, master];
    const drivers: Driver[] = [
      {
        id: randomUUID(),
        fullName: 'Ion Popescu',
        phone: '0722 111 222',
        assignedVehicleId: capTractor.id,
        status: 'În Cursă',
        documents: driverDocs({
          permisConducere: isoDaysFromToday(400),
          atestatProfessional: isoDaysFromToday(300),
          cardTahograf: isoDaysFromToday(220),
          avizMedical: isoDaysFromToday(9),
          avizPsihologic: isoDaysFromToday(180),
          carteIdentitate: isoDaysFromToday(900),
          adrSofer: isoDaysFromToday(260),
        }),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: randomUUID(),
        fullName: 'Vasile Munteanu',
        phone: '0744 333 444',
        assignedVehicleId: actros.id,
        status: 'Activ',
        documents: driverDocs({
          permisConducere: isoDaysFromToday(420),
          atestatProfessional: isoDaysFromToday(150),
          cardTahograf: isoDaysFromToday(310),
          avizMedical: isoDaysFromToday(210),
          avizPsihologic: isoDaysFromToday(190),
          carteIdentitate: isoDaysFromToday(800),
          adrSofer: isoDaysFromToday(-3),
        }),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: randomUUID(),
        fullName: 'Andrei Rusu',
        phone: '0755 666 777',
        assignedVehicleId: master.id,
        status: 'Concediu',
        documents: driverDocs({
          permisConducere: isoDaysFromToday(500),
          atestatProfessional: isoDaysFromToday(420),
          cardTahograf: isoDaysFromToday(400),
          avizMedical: isoDaysFromToday(410),
          avizPsihologic: isoDaysFromToday(430),
          carteIdentitate: isoDaysFromToday(950),
          adrSofer: null,
        }),
        createdAt: now,
        updatedAt: now,
      },
    ];

    const maintenance: MaintenanceEntry[] = [
      {
        id: randomUUID(),
        vehicleId: capTractor.id,
        date: isoDaysFromToday(-45),
        type: 'Revizie Ulei/Filtre',
        mileage: 418_900,
        service: 'Service Auto Nord SRL',
        cost: 1_650.75,
        notes: 'Ulei motor 10W-40, filtre ulei, aer și combustibil.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: randomUUID(),
        vehicleId: capTractor.id,
        date: isoDaysFromToday(-160),
        type: 'Frâne',
        mileage: 412_300,
        service: 'Atelier Vehicule Comerciale Cluj',
        cost: 980.5,
        notes: 'Plăcuțe și discuri față, înlocuire lichid de frână.',
        createdAt: now,
        updatedAt: now,
      },
    ];

    const tasks: FollowUpTask[] = [
      {
        id: randomUUID(),
        title: 'Sună șoferul pentru permis',
        details: 'Verifică termenul de valabilitate și solicită o copie actualizată.',
        dueDate: isoDaysFromToday(3),
        status: 'De făcut',
        createdAt: now,
        updatedAt: now,
        completedAt: null,
      },
      {
        id: randomUUID(),
        title: 'Programează revizia SV-03',
        details: 'Vehiculul este în service; stabilește data și bugetul pentru revizie.',
        dueDate: isoDaysFromToday(10),
        status: 'În lucru',
        createdAt: now,
        updatedAt: now,
        completedAt: null,
      },
      {
        id: randomUUID(),
        title: 'Depune documentele ADR',
        details: 'Dosar complet pentru autorizarea transportului de mărfuri periculoase.',
        dueDate: isoDaysFromToday(-1),
        status: 'De făcut',
        createdAt: now,
        updatedAt: now,
        completedAt: null,
      },
    ];

    this.data.vehicles = vehicles;
    this.data.drivers = drivers;
    this.data.maintenance = maintenance;
    this.data.tasks = tasks;
    this.data.lastBackupAt = null;
    this.log('demo.load', 'Date demonstrative încărcate', `${vehicles.length} vehicule · ${drivers.length} șoferi`);
    this.persist();

    return {
      vehicles: vehicles.length,
      drivers: drivers.length,
      maintenance: maintenance.length,
      tasks: tasks.length,
    };
  }

  /** Sterge toate datele de test/reale, pastrand preferintele si jurnalul de audit. */
  resetAllData(): void {
    const notificationSettings = this.data.notificationSettings;
    const systemSettings = this.data.systemSettings;
    const activity = this.data.activity;
    this.data = { ...emptySchema() };
    this.data.notificationSettings = notificationSettings;
    this.data.systemSettings = systemSettings;
    this.data.activity = activity;
    this.log('demo.reset', 'Toate datele au fost sterse (reset)');
    this.persist();
  }

  // ------------------------------------------------------------ Validări

  private normalizePlate(value: string): string {
    const plate = String(value ?? '').trim().toUpperCase();
    if (!plate) {
      throw new Error('Numărul de înmatriculare este obligatoriu.');
    }
    return plate;
  }

  private normalizeVehicleType(value: string): Vehicle['type'] {
    if (!VEHICLE_TYPES.includes(value as Vehicle['type'])) {
      throw new Error('Tipul vehiculului nu este valid.');
    }
    return value as Vehicle['type'];
  }

  private normalizeMileage(value: number): number {
    const mileage = Number(value);
    if (!Number.isFinite(mileage) || mileage < 0) {
      throw new Error('Kilometrajul trebuie să fie un număr pozitiv.');
    }
    return Math.round(mileage);
  }

  private normalizeFullName(value: string): string {
    const fullName = String(value ?? '').trim();
    if (!fullName) {
      throw new Error('Numele complet al șoferului este obligatoriu.');
    }
    return fullName;
  }

  private normalizeDriverStatus(value: string): DriverStatus {
    if (!DRIVER_STATUSES.includes(value as DriverStatus)) {
      throw new Error('Statusul șoferului nu este valid.');
    }
    return value as DriverStatus;
  }

  private normalizeTaskTitle(value: string): string {
    const title = String(value ?? '').trim();
    if (!title) throw new Error('Titlul sarcinii este obligatoriu.');
    return title;
  }

  private normalizeTaskDate(value: unknown): string | null {
    if (value === null || value === undefined || value === '') return null;
    const date = String(value);
    if (!DATE_PATTERN.test(date) || Number.isNaN(new Date(date).getTime())) {
      throw new Error('Data limită a sarcinii nu este validă.');
    }
    return date;
  }

  /** Migrare defensivă: vehiculele din fișiere vechi nu au câmpul `status`. */
  private normalizeStoredVehicle(value: Partial<Vehicle>): Vehicle {
    const now = new Date().toISOString();
    return {
      id: String(value.id ?? randomUUID()),
      plate: String(value.plate ?? ''),
      type: VEHICLE_TYPES.includes(value.type as VehicleType)
        ? (value.type as VehicleType)
        : 'Cap Tractor',
      model: String(value.model ?? '').trim(),
      mileage: this.normalizeMileage(value.mileage ?? 0),
      status: normalizeVehicleStatus(value.status),
      documents: this.normalizeDocuments(DOCUMENT_KEYS, value.documents),
      createdAt: value.createdAt ?? now,
      updatedAt: value.updatedAt ?? now,
    };
  }

  private normalizeStoredTask(value: unknown): FollowUpTask | null {
    try {
      const raw = value as Partial<FollowUpTask> | null;
      if (!raw || typeof raw !== 'object') return null;
      const now = new Date().toISOString();
      const status = normalizeTaskStatus(raw.status);
      return {
        id: typeof raw.id === 'string' && raw.id ? raw.id : randomUUID(),
        title: this.normalizeTaskTitle(String(raw.title ?? '')),
        details: String(raw.details ?? '').trim(),
        dueDate: this.normalizeTaskDate(raw.dueDate),
        status,
        completedAt: status === 'Finalizată' ? raw.completedAt ?? now : null,
        createdAt: raw.createdAt ?? now,
        updatedAt: raw.updatedAt ?? now,
      };
    } catch {
      return null;
    }
  }

  private normalizeStoredActivity(value: unknown): ActivityEntry | null {
    try {
      const raw = value as Partial<ActivityEntry> | null;
      if (!raw || typeof raw !== 'object') return null;
      return {
        id: typeof raw.id === 'string' && raw.id ? raw.id : randomUUID(),
        at: typeof raw.at === 'string' ? raw.at : new Date().toISOString(),
        action: String(raw.action ?? 'sistem.act'),
        label: String(raw.label ?? 'Acțiune înregistrată'),
        details: String(raw.details ?? ''),
      };
    } catch {
      return null;
    }
  }

  private normalizeBackupTask(value: unknown, index: number): FollowUpTask | null {
    try {
      const task = this.normalizeStoredTask(value);
      if (!task) throw new Error('intrare invalidă');
      return task;
    } catch (error) {
      throw new Error(`Sarcina #${index} din backup: ${messageOf(error)}`);
    }
  }

  private normalizeAssignedVehicle(value: string | null | undefined): string | null {
    if (!value) return null;
    const id = String(value);
    if (!this.data.vehicles.some((vehicle) => vehicle.id === id)) {
      throw new Error('Vehiculul alocat nu există în baza de date locală.');
    }
    return id;
  }

  private normalizeDocuments<T extends string>(
    keys: readonly T[],
    documents: Partial<Record<T, string | null>> | undefined,
  ): Record<T, string | null> {
    const result = {} as Record<T, string | null>;
    for (const key of keys) {
      const value = documents?.[key];
      result[key] =
        typeof value === 'string' && DATE_PATTERN.test(value) && !Number.isNaN(new Date(value).getTime())
          ? value
          : null;
    }
    return result;
  }

  private normalizeMaintenanceDate(value: string): string {
    const date = String(value ?? '');
    const match = DATE_PATTERN.exec(date);
    if (!match) {
      throw new Error('Data intervenției nu este validă.');
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const parsed = new Date(year, month - 1, day);
    if (
      parsed.getFullYear() !== year ||
      parsed.getMonth() !== month - 1 ||
      parsed.getDate() !== day
    ) {
      throw new Error('Data intervenției nu este validă.');
    }
    return date;
  }

  private normalizeMaintenanceType(value: string): MaintenanceType {
    if (!MAINTENANCE_TYPES.includes(value as MaintenanceType)) {
      throw new Error('Tipul intervenției nu este valid.');
    }
    return value as MaintenanceType;
  }

  private normalizeMaintenanceCost(value: number): number {
    const cost = Number(value);
    if (!Number.isFinite(cost) || cost < 0) {
      throw new Error('Costul trebuie să fie un număr pozitiv.');
    }
    return Math.round(cost * 100) / 100;
  }

  /** Migrare defensivă: ignoră înregistrările incomplete din fișiere mai vechi. */
  private normalizeStoredMaintenance(value: unknown): MaintenanceEntry | null {
    try {
      const raw = value as Partial<MaintenanceEntry> | null;
      if (!raw || typeof raw !== 'object') return null;
      const now = new Date().toISOString();
      return {
        id: typeof raw.id === 'string' && raw.id ? raw.id : randomUUID(),
        vehicleId: String(raw.vehicleId ?? ''),
        date: this.normalizeMaintenanceDate(String(raw.date ?? '')),
        type: this.normalizeMaintenanceType(String(raw.type ?? '')),
        mileage: this.normalizeMileage(raw.mileage ?? 0),
        service: String(raw.service ?? '').trim(),
        cost: this.normalizeMaintenanceCost(raw.cost ?? 0),
        notes: String(raw.notes ?? '').trim(),
        createdAt: raw.createdAt ?? now,
        updatedAt: raw.updatedAt ?? now,
      };
    } catch {
      return null;
    }
  }

  private normalizeBackupMaintenance(value: unknown, vehicles: Vehicle[], index: number): MaintenanceEntry {
    const raw = value as Partial<MaintenanceEntry> | null;
    if (!raw || typeof raw !== 'object') {
      throw new Error(`Intervenția #${index} din backup este invalidă.`);
    }
    try {
      const vehicleId = String(raw.vehicleId ?? '');
      if (!vehicles.some((vehicle) => vehicle.id === vehicleId)) {
        throw new Error('Vehiculul intervenției nu există în acest backup.');
      }
      const now = new Date().toISOString();
      return {
        id: typeof raw.id === 'string' && raw.id ? raw.id : randomUUID(),
        vehicleId,
        date: this.normalizeMaintenanceDate(String(raw.date ?? '')),
        type: this.normalizeMaintenanceType(String(raw.type ?? '')),
        mileage: this.normalizeMileage(raw.mileage ?? 0),
        service: String(raw.service ?? '').trim(),
        cost: this.normalizeMaintenanceCost(raw.cost ?? 0),
        notes: String(raw.notes ?? '').trim(),
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
      };
    } catch (error) {
      throw new Error(`Intervenția #${index} din backup: ${messageOf(error)}`);
    }
  }

  /** Migrare defensivă pentru fișiere create înainte de adăugarea modulului Șoferi. */
  private normalizeStoredDriver(driver: Partial<Driver> & { licenseExpiry?: string | null }): Driver {
    const now = new Date().toISOString();
    const legacyDocuments = driver.documents as Partial<Driver['documents']> | undefined;
    return {
      id: String(driver.id ?? randomUUID()),
      fullName: String(driver.fullName ?? '').trim(),
      phone: String(driver.phone ?? '').trim(),
      assignedVehicleId: typeof driver.assignedVehicleId === 'string' ? driver.assignedVehicleId : null,
      status: DRIVER_STATUSES.includes(driver.status as DriverStatus)
        ? (driver.status as DriverStatus)
        : 'Activ',
      documents: this.normalizeDocuments(DRIVER_DOCUMENT_KEYS, {
        ...legacyDocuments,
        permisConducere: legacyDocuments?.permisConducere ?? driver.licenseExpiry ?? null,
      }),
      createdAt: driver.createdAt ?? now,
      updatedAt: driver.updatedAt ?? now,
    };
  }

  private normalizeBackupVehicle(value: unknown, index: number): Vehicle {
    const raw = value as Partial<Vehicle> | null;
    if (!raw || typeof raw !== 'object') {
      throw new Error(`Vehiculul #${index} din backup este invalid.`);
    }
    try {
      const now = new Date().toISOString();
      return {
        id: typeof raw.id === 'string' && raw.id ? raw.id : randomUUID(),
        plate: this.normalizePlate(raw.plate ?? ''),
        type: this.normalizeVehicleType(raw.type ?? ''),
        model: String(raw.model ?? '').trim(),
        mileage: this.normalizeMileage(raw.mileage ?? 0),
        status: normalizeVehicleStatus(raw.status),
        documents: this.normalizeDocuments(DOCUMENT_KEYS, raw.documents),
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
      };
    } catch (error) {
      throw new Error(`Vehiculul #${index} din backup: ${messageOf(error)}`);
    }
  }

  private normalizeBackupDriver(
    value: unknown,
    vehicles: Vehicle[],
    index: number,
  ): Driver {
    const raw = value as (Partial<Driver> & {
      licenseExpiry?: string | null;
      firstName?: string;
      lastName?: string;
    }) | null;
    if (!raw || typeof raw !== 'object') {
      throw new Error(`Șoferul #${index} din backup este invalid.`);
    }
    try {
      const now = new Date().toISOString();
      const assignedVehicleId =
        typeof raw.assignedVehicleId === 'string' && raw.assignedVehicleId
          ? raw.assignedVehicleId
          : null;
      if (assignedVehicleId && !vehicles.some((vehicle) => vehicle.id === assignedVehicleId)) {
        throw new Error('Vehiculul alocat nu există în acest backup.');
      }
      const legacyDocuments = raw.documents as Partial<Driver['documents']> | undefined;
      const fullName = String(
        raw.fullName ??
          [raw.firstName, raw.lastName].filter(Boolean).join(' '),
      ).trim();
      return {
        id: typeof raw.id === 'string' && raw.id ? raw.id : randomUUID(),
        fullName: this.normalizeFullName(fullName),
        phone: String(raw.phone ?? '').trim(),
        assignedVehicleId,
        status: DRIVER_STATUSES.includes(raw.status as DriverStatus)
          ? (raw.status as DriverStatus)
          : 'Activ',
        documents: this.normalizeDocuments(DRIVER_DOCUMENT_KEYS, {
          ...legacyDocuments,
          permisConducere: legacyDocuments?.permisConducere ?? raw.licenseExpiry ?? null,
        }),
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
      };
    } catch (error) {
      throw new Error(`Șoferul #${index} din backup: ${messageOf(error)}`);
    }
  }

  private persist(): void {
    const temporary = `${this.filePath}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(temporary, this.filePath);
  }
}
