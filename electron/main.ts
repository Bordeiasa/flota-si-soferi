import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, Menu, Notification, shell } from 'electron';
import type { MenuItemConstructorOptions } from 'electron';
import { JsonDatabase } from './database';
import { buildAlerts, describeDays } from '../shared/alerts';
import { buildWorkbook } from './excel';
import { buildActivityHtml, buildAlertsHtml, buildMonthlyHtml } from './pdf';
import type {
  AutoBackupResult,
  BackupResult,
  DemoDataResult,
  Driver,
  DriverInput,
  ExportResult,
  FleetAlert,
  FollowUpTask,
  FollowUpTaskInput,
  HealthCheckResult,
  HelpGuideResult,
  MaintenanceEntry,
  MaintenanceInput,
  NotificationResult,
  NotificationScheduleResult,
  SystemSettings,
  RenewalInput,
  Vehicle,
  VehicleInput,
} from '../shared/types';

const isDev = process.env.NODE_ENV === 'development';
const DAEMON_FLAG = '--notification-daemon';
const BACKUP_DAEMON_FLAG = '--auto-backup-daemon';
const NOTIFICATION_TASK = 'FlotaSiSoferi_NotificariZilnice';
const AUTO_BACKUP_TASK = 'FlotaSiSoferi_AutoBackup';
const isDaemon = process.argv.includes(DAEMON_FLAG);
const isBackupDaemon = process.argv.includes(BACKUP_DAEMON_FLAG);
/** Secțiunea activă din interfață, folosită pentru F1 contextual din meniu. */
let currentView = 'dashboard';
// Identificator explicit pentru ca Windows să asocieze notificările toast cu aplicația.
app.setAppUserModelId('ro.flotasisoferi.app');
let database: JsonDatabase | null = null;

/** Ghilimele pentru argumentele cu spații din linia de comandă Windows. */
function quoted(value: string): string {
  return `"${value.replace(/"/g, '')}"`;
}

function timestampForFile(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
}

function parentWindow(): BrowserWindow | undefined {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
}

/**
 * Ghidul de navigare este livrat ca fișier separat în folderul `docs`.
 * În build-ul packaged se află în `resources/docs` (extraResources), deci nu
 * depinde de arhiva asar; în development / `npm start` se folosește folderul
 * docs din rădăcina proiectului.
 */
function helpGuidePath(): string {
  const candidates = [
    path.join(process.resourcesPath, 'docs', 'GHID_NAVIGARE.html'),
    path.join(app.getAppPath(), 'docs', 'GHID_NAVIGARE.html'),
    path.join(__dirname, '..', '..', 'docs', 'GHID_NAVIGARE.html'),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? candidates[1];
}

/** Datele minime necesare pentru calculul alertelor, fără alte câmpuri din DB. */
interface AlertSource {
  vehicles: Vehicle[];
  drivers: Driver[];
}

/** Construiește toast-ul Windows cu rezumatul alertelor, fără internet. */
function buildAlertNotification(
  data: AlertSource,
  tasks: FollowUpTask[] = [],
): { notification: Notification | null; count: number } {
  const alerts = buildAlerts(data.vehicles, data.drivers ?? []);
  const openTasks = tasks.filter(
    (task) => task.status !== 'Finalizată' && task.dueDate && task.dueDate <= new Date().toISOString().slice(0, 10),
  );
  if ((alerts.length === 0 && openTasks.length === 0) || !Notification.isSupported()) {
    return { notification: null, count: alerts.length + openTasks.length };
  }

  const expired = alerts.filter((alert) => alert.severity === 'expired').length;
  const title =
    expired > 0
      ? `Flota si Soferi — ${expired} document${expired === 1 ? '' : 'e'} expirat${expired === 1 ? '' : 'e'}`
      : alerts.length > 0
        ? `Flota si Soferi — ${alerts.length} alert${alerts.length === 1 ? 'ă' : 'e'}`
        : `Flota si Soferi — ${openTasks.length} sarcin${openTasks.length === 1 ? 'ă' : 'i'} de urmărire`;
  const lines = alerts
    .slice(0, 3)
    .map((alert) => `${alert.entityLabel} · ${alert.documentLabel}: ${describeDays(alert.daysRemaining)}`);
  if (openTasks.length > 0) {
    lines.push(`Sarcini: ${openTasks.slice(0, 2).map((task) => task.title).join(', ')}`);
  }
  const extra = Math.max(0, alerts.length - 3) + Math.max(0, openTasks.length - 2);
  const body = `${lines.join('\n')}${extra > 0 ? `\n…și încă ${extra}` : ''}`;

  return {
    notification: new Notification({ title, body }),
    count: alerts.length + openTasks.length,
  };
}

/** Afișează imediat rezumatul alertelor (folosit la deblocare și butonul manual). */
function notifyAlerts(): NotificationResult {
  if (!Notification.isSupported()) {
    return {
      supported: false,
      shown: false,
      count: 0,
      error: 'Notificările Windows nu sunt disponibile pe acest sistem.',
    };
  }

  const data = database!.getData();
  const { notification, count } = buildAlertNotification(data, data.tasks);
  if (!notification) return { supported: true, shown: false, count };

  notification.on('click', () => {
    const window = parentWindow();
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
    window.webContents.send('menu:open-dashboard');
  });

  try {
    notification.show();
    return { supported: true, shown: true, count };
  } catch (reason) {
    return {
      supported: true,
      shown: false,
      count,
      error: reason instanceof Error ? reason.message : String(reason),
    };
  }
}

/** Comanda din Task Scheduler: același exe, în mod headless, fără fereastră. */
function scheduledTaskAction(): string {
  const appArgument = isDev ? ` ${quoted(app.getAppPath())}` : '';
  // Păstrăm profilul de date dacă aplicația a fost pornită cu --user-data-dir.
  const userDataArg = process.argv.find((arg) => arg.startsWith('--user-data-dir='));
  const profileArgument = userDataArg
    ? ` --user-data-dir=${quoted(userDataArg.slice('--user-data-dir='.length))}`
    : '';
  return `${quoted(process.execPath)}${appArgument}${profileArgument} ${DAEMON_FLAG}`;
}

function runSchtasks(args: string[]): string | null {
  try {
    execFileSync('schtasks.exe', args, { windowsHide: true, stdio: 'pipe' });
    return null;
  } catch (reason) {
    const error = reason as { stderr?: Buffer };
    return (
      error.stderr?.toString().trim() ||
      (reason instanceof Error ? reason.message : String(reason))
    );
  }
}

function scheduledTaskExists(taskName: string = NOTIFICATION_TASK): boolean {
  return runSchtasks(['/Query', '/TN', taskName]) === null;
}

function createScheduledTask(taskName: string, time: string, action: string): string | null {
  return runSchtasks([
    '/Create',
    '/TN',
    taskName,
    '/TR',
    action,
    '/SC',
    'DAILY',
    '/ST',
    time,
    '/RL',
    'LIMITED',
    '/F',
  ]);
}

function deleteScheduledTask(taskName: string): string | null {
  if (!scheduledTaskExists(taskName)) return null;
  return runSchtasks(['/Delete', '/TN', taskName, '/F']);
}

function createNotificationTask(time: string): string | null {
  return createScheduledTask(NOTIFICATION_TASK, time, scheduledTaskAction());
}

function deleteNotificationTask(): string | null {
  return deleteScheduledTask(NOTIFICATION_TASK);
}

/** Comanda headless pentru copia automată zilnică, în același profil de date. */
function autoBackupTaskAction(): string {
  const appArgument = isDev ? ` ${quoted(app.getAppPath())}` : '';
  const userDataArg = process.argv.find((arg) => arg.startsWith('--user-data-dir='));
  const profileArgument = userDataArg
    ? ` --user-data-dir=${quoted(userDataArg.slice('--user-data-dir='.length))}`
    : '';
  return `${quoted(process.execPath)}${appArgument}${profileArgument} ${BACKUP_DAEMON_FLAG}`;
}

/** Activează/dezactivează sarcina Windows pentru auto-backup și persistă preferința. */
function setAutoBackupTask(enabled: boolean, time: string): SystemSettings {
  const safeTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : '03:00';
  if (enabled) {
    const error = createScheduledTask(AUTO_BACKUP_TASK, safeTime, autoBackupTaskAction());
    if (error) {
      const settings = database!.setAutoBackup(false, safeTime);
      throw new Error(`Nu s-a putut programa auto-backupul zilnic în Windows: ${error}`);
    }
  } else {
    const error = deleteScheduledTask(AUTO_BACKUP_TASK);
    if (error) throw new Error(`Nu s-a putut dezactiva auto-backupul din Windows: ${error}`);
  }
  return database!.setAutoBackup(enabled, safeTime);
}

/** Repară sarcina de auto-backup dacă a fost ștearsă din Windows. */
function syncAutoBackupTask(): void {
  const settings = database!.getSystemSettings();
  if (settings.autoBackupEnabled && !scheduledTaskExists(AUTO_BACKUP_TASK)) {
    createScheduledTask(AUTO_BACKUP_TASK, settings.autoBackupTime, autoBackupTaskAction());
  }
}

/** Rulează copia automată și la pornire dacă nu s-a făcut deja în ziua curentă. */
function catchUpAutoBackup(): void {
  const settings = database!.getSystemSettings();
  if (!settings.autoBackupEnabled) return;
  const today = new Date().toISOString().slice(0, 10);
  if (settings.lastAutoBackupAt?.slice(0, 10) === today) return;
  database!.createAutoBackup();
}

/** Starea reală: preferința din DB + prezența sarcinii în Task Scheduler. */
function notificationStatus(): NotificationScheduleResult {
  const settings = database!.getNotificationSettings();
  const scheduled = settings.enabled && scheduledTaskExists();
  return {
    ...settings,
    scheduled,
    ...(settings.enabled && !scheduled
      ? { error: 'Sarcina zilnică Windows lipsește. Reactivează notificările pentru a o recrea.' }
      : {}),
  };
}

/** Activează/dezactivează sarcina zilnică Windows și persistă preferința. */
function setDailyNotifications(enabled: boolean, time: string): NotificationScheduleResult {
  const safeTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : '08:00';

  if (enabled) {
    const error = createNotificationTask(safeTime);
    if (error) {
      // Dacă programarea eșuează, preferința rămâne dezactivată pentru a nu
      // promite o notificare care nu va fi afișată niciodată.
      const settings = database!.setNotificationSettings({ enabled: false, time: safeTime });
      return {
        ...settings,
        scheduled: false,
        error: `Nu s-a putut programa notificarea zilnică în Windows: ${error}`,
      };
    }
  } else {
    const error = deleteNotificationTask();
    if (error) {
      return {
        enabled: true,
        time: safeTime,
        scheduled: false,
        error: `Nu s-a putut dezactiva notificarea zilnică din Windows: ${error}`,
      };
    }
  }

  const settings = database!.setNotificationSettings({ enabled, time: safeTime });
  return { ...settings, scheduled: enabled };
}

/** Repară sarcina dacă utilizatorul a activat notificările, dar a șters-o din Windows. */
function syncDailyNotificationTask(): void {
  const settings = database!.getNotificationSettings();
  if (settings.enabled && !scheduledTaskExists()) {
    createNotificationTask(settings.time);
  }
}

/** Rulează fără interfață, din Task Scheduler, chiar dacă aplicația e închisă. */
function runNotificationDaemon(): void {
  const db = new JsonDatabase(path.join(app.getPath('userData'), 'flota-si-soferi', 'database.json'));
  // Verificare suplimentară: o sarcină rămasă nu afișează nimic după dezactivare.
  if (db.getNotificationSettings().enabled) {
    const data = db.getData();
    const { notification } = buildAlertNotification(data, data.tasks);
    if (notification) {
      try {
        notification.show();
      } catch {
        // Notificarea nu trebuie să împiedice închiderea procesului headless.
      }
    }
  }
  setTimeout(() => app.quit(), 3000);
}

/** Rulează fără interfață, din Task Scheduler, doar copia automată locală. */
function runAutoBackupDaemon(): void {
  const db = new JsonDatabase(path.join(app.getPath('userData'), 'flota-si-soferi', 'database.json'));
  if (db.getSystemSettings().autoBackupEnabled) {
    db.createAutoBackup();
    db.checkHealth();
  }
  setTimeout(() => app.quit(), 3000);
}

/** Tipărește/salvează un HTML local ca PDF, printr-o fereastră ascunsă Electron. */
async function printHtmlToPdf(
  title: string,
  filePrefix: string,
  html: string,
): Promise<ExportResult> {
  const printWindow = new BrowserWindow({
    show: false,
    width: 1200,
    height: 800,
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });
  try {
    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    const pdf = await printWindow.webContents.printToPDF({
      printBackground: true,
      landscape: true,
      pageSize: 'A4',
      margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
    });
    const result = await dialog.showSaveDialog(parentWindow()!, {
      title,
      defaultPath: path.join(app.getPath('documents'), `${filePrefix}-${timestampForFile()}.pdf`),
      buttonLabel: 'Salvează PDF-ul',
      filters: [
        { name: 'Document PDF', extensions: ['pdf'] },
        { name: 'Toate fișierele', extensions: ['*'] },
      ],
      properties: ['createDirectory', 'showOverwriteConfirmation'],
    });
    if (result.canceled || !result.filePath) return { cancelled: true };
    fs.writeFileSync(result.filePath, pdf);
    return { cancelled: false, filePath: result.filePath };
  } finally {
    printWindow.close();
  }
}

function registerIpcHandlers(): void {
  const db = database!;


  ipcMain.handle('data:get', () => db.getData());
  ipcMain.handle('app:dbPath', () => db.getDatabasePath());
  ipcMain.handle('vehicle:create', (_event, input: VehicleInput) => db.createVehicle(input));
  ipcMain.handle('vehicle:update', (_event, vehicle: Vehicle) => db.updateVehicle(vehicle));
  ipcMain.handle('vehicle:delete', (_event, id: string) => db.deleteVehicle(id));
  ipcMain.handle('driver:create', (_event, input: DriverInput) => db.createDriver(input));
  ipcMain.handle('driver:update', (_event, driver: Driver) => db.updateDriver(driver));
  ipcMain.handle('driver:delete', (_event, id: string) => db.deleteDriver(id));
  ipcMain.handle('renew:document', (_event, input: RenewalInput) => db.renewDocument(input));
  ipcMain.handle('maintenance:create', (_event, input: MaintenanceInput) => db.createMaintenance(input));
  ipcMain.handle('maintenance:update', (_event, entry: MaintenanceEntry) => db.updateMaintenance(entry));
  ipcMain.handle('maintenance:delete', (_event, id: string) => db.deleteMaintenance(id));

  /** Dialog nativ „Salvează fișierul” — backup JSON oriunde pe HDD sau pe stick USB. */
  ipcMain.handle('backup:export', async (): Promise<BackupResult> => {
    const result = await dialog.showSaveDialog(parentWindow()!, {
      title: 'Exportă copie de siguranță',
      defaultPath: path.join(
        app.getPath('documents'),
        `flota-si-soferi-backup-${timestampForFile()}.json`,
      ),
      buttonLabel: 'Salvează copia',
      filters: [
        { name: 'Fișier JSON de siguranță', extensions: ['json'] },
        { name: 'Toate fișierele', extensions: ['*'] },
      ],
      properties: ['createDirectory', 'showOverwriteConfirmation'],
    });
    if (result.canceled || !result.filePath) return { cancelled: true };

    const payload = db.exportBackup();
    fs.writeFileSync(result.filePath, JSON.stringify(payload, null, 2), 'utf8');
    db.markBackupExported();
    return {
      cancelled: false,
      filePath: result.filePath,
      vehicles: payload.vehicles.length,
      drivers: payload.drivers.length,
    };
  });

  /** Dialog nativ „Deschide fișierul” — restaurare dintr-un backup JSON salvat. */
  ipcMain.handle('backup:import', async (): Promise<BackupResult> => {
    const result = await dialog.showOpenDialog(parentWindow()!, {
      title: 'Restaurează din fișier',
      buttonLabel: 'Restaurează',
      filters: [
        { name: 'Fișier JSON de siguranță', extensions: ['json'] },
        { name: 'Toate fișierele', extensions: ['*'] },
      ],
      properties: ['openFile'],
    });
    if (result.canceled || result.filePaths.length === 0) return { cancelled: true };

    const filePath = result.filePaths[0];
    const raw: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const imported = db.importBackup(raw);
    return {
      cancelled: false,
      filePath,
      vehicles: imported.vehicles,
      drivers: imported.drivers,
      maintenance: imported.maintenance,
    };
  });

  /** Încarcă în baza locală setul demonstrativ cu termene raportate la azi. */
  ipcMain.handle('demo:load', (): DemoDataResult => db.loadDemoData());

  /** Sterge toate vehiculele, soferii, interventiile si sarcinile, pastrand preferintele si jurnalul. */
  ipcMain.handle('demo:reset', (): void => db.resetAllData());

  /** Sarcini de urmărire (stocate local, în același fișier JSON). */
  ipcMain.handle('task:create', (_event, input: FollowUpTaskInput): FollowUpTask => db.createTask(input));
  ipcMain.handle('task:update', (_event, task: FollowUpTask): FollowUpTask => db.updateTask(task));
  ipcMain.handle('task:delete', (_event, id: string): void => db.deleteTask(id));

  /** Deschide Explorer în folderul bazei de date, cu fișierul selectat. */
  ipcMain.handle('app:revealDb', async (): Promise<HelpGuideResult> => {
    const filePath = db.getDatabasePath();
    try {
      shell.showItemInFolder(filePath);
      return { ok: true, filePath };
    } catch (reason) {
      return {
        ok: false,
        filePath,
        error: reason instanceof Error ? reason.message : String(reason),
      };
    }
  });

  /** Auto-backup zilnic: preferință + sarcină Windows. */
  ipcMain.handle(
    'system:setAutoBackup',
    (_event, enabled: boolean, time: string): SystemSettings => setAutoBackupTask(Boolean(enabled), String(time ?? '')),
  );
  ipcMain.handle('system:autoBackupNow', (): AutoBackupResult => db.createAutoBackup());
  ipcMain.handle('system:health', (): HealthCheckResult => db.checkHealth());

  /** Ține minte secțiunea curentă pentru F1 contextual din meniul nativ. */
  ipcMain.handle('app:reportView', (_event, view: string): void => {
    currentView = String(view ?? 'dashboard');
  });

  /** Jurnal de activitate / audit, exportat ca PDF local. */
  ipcMain.handle('audit:pdf', async (): Promise<ExportResult> => {
    const html = buildActivityHtml(db.getData().activity);
    return printHtmlToPdf('Printeaza / Salveaza PDF Jurnal Activitate', 'flota-si-soferi-activitate', html);
  });

  /** Raport lunar PDF cu expirări pe 30/60/90 zile și costuri de mentenanță. */
  ipcMain.handle('report:monthlyPdf', async (_event, month: string): Promise<ExportResult> => {
    const data = db.getData();
    const html = buildMonthlyHtml(data, buildAlerts(data.vehicles, data.drivers), String(month ?? ''));
    return printHtmlToPdf('Printeaza / Salveaza PDF Raport Lunar', 'flota-si-soferi-raport-lunar', html);
  });

  /** Notificări locale Windows cu alerte active (fără internet). */
  ipcMain.handle('notifications:showAlerts', (): NotificationResult => notifyAlerts());

  /** Starea comutatorului de notificări zilnice (preferință + sarcină Windows). */
  ipcMain.handle('notifications:status', (): NotificationScheduleResult => notificationStatus());

  /** Activează/dezactivează notificarea zilnică, indiferent dacă app e deschisă. */
  ipcMain.handle(
    'notifications:setDaily',
    (_event, enabled: boolean, time: string): NotificationScheduleResult =>
      setDailyNotifications(Boolean(enabled), String(time ?? '')),
  );

  /** Calea către ghidul de navigare livrat în folderul `docs`. */
  ipcMain.handle('help:guidePath', (): string => helpGuidePath());

  /** Deschide ghidul pas cu pas cu aplicația implicită (fără internet). */
  ipcMain.handle('help:openGuide', async (): Promise<HelpGuideResult> => {
    const filePath = helpGuidePath();
    if (!fs.existsSync(filePath)) {
      return { ok: false, filePath, error: 'Fișierul ghidului nu a fost găsit în folderul docs.' };
    }
    const error = await shell.openPath(filePath);
    return error ? { ok: false, filePath, error } : { ok: true, filePath };
  });

  /** Generează workbook-ul XLSX în procesul principal și îl salvează prin dialog nativ. */
  ipcMain.handle('excel:export', async (): Promise<ExportResult> => {
    const result = await dialog.showSaveDialog(parentWindow()!, {
      title: 'Exportă în Excel (.xlsx)',
      defaultPath: path.join(
        app.getPath('documents'),
        `flota-si-soferi-export-${timestampForFile()}.xlsx`,
      ),
      buttonLabel: 'Salvează fișierul Excel',
      filters: [
        { name: 'Fișier Excel (.xlsx)', extensions: ['xlsx'] },
        { name: 'Toate fișierele', extensions: ['*'] },
      ],
      properties: ['createDirectory', 'showOverwriteConfirmation'],
    });
    if (result.canceled || !result.filePath) return { cancelled: true };

    const workbook = buildWorkbook(db.getData());
    fs.writeFileSync(result.filePath, workbook);
    return { cancelled: false, filePath: result.filePath };
  });

  /** Tipărește / salvează PDF cu alerte active, folosind printToPDF din Electron. */
  ipcMain.handle('alerts:pdf', async (_event, alerts: FleetAlert[]): Promise<ExportResult> => {
    const printWindow = new BrowserWindow({
      show: false,
      width: 1200,
      height: 800,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      },
    });

    try {
      const html = buildAlertsHtml(Array.isArray(alerts) ? alerts : []);
      await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
      const pdf = await printWindow.webContents.printToPDF({
        printBackground: true,
        landscape: true,
        pageSize: 'A4',
        margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
      });

      const result = await dialog.showSaveDialog(parentWindow()!, {
        title: 'Printează / Salvează PDF Alerte',
        defaultPath: path.join(
          app.getPath('documents'),
          `flota-si-soferi-alerte-${timestampForFile()}.pdf`,
        ),
        buttonLabel: 'Salvează PDF-ul',
        filters: [
          { name: 'Document PDF', extensions: ['pdf'] },
          { name: 'Toate fișierele', extensions: ['*'] },
        ],
        properties: ['createDirectory', 'showOverwriteConfirmation'],
      });
      if (result.canceled || !result.filePath) return { cancelled: true };

      fs.writeFileSync(result.filePath, pdf);
      return { cancelled: false, filePath: result.filePath };
    } finally {
      printWindow.close();
    }
  });
}

/** Deschide secțiunea Ajutor din interfață, la clic pe meniul nativ. */
function openHelpFromMenu(): void {
  const window = parentWindow();
  if (!window) return;
  window.focus();
  window.webContents.send('menu:open-help', currentView);
}

/** Deschide ghidul HTML din meniul nativ, fără a trece prin interfață. */
function openGuideFromMenu(): void {
  void shell.openPath(helpGuidePath()).then((error) => {
    if (error) {
      void dialog.showErrorBox('Ajutor', `Nu s-a putut deschide ghidul: ${error}`);
    }
  });
}

/**
 * Electron afișează implicit un meniu englezesc (File / Edit / View / Window /
 * Help) cu un submeniu Help gol. Îl înlocuim cu un meniu românesc în care
 * „Ajutor” duce chiar la secțiunea de ajutor a aplicației și la ghid.
 */
function installApplicationMenu(): void {
  const template: MenuItemConstructorOptions[] = [
    {
      label: 'Aplicație',
      submenu: [{ label: 'Ieșire', role: 'quit' }],
    },
    {
      label: 'Ajutor',
      submenu: [
        {
          id: 'menu-ajutor-despre',
          label: 'Despre Flota si Soferi',
          click: () => {
            void dialog.showMessageBox({
              type: 'info',
              title: 'Despre Flota si Soferi',
              message: 'Flota si Soferi',
              detail:
                'Versiunea 1.0.0 · aplicatie desktop 100% offline pentru gestionarea flotei, actelor soferilor si mentenantei. Datele se salveaza local, pe acest calculator.',
              buttons: ['Inchide'],
            });
          },
        },
        { type: 'separator' },
        {
          id: 'menu-ajutor-deschide',
          label: 'Deschide secțiunea Ajutor (F1 contextual)',
          accelerator: 'F1',
          click: () => openHelpFromMenu(),
        },
        {
          id: 'menu-ajutor-ghid',
          label: 'Deschide ghidul pas cu pas (HTML)',
          click: () => openGuideFromMenu(),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#0F172A',
    title: 'Flota si Soferi',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });

  if (isDev) {
    void window.loadURL('http://127.0.0.1:5173');
  } else {
    void window.loadFile(path.join(__dirname, '..', '..', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  if (isDaemon) {
    runNotificationDaemon();
    return;
  }
  if (isBackupDaemon) {
    runAutoBackupDaemon();
    return;
  }

  database = new JsonDatabase(path.join(app.getPath('userData'), 'flota-si-soferi', 'database.json'));
  registerIpcHandlers();
  syncDailyNotificationTask();
  syncAutoBackupTask();
  database.checkHealth();
  catchUpAutoBackup();
  installApplicationMenu();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

/** Blochează navigarea externă: aplicația nu folosește deloc internetul. */
app.on('web-contents-created', (_event, contents) => {
  contents.on('will-navigate', (event, url) => {
    const allowed = isDev
      ? url.startsWith('http://127.0.0.1:5173')
      : url.startsWith('file://');
    if (!allowed) event.preventDefault();
  });
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
