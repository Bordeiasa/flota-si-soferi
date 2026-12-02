import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import type {
  ActivityEntry,
  Driver,
  DriverInput,
  FollowUpTask,
  FollowUpTaskInput,
  MaintenanceEntry,
  MaintenanceInput,
  NotificationScheduleResult,
  RenewTarget,
  RenewalInput,
  SystemSettings,
  Vehicle,
  VehicleInput,
} from '../shared/types';
import Audit from './components/Audit';
import Dashboard from './components/Dashboard';
import Drivers from './components/Drivers';
import Help from './components/Help';
import Layout, { type View } from './components/Layout';
import Maintenance from './components/Maintenance';
import QuickSearch from './components/QuickSearch';
import RenewModal from './components/RenewModal';
import Reports from './components/Reports';
import Tasks from './components/Tasks';
import Vehicles from './components/Vehicles';
import { buildAlerts } from './utils/alerts';

interface Toast {
  text: string;
  tone: 'success' | 'error';
}

type SearchTerms = Record<View, string>;

const EMPTY_SEARCH_TERMS: SearchTerms = {
  dashboard: '',
  vehicule: '',
  soferi: '',
  mentenanta: '',
  sarcini: '',
  audit: '',
  rapoarte: '',
  ajutor: '',
};

const QUICK_COMMANDS: Record<string, View> = {
  d: 'dashboard',
  n: 'vehicule',
  ș: 'soferi',
  m: 'mentenanta',
  t: 'sarcini',
  j: 'audit',
  r: 'rapoarte',
  a: 'ajutor',
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element) return false;
  return (
    element.tagName === 'INPUT' ||
    element.tagName === 'TEXTAREA' ||
    element.tagName === 'SELECT' ||
    element.isContentEditable
  );
}

export default function App() {
  const [databasePath, setDatabasePath] = useState('');
  const [ready, setReady] = useState(false);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceEntry[]>([]);
  const [tasks, setTasks] = useState<FollowUpTask[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [systemSettings, setSystemSettings] = useState<SystemSettings | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [view, setView] = useState<View>('dashboard');

  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [renewTarget, setRenewTarget] = useState<RenewTarget | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [excelBusy, setExcelBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState<NotificationScheduleResult | null>(null);
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [autoBackupBusy, setAutoBackupBusy] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerms, setSearchTerms] = useState<SearchTerms>(EMPTY_SEARCH_TERMS);
  const [helpContext, setHelpContext] = useState('dashboard');
  const [importConfirm, setImportConfirm] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);

  const apiAvailable = typeof window !== 'undefined' && Boolean(window.electronAPI);

  function notify(text: string, tone: Toast['tone'] = 'success') {
    setToast({ text, tone });
  }


  useEffect(() => {
    if (!apiAvailable) {
      setError('Aplicatia trebuie rulata in Electron. Podul IPC nu este disponibil in browser.');
      return;
    }
    void (async () => {
      try {
        const [path, data, notification] = await Promise.all([
          window.electronAPI.getDatabasePath(),
          window.electronAPI.getData(),
          window.electronAPI.getNotificationSettings?.() ?? Promise.resolve(null),
        ]);
        setVehicles(data.vehicles);
        setDrivers(data.drivers);
        setMaintenance(data.maintenance ?? []);
        setTasks(data.tasks ?? []);
        setActivity(data.activity ?? []);
        setSystemSettings(data.systemSettings ?? null);
        setLastBackupAt(data.lastBackupAt ?? null);
        setDatabasePath(path);
        setNotificationStatus(notification);
        setReady(true);
      } catch (reason) {
        setError(errorMessage(reason));
      }
    })();
  }, [apiAvailable]);

  useEffect(() => {
    if (!apiAvailable || typeof window.electronAPI.onNavigateHelp !== 'function') return;
    return window.electronAPI.onNavigateHelp((context) => {
      setHelpContext(context || 'dashboard');
      setView('ajutor');
    });
  }, [apiAvailable]);

  useEffect(() => {
    if (!apiAvailable || typeof window.electronAPI.onNavigateDashboard !== 'function') return;
    return window.electronAPI.onNavigateDashboard(() => setView('dashboard'));
  }, [apiAvailable]);

  /** Meniul nativ F1 trebuie să știe mereu secțiunea curentă. */
  useEffect(() => {
    if (!apiAvailable || !ready) return;
    void window.electronAPI.reportView(view).catch(() => undefined);
  }, [apiAvailable, ready, view]);

  useEffect(() => {
    if (!ready) return;
    function handleKeyDown(event: KeyboardEvent) {
      const key = event.key.toLocaleLowerCase('ro-RO');

      if ((event.ctrlKey || event.metaKey) && key === 'k') {
        event.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (event.key === 'F1') {
        event.preventDefault();
        setHelpContext(view);
        setView('ajutor');
        return;
      }
      if (searchOpen || event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)) return;

      const target = QUICK_COMMANDS[key];
      if (target) {
        event.preventDefault();
        setView(target);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [ready, searchOpen, view]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshData = useCallback(async () => {
    const data = await window.electronAPI.getData();
    setVehicles(data.vehicles);
    setDrivers(data.drivers);
    setMaintenance(data.maintenance ?? []);
    setTasks(data.tasks ?? []);
    setActivity(data.activity ?? []);
    setSystemSettings(data.systemSettings ?? null);
    setLastBackupAt(data.lastBackupAt ?? null);
  }, []);

  function handleQuickSearchSelect(nextView: View, term: string) {
    setSearchTerms((current) => ({ ...current, [nextView]: term }));
    setView(nextView);
    setSearchOpen(false);
  }



  async function handleCreateVehicle(input: VehicleInput) {
    const created = await window.electronAPI.createVehicle(input);
    await refreshData();
    notify(`Vehiculul ${created.plate} a fost adăugat și salvat pe disc.`);
  }

  async function handleUpdateVehicle(vehicle: Vehicle) {
    await window.electronAPI.updateVehicle(vehicle);
    await refreshData();
    notify('Modificările au fost salvate pe disc.');
  }

  async function handleDeleteVehicle(id: string) {
    await window.electronAPI.deleteVehicle(id);
    await refreshData();
    notify('Vehiculul a fost șters din baza de date locală.');
  }

  async function handleCreateDriver(input: DriverInput) {
    const created = await window.electronAPI.createDriver(input);
    await refreshData();
    notify(`Șoferul ${created.fullName} a fost adăugat și salvat pe disc.`);
  }

  async function handleUpdateDriver(driver: Driver) {
    await window.electronAPI.updateDriver(driver);
    await refreshData();
    notify('Datele șoferului au fost salvate pe disc.');
  }

  async function handleDeleteDriver(id: string) {
    await window.electronAPI.deleteDriver(id);
    await refreshData();
    notify('Șoferul a fost șters din baza de date locală.');
  }

  async function handleRenew(input: RenewalInput) {
    await window.electronAPI.renewDocument(input);
    await refreshData();
    notify('Actul a fost reînnoit și salvat pe disc.');
  }

  async function handleCreateMaintenance(input: MaintenanceInput) {
    await window.electronAPI.createMaintenance(input);
    await refreshData();
    notify('Intervenția a fost adăugată în jurnalul de mentenanță.');
  }

  async function handleUpdateMaintenance(entry: MaintenanceEntry) {
    await window.electronAPI.updateMaintenance(entry);
    await refreshData();
    notify('Intervenția a fost actualizată pe disc.');
  }

  async function handleDeleteMaintenance(id: string) {
    await window.electronAPI.deleteMaintenance(id);
    await refreshData();
    notify('Intervenția a fost ștearsă din jurnalul de mentenanță.');
  }

  async function handleCreateTask(input: FollowUpTaskInput) {
    await window.electronAPI.createTask(input);
    await refreshData();
    notify('Sarcina a fost adăugată în baza de date locală.');
  }

  async function handleUpdateTask(task: FollowUpTask) {
    await window.electronAPI.updateTask(task);
    await refreshData();
    notify('Sarcina a fost actualizată pe disc.');
  }

  async function handleDeleteTask(id: string) {
    await window.electronAPI.deleteTask(id);
    await refreshData();
    notify('Sarcina a fost ștearsă din baza de date locală.');
  }

  async function handleExportExcel() {
    try {
      setExcelBusy(true);
      const result = await window.electronAPI.exportExcel();
      if (result.cancelled) {
        notify('Exportul Excel a fost anulat.');
        return;
      }
      notify(`Fișier Excel salvat în: ${result.filePath}`);
    } catch (reason) {
      notify(`Eroare la exportul Excel: ${errorMessage(reason)}`, 'error');
    } finally {
      setExcelBusy(false);
    }
  }

  async function handlePrintAlertsPdf() {
    try {
      setPdfBusy(true);
      const result = await window.electronAPI.printAlertsPdf(buildAlerts(vehicles, drivers));
      if (result.cancelled) {
        notify('Generarea PDF a fost anulată.');
        return;
      }
      notify(`Raport PDF salvat în: ${result.filePath}`);
    } catch (reason) {
      notify(`Eroare la generarea PDF: ${errorMessage(reason)}`, 'error');
    } finally {
      setPdfBusy(false);
    }
  }

  async function handlePrintActivityPdf() {
    try {
      setPdfBusy(true);
      const result = await window.electronAPI.printActivityPdf();
      if (result.cancelled) {
        notify('Generarea PDF a fost anulată.');
        return;
      }
      notify(`Jurnalul PDF a fost salvat în: ${result.filePath}`);
    } catch (reason) {
      notify(`Eroare la generarea PDF: ${errorMessage(reason)}`, 'error');
    } finally {
      setPdfBusy(false);
    }
  }

  async function handlePrintMonthlyPdf(month: string) {
    try {
      setPdfBusy(true);
      const result = await window.electronAPI.printMonthlyPdf(month);
      if (result.cancelled) {
        notify('Generarea PDF a fost anulată.');
        return;
      }
      notify(`Raportul lunar PDF a fost salvat în: ${result.filePath}`);
    } catch (reason) {
      notify(`Eroare la generarea PDF: ${errorMessage(reason)}`, 'error');
    } finally {
      setPdfBusy(false);
    }
  }

  async function handleSetDailyNotifications(enabled: boolean, time: string) {
    try {
      setScheduleBusy(true);
      const result = await window.electronAPI.setDailyNotifications(enabled, time);
      setNotificationStatus(result);
      if (result.error) {
        notify(result.error, 'error');
      } else if (enabled) {
        notify(`Notificările zilnice sunt active la ora ${result.time}.`);
      } else {
        notify('Notificările zilnice au fost dezactivate.');
      }
    } catch (reason) {
      notify(`Eroare la programarea notificărilor: ${errorMessage(reason)}`, 'error');
    } finally {
      setScheduleBusy(false);
    }
  }

  async function handleSetAutoBackup(enabled: boolean, time: string) {
    try {
      setAutoBackupBusy(true);
      const result = await window.electronAPI.setAutoBackup(enabled, time);
      setSystemSettings(result);
      notify(
        enabled
          ? `Copia automată zilnică este activă la ora ${result.autoBackupTime}. Se păstrează ultimele 7 copii.`
          : 'Copia automată zilnică a fost dezactivată.',
      );
    } catch (reason) {
      notify(`Eroare la programarea auto-backupului: ${errorMessage(reason)}`, 'error');
    } finally {
      setAutoBackupBusy(false);
    }
  }

  async function handleRunAutoBackup() {
    try {
      setAutoBackupBusy(true);
      const result = await window.electronAPI.runAutoBackupNow();
      await refreshData();
      if (!result.ok) {
        notify(`Nu s-a putut crea copia automată: ${result.error ?? 'eroare necunoscută'}`, 'error');
        return;
      }
      notify(`Copie automată creată. Se păstrează ultimele ${result.kept ?? 7} copii.`);
    } catch (reason) {
      notify(`Eroare la crearea copiei automate: ${errorMessage(reason)}`, 'error');
    } finally {
      setAutoBackupBusy(false);
    }
  }

  async function handleCheckHealth() {
    try {
      const result = await window.electronAPI.checkDatabaseHealth();
      await refreshData();
      notify(result.ok ? result.message : `${result.message} ${result.issues.join(' ')}`.trim(), result.ok ? 'success' : 'error');
    } catch (reason) {
      notify(`Eroare la verificarea bazei de date: ${errorMessage(reason)}`, 'error');
    }
  }

  async function handleRevealDatabase() {
    try {
      const result = await window.electronAPI.revealDatabase();
      if (!result.ok) {
        notify(`Nu s-a putut deschide locația: ${result.error ?? 'eroare necunoscută'}`, 'error');
      }
    } catch (reason) {
      notify(`Eroare la deschiderea locației: ${errorMessage(reason)}`, 'error');
    }
  }

  async function handleExportBackup() {
    try {
      setBackupBusy(true);
      const result = await window.electronAPI.exportBackup();
      if (result.cancelled) {
        notify('Exportul copiei de siguranță a fost anulat.');
        return;
      }
      await refreshData();
      notify(`Copie de siguranță salvată în: ${result.filePath}`);
    } catch (reason) {
      notify(`Eroare la export: ${errorMessage(reason)}`, 'error');
    } finally {
      setBackupBusy(false);
    }
  }

  async function handleImportBackup() {
    setImportConfirm(false);
    try {
      setBackupBusy(true);
      const result = await window.electronAPI.importBackup();
      if (result.cancelled) {
        notify('Restaurarea din fișier a fost anulată.');
        return;
      }
      await refreshData();
      notify(
        `Date restaurate: ${result.vehicles} vehicule, ${result.drivers} șoferi și ${result.maintenance ?? 0} intervenții. Sarcinile din backup au fost restaurate.`,
      );
    } catch (reason) {
      notify(`Eroare la restaurare: ${errorMessage(reason)}`, 'error');
    } finally {
      setBackupBusy(false);
    }
  }

  async function handleLoadDemo() {
    try {
      setBackupBusy(true);
      const result = await window.electronAPI.loadDemoData();
      await refreshData();
      notify(
        `Date demonstrative încărcate: ${result.vehicles} vehicule, ${result.drivers} șoferi, ${result.maintenance} intervenții și ${result.tasks} sarcini. Termenele sunt raportate la azi.`,
      );
      void window.electronAPI.showAlertNotifications().catch(() => undefined);
    } catch (reason) {
      notify(`Eroare la încărcarea datelor demonstrative: ${errorMessage(reason)}`, 'error');
    } finally {
      setBackupBusy(false);
    }
  }

  async function handleResetData() {
    setResetConfirm(false);
    try {
      setBackupBusy(true);
      await window.electronAPI.resetAllData();
      await refreshData();
      setRenewTarget(null);
      setView('dashboard');
      notify('Toate datele au fost sterse. Baza locala este goala.');
    } catch (reason) {
      notify(`Eroare la resetarea datelor: ${errorMessage(reason)}`, 'error');
    } finally {
      setBackupBusy(false);
    }
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-950 px-6">
        <div className="panel max-w-lg p-8 text-center">
          <AlertTriangle className="mx-auto mb-4 text-red-400" size={36} />
          <h1 className="text-lg font-bold text-white">Eroare la pornirea aplicației</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">{error}</p>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-navy-950 text-slate-400">
        <Loader2 className="animate-spin text-brand" size={30} />
        <p className="text-sm">Se initializeaza baza de date locala...</p>
      </div>
    );
  }

  return (
    <>
      <Layout
        view={view}
        onViewChange={setView}

        databasePath={databasePath}
        vehiclesCount={vehicles.length}
        driversCount={drivers.length}
        maintenanceCount={maintenance.length}
        tasksCount={tasks.filter((task) => task.status !== 'Finalizată').length}
        systemSettings={systemSettings}
        lastBackupAt={lastBackupAt}
        backupBusy={backupBusy}
        excelBusy={excelBusy}
        onExportExcel={() => void handleExportExcel()}
        onExportBackup={() => void handleExportBackup()}
        onImportBackup={() => setImportConfirm(true)}
        onLoadDemo={() => void handleLoadDemo()}
        onResetData={() => setResetConfirm(true)}
        onRevealDatabase={() => void handleRevealDatabase()}
        onCheckHealth={() => void handleCheckHealth()}
        onQuickSearch={() => setSearchOpen(true)}
      >
        {view === 'dashboard' && (
          <Dashboard
            vehicles={vehicles}
            drivers={drivers}
            tasks={tasks}
            systemSettings={systemSettings}
            onRenew={setRenewTarget}
            onPrintPdf={() => void handlePrintAlertsPdf()}
            pdfBusy={pdfBusy}
            notificationStatus={notificationStatus}
            scheduleBusy={scheduleBusy}
            onSetDailyNotifications={(enabled, time) => void handleSetDailyNotifications(enabled, time)}
            autoBackupBusy={autoBackupBusy}
            onSetAutoBackup={(enabled, time) => void handleSetAutoBackup(enabled, time)}
            onRunAutoBackup={() => void handleRunAutoBackup()}
            onNavigateTasks={() => setView('sarcini')}
            onCreateTask={(input) => void handleCreateTask(input)}
          />
        )}
        {view === 'vehicule' && (
          <Vehicles
            vehicles={vehicles}
            maintenance={maintenance}
            searchTerm={searchTerms.vehicule}
            onCreate={handleCreateVehicle}
            onUpdate={handleUpdateVehicle}
            onDelete={handleDeleteVehicle}
            onRenew={setRenewTarget}
            onCreateMaintenance={handleCreateMaintenance}
            onUpdateMaintenance={handleUpdateMaintenance}
            onDeleteMaintenance={handleDeleteMaintenance}
          />
        )}
        {view === 'soferi' && (
          <Drivers
            drivers={drivers}
            vehicles={vehicles}
            searchTerm={searchTerms.soferi}
            onCreate={handleCreateDriver}
            onUpdate={handleUpdateDriver}
            onDelete={handleDeleteDriver}
            onRenew={setRenewTarget}
          />
        )}
        {view === 'mentenanta' && (
          <Maintenance
            maintenance={maintenance}
            vehicles={vehicles}
            searchTerm={searchTerms.mentenanta}
            onCreate={handleCreateMaintenance}
            onUpdate={handleUpdateMaintenance}
            onDelete={handleDeleteMaintenance}
          />
        )}
        {view === 'sarcini' && (
          <Tasks
            tasks={tasks}
            searchTerm={searchTerms.sarcini}
            onCreate={handleCreateTask}
            onUpdate={handleUpdateTask}
            onDelete={handleDeleteTask}
          />
        )}
        {view === 'audit' && (
          <Audit
            activity={activity}
            onPrintPdf={() => void handlePrintActivityPdf()}
            pdfBusy={pdfBusy}
          />
        )}
        {view === 'rapoarte' && (
          <Reports
            vehicles={vehicles}
            drivers={drivers}
            maintenance={maintenance}
            tasks={tasks}
            pdfBusy={pdfBusy}
            onPrint={(month) => void handlePrintMonthlyPdf(month)}
          />
        )}
        {view === 'ajutor' && <Help context={helpContext} onNavigate={setView} />}
      </Layout>

      <QuickSearch
        open={searchOpen}
        vehicles={vehicles}
        drivers={drivers}
        tasks={tasks}
        maintenance={maintenance}
        onClose={() => setSearchOpen(false)}
        onSelect={handleQuickSearchSelect}
      />

      <RenewModal
        target={renewTarget}
        onClose={() => setRenewTarget(null)}
        onSave={handleRenew}
      />

      {importConfirm && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-navy-950/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-navy-700 bg-navy-900 p-6 shadow-2xl">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-300 ring-1 ring-amber-500/20">
              <AlertTriangle size={21} />
            </div>
            <h3 className="text-base font-bold text-white">Restaurare din fișier</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Datele curente (vehicule, soferi, sarcini si jurnalul de mentenanta) vor fi inlocuite
              complet cu cele din fisierul de backup ales. Aceasta actiune nu poate fi anulata.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" className="btn-secondary" onClick={() => setImportConfirm(false)}>
                Anulează
              </button>
              <button
                type="button"
                onClick={() => void handleImportBackup()}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-bold text-navy-950 transition hover:bg-orange-400"
              >
                Continuă și alege fișierul
              </button>
            </div>
          </div>
        </div>
      )}

      {resetConfirm && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-navy-950/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-red-500/25 bg-navy-900 p-6 shadow-2xl">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/10 text-red-300 ring-1 ring-red-500/20">
              <AlertTriangle size={21} />
            </div>
            <h3 className="text-base font-bold text-white">Golește Toate Datele (Reset)</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Vor fi sterse definitiv vehiculele, soferii, sarcinile si interventiile de mentenanta
              din baza de date locala, inclusiv datele demonstrative. Jurnalul de activitate ramane
              pastrat. Aceasta actiune nu poate fi anulata.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" className="btn-secondary" onClick={() => setResetConfirm(false)}>
                Anulează
              </button>
              <button
                type="button"
                onClick={() => void handleResetData()}
                className="inline-flex items-center gap-2 rounded-lg bg-red-500 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-400"
              >
                Șterge toate datele
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-[80] flex max-w-md items-start gap-2.5 rounded-lg border px-4 py-3 text-sm shadow-card ${
            toast.tone === 'error'
              ? 'border-red-500/40 bg-navy-850 text-red-300'
              : 'border-emerald-500/30 bg-navy-850 text-emerald-300'
          }`}
        >
          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${toast.tone === 'error' ? 'bg-red-400' : 'bg-emerald-400'}`} />
          <span className="break-all">{toast.text}</span>
        </div>
      )}
    </>
  );
}
