/** Tipuri împărțite între procesul principal Electron și interfața React. */

export const VEHICLE_TYPES = [
  'Cap Tractor',
  'Semiremorcă',
  'Dubă 3.5t',
  'Autoutilitară 3.5t',
  'Turism',
  'Moto',
] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];

/** Status operațional pentru vehicule (adăugat în schema v6). */
export const VEHICLE_STATUSES = ['Activ', 'În service', 'Retras'] as const;
export type VehicleStatus = (typeof VEHICLE_STATUSES)[number];

export const DOCUMENT_KEYS = [
  'rca',
  'casco',
  'itp',
  'rovinieta',
  'tahograf',
  'cmr',
  'copieConformaLicenta',
  'agreareAdr',
] as const;

export type DocumentKey = (typeof DOCUMENT_KEYS)[number];

export interface DocumentDefinition {
  key: DocumentKey;
  label: string;
  shortLabel: string;
  optional?: boolean;
}

export const DOCUMENTS: DocumentDefinition[] = [
  { key: 'rca', label: 'RCA', shortLabel: 'RCA' },
  { key: 'casco', label: 'CASCO', shortLabel: 'CASCO' },
  { key: 'itp', label: 'ITP', shortLabel: 'ITP' },
  { key: 'rovinieta', label: 'Rovinietă', shortLabel: 'ROV' },
  { key: 'tahograf', label: 'Verificare Tahograf', shortLabel: 'TAHO' },
  { key: 'cmr', label: 'Asigurare CMR', shortLabel: 'CMR' },
  {
    key: 'copieConformaLicenta',
    label: 'Copie Conformă Licență',
    shortLabel: 'CCL',
  },
  { key: 'agreareAdr', label: 'Agreare ADR', shortLabel: 'ADR', optional: true },
];

export type VehicleDocuments = Record<DocumentKey, string | null>;

export interface Vehicle {
  id: string;
  plate: string;
  type: VehicleType;
  model: string;
  mileage: number;
  /** Status operațional;înregistrările vechi sunt migrate la 'Activ'. */
  status: VehicleStatus;
  documents: VehicleDocuments;
  createdAt: string;
  updatedAt: string;
}

/** `status` este opțional la creare pentru compatibilitate cu scripturile vechi. */
export type VehicleInput = Omit<Vehicle, 'id' | 'createdAt' | 'updatedAt' | 'status'> & {
  status?: VehicleStatus;
};

/** Statusurile pe care le poate avea un șofer în cadrul flotei. */
export const DRIVER_STATUSES = [
  'Activ',
  'În Cursă',
  'Concediu',
  'În service',
  'Retras',
] as const;
export type DriverStatus = (typeof DRIVER_STATUSES)[number];

export const DRIVER_DOCUMENT_KEYS = [
  'permisConducere',
  'atestatProfessional',
  'cardTahograf',
  'avizMedical',
  'avizPsihologic',
  'carteIdentitate',
  'adrSofer',
] as const;

export type DriverDocumentKey = (typeof DRIVER_DOCUMENT_KEYS)[number];

export interface DriverDocumentDefinition {
  key: DriverDocumentKey;
  label: string;
  shortLabel: string;
  optional?: boolean;
}

export const DRIVER_DOCUMENTS: DriverDocumentDefinition[] = [
  { key: 'permisConducere', label: 'Permis Conducere', shortLabel: 'PERMIS' },
  { key: 'atestatProfessional', label: 'Atestat Profesional (CPC/CPI)', shortLabel: 'CPC/CPI' },
  { key: 'cardTahograf', label: 'Card Tahograf', shortLabel: 'CARD TAHO' },
  { key: 'avizMedical', label: 'Aviz Medical', shortLabel: 'MEDICAL' },
  { key: 'avizPsihologic', label: 'Aviz Psihologic', shortLabel: 'PSIHO' },
  { key: 'carteIdentitate', label: 'Carte Identitate / Pașaport', shortLabel: 'CI/PAȘAPORT' },
  {
    key: 'adrSofer',
    label: 'Certificat ADR Șofer',
    shortLabel: 'ADR ȘOFER',
    optional: true,
  },
];

export type DriverDocuments = Record<DriverDocumentKey, string | null>;

export interface Driver {
  id: string;
  fullName: string;
  phone: string;
  /** ID-ul vehiculului din baza locală; null = fără vehicul alocat. */
  assignedVehicleId: string | null;
  status: DriverStatus;
  documents: DriverDocuments;
  createdAt: string;
  updatedAt: string;
}

export type DriverInput = Omit<Driver, 'id' | 'createdAt' | 'updatedAt'>;

/** Tipuri de intervenții acceptate în Jurnalul de Mentenanță. */
export const MAINTENANCE_TYPES = [
  'Revizie Ulei/Filtre',
  'Frâne',
  'Anvelope',
  'Mecanică',
  'Tahograf',
  'Altele',
] as const;
export type MaintenanceType = (typeof MAINTENANCE_TYPES)[number];

export interface MaintenanceEntry {
  id: string;
  vehicleId: string;
  /** Data intervenției, format ISO YYYY-MM-DD. */
  date: string;
  type: MaintenanceType;
  mileage: number;
  service: string;
  /** Cost în RON, cu maximum 2 zecimale. */
  cost: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type MaintenanceInput = Omit<MaintenanceEntry, 'id' | 'createdAt' | 'updatedAt'>;

/** ------------------------------------------------ Sarcini de urmărire (v6) */

export const TASK_STATUSES = ['De făcut', 'În lucru', 'Finalizată'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export interface FollowUpTask {
  id: string;
  title: string;
  details: string;
  /** Data limită ISO YYYY-MM-DD; null = fără termen. */
  dueDate: string | null;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export type FollowUpTaskInput = Omit<
  FollowUpTask,
  'id' | 'createdAt' | 'updatedAt' | 'completedAt'
>;

/** ------------------------------------------ Jurnal de activitate / audit (v6) */

export interface ActivityEntry {
  id: string;
  /** ISO cu dată și oră. */
  at: string;
  /** Cod stable pentru filtrare, ex. `vehicul.create`. */
  action: string;
  /** Descriere scurtă în română. */
  label: string;
  details: string;
}

/** -------------------------------------- Auto-backup & sănătate bază (v6) */

export interface SystemSettings {
  autoBackupEnabled: boolean;
  /** Oră zilnică HH:MM pentru copia automată. */
  autoBackupTime: string;
  lastAutoBackupAt: string | null;
  lastHealthCheckAt: string | null;
  healthOk: boolean;
  healthMessage: string;
}

export interface AutoBackupResult {
  ok: boolean;
  filePath?: string;
  kept?: number;
  error?: string;
}

export interface HealthCheckResult {
  ok: boolean;
  message: string;
  checkedAt: string;
  issues: string[];
}

export interface NotificationSettings {
  enabled: boolean;
  /** Ora eliceri zilnice, format HH:MM (24 de ore). */
  time: string;
}

export interface NotificationScheduleResult extends NotificationSettings {
  /** `true` doar când sarcină Windows a fost creată/ștearsă cu succes. */
  scheduled: boolean;
  error?: string;
}

export interface DatabaseSchema {
  version: number;
  vehicles: Vehicle[];
  drivers: Driver[];
  maintenance: MaintenanceEntry[];
  tasks: FollowUpTask[];
  activity: ActivityEntry[];
  /** Ultima exportare manuală a copiei de siguranță (ISO). */
  lastBackupAt: string | null;
  /** Preferințele notificărilor zilnice Windows. */
  notificationSettings: NotificationSettings;
  /** Auto-backup local + rezultatul verificării de sănătate. */
  systemSettings: SystemSettings;
}

export interface AppData {
  vehicles: Vehicle[];
  drivers: Driver[];
  maintenance: MaintenanceEntry[];
  tasks: FollowUpTask[];
  activity: ActivityEntry[];
  systemSettings: SystemSettings;
  lastBackupAt: string | null;
}

export interface RenewOption {
  key: string;
  label: string;
  expiry: string | null;
}

/** Acțiune rapidă „Reînnoiește Act” — documentKey null = utilizatorul alege documentul în modal. */
export interface RenewTarget {
  entityType: 'vehicle' | 'driver';
  entityId: string;
  entityLabel: string;
  documentKey: string | null;
  documentLabel: string;
  currentExpiry: string | null;
  /** Documentele disponibile când documentKey este null. */
  options: RenewOption[];
}

export interface RenewalInput {
  entityType: 'vehicle' | 'driver';
  entityId: string;
  documentKey: string;
  newExpiry: string;
}

export interface BackupResult {
  cancelled: boolean;
  filePath?: string;
  vehicles?: number;
  drivers?: number;
  maintenance?: number;
}

/** Rezultatul încărcării setului de date demonstrative în baza locală. */
export interface DemoDataResult {
  vehicles: number;
  drivers: number;
  maintenance: number;
  tasks: number;
}

/** Rezultatul unui export care folosește dialogul nativ de salvare. */
export interface ExportResult {
  cancelled: boolean;
  filePath?: string;
}

/** Rezultatul deschiderii ghidului de navigare din folderul `docs`. */
export interface HelpGuideResult {
  ok: boolean;
  filePath: string;
  error?: string;
}

/** Rezultatul afișării notificărilor locale Windows (toast). */
export interface NotificationResult {
  supported: boolean;
  shown: boolean;
  count: number;
  error?: string;
}

export type AlertSeverity = 'expired' | 'today' | 'soon';

export interface FleetAlert {
  id: string;
  entityType: 'vehicle' | 'driver';
  entityId: string;
  entityLabel: string;
  documentKey: string;
  documentLabel: string;
  expiryDate: string;
  daysRemaining: number;
  severity: AlertSeverity;
}

export interface ElectronAPI {
  getData: () => Promise<AppData>;
  createVehicle: (input: VehicleInput) => Promise<Vehicle>;
  updateVehicle: (vehicle: Vehicle) => Promise<Vehicle>;
  deleteVehicle: (id: string) => Promise<void>;
  createDriver: (input: DriverInput) => Promise<Driver>;
  updateDriver: (driver: Driver) => Promise<Driver>;
  deleteDriver: (id: string) => Promise<void>;
  renewDocument: (input: RenewalInput) => Promise<void>;
  createMaintenance: (input: MaintenanceInput) => Promise<MaintenanceEntry>;
  updateMaintenance: (entry: MaintenanceEntry) => Promise<MaintenanceEntry>;
  deleteMaintenance: (id: string) => Promise<void>;
  createTask: (input: FollowUpTaskInput) => Promise<FollowUpTask>;
  updateTask: (task: FollowUpTask) => Promise<FollowUpTask>;
  deleteTask: (id: string) => Promise<void>;
  exportBackup: () => Promise<BackupResult>;
  importBackup: () => Promise<BackupResult>;
  loadDemoData: () => Promise<DemoDataResult>;
  resetAllData: () => Promise<void>;
  exportExcel: () => Promise<ExportResult>;
  printAlertsPdf: (alerts: FleetAlert[]) => Promise<ExportResult>;
  printActivityPdf: () => Promise<ExportResult>;
  printMonthlyPdf: (month: string) => Promise<ExportResult>;
  getDatabasePath: () => Promise<string>;
  revealDatabase: () => Promise<HelpGuideResult>;
  getHelpGuidePath: () => Promise<string>;
  openHelpGuide: () => Promise<HelpGuideResult>;
  showAlertNotifications: () => Promise<NotificationResult>;
  getNotificationSettings: () => Promise<NotificationScheduleResult>;
  setDailyNotifications: (enabled: boolean, time: string) => Promise<NotificationScheduleResult>;
  setAutoBackup: (enabled: boolean, time: string) => Promise<SystemSettings>;
  runAutoBackupNow: () => Promise<AutoBackupResult>;
  checkDatabaseHealth: () => Promise<HealthCheckResult>;
  reportView: (view: string) => Promise<void>;
  /** Abonează interfața la cererea de navigare trimisă de meniul nativ Ajutor. */
  onNavigateHelp: (callback: (context: string) => void) => () => void;
  /** La clic pe notificarea Windows, readuce aplicația pe Dashboard. */
  onNavigateDashboard: (callback: () => void) => () => void;
}
