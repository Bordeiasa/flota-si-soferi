import type { ReactNode } from 'react';
import {
  CircleHelp,
  ClipboardList,
  FileBarChart2,
  FileSpreadsheet,
  FolderOpen,
  History,
  LayoutDashboard,
  Loader2,
  Search,
  ShieldCheck,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';
import type { SystemSettings } from '../../shared/types';
import { todayRo } from '../utils/dates';
import BackupMenu from './BackupMenu';

export type View =
  | 'dashboard'
  | 'vehicule'
  | 'soferi'
  | 'mentenanta'
  | 'sarcini'
  | 'audit'
  | 'rapoarte'
  | 'ajutor';

interface LayoutProps {
  view: View;
  onViewChange: (view: View) => void;
  databasePath: string;
  vehiclesCount: number;
  driversCount: number;
  maintenanceCount: number;
  tasksCount: number;
  systemSettings: SystemSettings | null;
  lastBackupAt: string | null;
  backupBusy: boolean;
  excelBusy: boolean;
  onExportExcel: () => void;
  onExportBackup: () => void;
  onImportBackup: () => void;
  onLoadDemo: () => void;
  onResetData: () => void;
  onRevealDatabase: () => void;
  onCheckHealth: () => void;
  onQuickSearch: () => void;
  children: ReactNode;
}

interface NavItemProps {
  icon: ReactNode;
  label: string;
  active: boolean;
  onClick?: () => void;
}

function NavItem({ icon, label, active, onClick }: NavItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
        active
          ? 'bg-brand/15 text-brand ring-1 ring-brand/25'
          : 'text-slate-400 hover:bg-navy-800 hover:text-slate-100'
      }`}
    >
      <span className={active ? 'text-brand' : ''}>{icon}</span>
      <span className="flex-1 text-left">{label}</span>
    </button>
  );
}

function formatCheckTime(value: string | null): string {
  if (!value) return 'nu a fost verificată încă';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('ro-RO', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export default function Layout({
  view,
  onViewChange,
  databasePath,
  vehiclesCount,
  driversCount,
  maintenanceCount,
  tasksCount,
  systemSettings,
  lastBackupAt,
  backupBusy,
  excelBusy,
  onExportExcel,
  onExportBackup,
  onImportBackup,
  onLoadDemo,
  onResetData,
  onRevealDatabase,
  onCheckHealth,
  onQuickSearch,
  children,
}: LayoutProps) {
  const titles: Record<View, string> = {
    dashboard: 'Panou de Control',
    vehicule: 'Vehicule',
    soferi: 'Șoferi',
    mentenanta: 'Jurnal Mentenanță',
    sarcini: 'Sarcini de Urmărire',
    audit: 'Jurnal de Activitate',
    rapoarte: 'Rapoarte Lunare',
    ajutor: 'Ajutor & Ghid Utilizare',
  };
  const healthOk = systemSettings?.healthOk !== false;

  return (
    <div className="flex h-screen overflow-hidden bg-navy-950">
      <aside className="flex w-64 shrink-0 flex-col border-r border-navy-800 bg-navy-900">
        <div className="flex items-center gap-3 border-b border-navy-800 px-5 py-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand text-navy-950">
            <Truck size={22} strokeWidth={2.3} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-black uppercase tracking-wider text-white">Flota si Soferi</p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand">Flotă & Șoferi</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-600">Meniu</p>
          <NavItem
            icon={<LayoutDashboard size={18} />}
            label="Dashboard"
            active={view === 'dashboard'}
            onClick={() => onViewChange('dashboard')}
          />
          <NavItem
            icon={<Truck size={18} />}
            label="Vehicule"
            active={view === 'vehicule'}
            onClick={() => onViewChange('vehicule')}
          />
          <NavItem
            icon={<Users size={18} />}
            label="Șoferi"
            active={view === 'soferi'}
            onClick={() => onViewChange('soferi')}
          />
          <NavItem
            icon={<Wrench size={18} />}
            label={`Jurnal Mentenanță (${maintenanceCount})`}
            active={view === 'mentenanta'}
            onClick={() => onViewChange('mentenanta')}
          />
          <NavItem
            icon={<ClipboardList size={18} />}
            label={`Sarcini (${tasksCount})`}
            active={view === 'sarcini'}
            onClick={() => onViewChange('sarcini')}
          />
          <NavItem
            icon={<History size={18} />}
            label="Jurnal Activitate"
            active={view === 'audit'}
            onClick={() => onViewChange('audit')}
          />
          <NavItem
            icon={<FileBarChart2 size={18} />}
            label="Raport Lunar"
            active={view === 'rapoarte'}
            onClick={() => onViewChange('rapoarte')}
          />
          <NavItem
            icon={<CircleHelp size={18} />}
            label="Ajutor"
            active={view === 'ajutor'}
            onClick={() => onViewChange('ajutor')}
          />
        </nav>

        <div className="border-t border-navy-800 px-4 py-4">
          <button
            type="button"
            onClick={onCheckHealth}
            title={`${systemSettings?.healthMessage ?? 'Verifică integritatea bazei de date'}\nUltima verificare: ${formatCheckTime(systemSettings?.lastHealthCheckAt ?? null)}`}
            className={`mb-3 flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[11px] transition ${
              healthOk
                ? 'border-emerald-500/25 bg-emerald-500/5 text-emerald-300 hover:bg-emerald-500/10'
                : 'border-amber-500/30 bg-amber-500/5 text-amber-300 hover:bg-amber-500/10'
            }`}
          >
            <ShieldCheck size={14} className="shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{healthOk ? 'Date verificate' : 'Verificare cu avertismente'}</span>
              <span className="block truncate text-[10px] text-slate-500">
                Ultima verificare: {formatCheckTime(systemSettings?.lastHealthCheckAt ?? null)}
              </span>
            </span>
          </button>

          <div className="mb-2 text-[10px] leading-relaxed text-slate-600" title={databasePath}>
            <span className="font-semibold text-slate-500">Bază de date locală:</span>
            <span className="mt-0.5 block break-all font-mono">{databasePath || '—'}</span>
          </div>
          <button
            type="button"
            onClick={onRevealDatabase}
            className="mb-2 flex w-full items-center justify-center gap-2 rounded-lg border border-navy-700 px-3 py-2 text-xs font-semibold text-slate-400 transition hover:border-brand/40 hover:text-brand"
            title="Deschide folderul care conține fișierul database.json"
          >
            <FolderOpen size={15} />
            Deschide locația
          </button>

        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-navy-800 bg-navy-900/60 px-7 py-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand">
              Flota si Soferi
            </p>
            <h1 className="truncate text-xl font-bold capitalize text-white">{titles[view]}</h1>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden text-right text-xs text-slate-400 lg:block">{todayRo()}</span>
            <span className="hidden h-6 w-px bg-navy-700 lg:block" />
            <span className="rounded-full border border-navy-700 bg-navy-800 px-3 py-1.5 text-[11px] font-semibold text-slate-300">
              {vehiclesCount} {vehiclesCount === 1 ? 'vehicul' : 'vehicule'}
            </span>
            <span className="rounded-full border border-navy-700 bg-navy-800 px-3 py-1.5 text-[11px] font-semibold text-slate-300">
              {driversCount} {driversCount === 1 ? 'șofer' : 'șoferi'}
            </span>
            <span className="hidden h-6 w-px bg-navy-700 lg:block" />
            <button
              type="button"
              onClick={onQuickSearch}
              title="Căutare rapidă în vehicule, șoferi, sarcini și mentenanță (Ctrl+K)"
              aria-label="Deschide căutarea rapidă"
              className="inline-flex items-center gap-2 rounded-lg border border-navy-700 bg-navy-800 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-brand/40 hover:text-brand"
            >
              <Search size={15} />
              <span className="hidden xl:inline">Caută rapid</span>
              <kbd className="hidden rounded border border-navy-600 px-1 font-mono text-[10px] text-slate-500 xl:inline">Ctrl+K</kbd>
            </button>
            <button
              type="button"
              onClick={onExportExcel}
              disabled={excelBusy}
              title="Exportă flota, șoferii, jurnalul de mentenanță și alertele într-un fișier Excel cu 4 foi"
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
            >
              {excelBusy ? <Loader2 size={15} className="animate-spin" /> : <FileSpreadsheet size={15} />}
              <span className="hidden xl:inline">Exportă în Excel (.xlsx)</span>
              <span className="xl:hidden">Excel</span>
            </button>
            <BackupMenu
              lastBackupAt={lastBackupAt}
              busy={backupBusy}
              onExport={onExportBackup}
              onImport={onImportBackup}
              onLoadDemo={onLoadDemo}
              onReset={onResetData}
            />
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto px-7 py-6">{children}</main>
      </div>
    </div>
  );
}
