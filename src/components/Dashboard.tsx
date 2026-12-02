import { useState, type ReactNode } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  Bell,
  CalendarClock,
  ChevronDown,
  CalendarDays,
  CircleCheck,
  Clock3,
  Database,
  FileDown,
  Lightbulb,
  ListChecks,
  Loader2,
  RefreshCw,
  Save,
  ShieldAlert,
  Truck,
  Users,
} from 'lucide-react';
import type {
  Driver,
  FleetAlert,
  FollowUpTask,
  FollowUpTaskInput,
  NotificationScheduleResult,
  RenewTarget,
  SystemSettings,
  Vehicle,
} from '../../shared/types';
import { buildAlerts } from '../utils/alerts';
import { daysUntil, describeDays, formatDateRo } from '../utils/dates';

interface DashboardProps {
  vehicles: Vehicle[];
  drivers: Driver[];
  tasks: FollowUpTask[];
  systemSettings: SystemSettings | null;
  onRenew: (target: RenewTarget) => void;
  onPrintPdf: () => void;
  pdfBusy: boolean;
  notificationStatus: NotificationScheduleResult | null;
  scheduleBusy: boolean;
  onSetDailyNotifications: (enabled: boolean, time: string) => void;
  autoBackupBusy: boolean;
  onSetAutoBackup: (enabled: boolean, time: string) => void;
  onRunAutoBackup: () => void;
  onNavigateTasks: () => void;
  onCreateTask: (input: FollowUpTaskInput) => void;
}

interface KpiCardProps {
  label: string;
  value: number;
  hint: string;
  icon: ReactNode;
  accent: string;
  iconWrap: string;
}

function KpiCard({ label, value, hint, icon, accent, iconWrap }: KpiCardProps) {
  return (
    <div className="panel relative overflow-hidden p-5">
      <div className={`absolute right-0 top-0 h-24 w-24 rounded-full opacity-10 blur-2xl ${accent}`} />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>
          <p className={`mt-3 text-4xl font-black tabular-nums ${accent}`}>{value}</p>
        </div>
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconWrap}`}>{icon}</div>
      </div>
      <p className="mt-4 border-t border-navy-800 pt-3 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

interface AccordionItemProps {
  id: string;
  title: string;
  subtitle?: ReactNode;
  icon: ReactNode;
  iconWrap: string;
  badge?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
}

/** Element de acordeon: antetul rămâne mereu vizibil, conținutul se poate plia. */
function AccordionItem({
  id,
  title,
  subtitle,
  icon,
  iconWrap,
  badge,
  actions,
  children,
  defaultOpen = true,
}: AccordionItemProps) {
  const [open, setOpen] = useState(defaultOpen);
  const headerId = `${id}-antet`;
  const contentId = `${id}-continut`;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 border-b border-navy-800 px-5 py-4">
        <button
          id={headerId}
          type="button"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setOpen((current) => !current)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60"
          title={open ? `Pliază ${title}` : `Extinde ${title}`}
        >
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconWrap}`}>
            {icon}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-white">{title}</h3>
              {badge}
            </span>
            {subtitle && <span className="mt-0.5 block text-xs text-slate-500">{subtitle}</span>}
          </span>
          <ChevronDown
            size={17}
            aria-hidden="true"
            className={`shrink-0 text-slate-500 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>}
      </div>
      <div id={contentId} role="region" aria-labelledby={headerId} hidden={!open}>
        {children}
      </div>
    </div>
  );
}

interface Recommendation {
  id: string;
  priority: number;
  icon: ReactNode;
  iconWrap: string;
  title: string;
  details: string;
  actionLabel: string;
  onAction: () => void;
  secondary?: { label: string; onClick: () => void };
  done?: boolean;
  disabled?: boolean;
}

function severityStyles(severity: FleetAlert['severity']) {
  if (severity === 'expired') {
    return {
      row: 'bg-red-500/[0.04]',
      number: 'bg-red-500/15 text-red-400 ring-1 ring-red-500/30',
      status: 'border-red-500/30 bg-red-500/10 text-red-400',
      dot: 'bg-red-500',
      label: 'Expirat',
    };
  }
  if (severity === 'today') {
    return {
      row: 'bg-orange-500/[0.04]',
      number: 'bg-orange-500/15 text-orange-400 ring-1 ring-orange-500/30',
      status: 'border-orange-500/30 bg-orange-500/10 text-orange-400',
      dot: 'bg-orange-500',
      label: 'Expiră astăzi',
    };
  }
  return {
    row: '',
    number: 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30',
    status: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    dot: 'bg-amber-400',
    label: 'Atenție',
  };
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return 'nicio copie încă';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('ro-RO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function localIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function taskDueLabel(task: FollowUpTask): { label: string; tone: string } {
  if (!task.dueDate) return { label: 'fără termen', tone: 'text-slate-500' };
  const days = daysUntil(task.dueDate);
  if (days < 0) return { label: `întârziată ${Math.abs(days)} zile`, tone: 'text-red-400' };
  if (days === 0) return { label: 'termen astăzi', tone: 'text-orange-400' };
  if (days <= 7) return { label: `${days} zile rămase`, tone: 'text-amber-300' };
  return { label: formatDateRo(task.dueDate), tone: 'text-slate-400' };
}

export default function Dashboard({
  vehicles,
  drivers,
  tasks,
  systemSettings,
  onRenew,
  onPrintPdf,
  pdfBusy,
  notificationStatus,
  scheduleBusy,
  onSetDailyNotifications,
  autoBackupBusy,
  onSetAutoBackup,
  onRunAutoBackup,
  onNavigateTasks,
  onCreateTask,
}: DashboardProps) {
  const alerts = buildAlerts(vehicles, drivers);
  const expiredCount = alerts.filter((alert) => alert.severity === 'expired').length;
  const soonCount = alerts.filter((alert) => alert.severity !== 'expired').length;
  const notificationsEnabled = notificationStatus?.enabled === true;
  const notificationTime = notificationStatus?.time ?? '08:00';

  const openTasks = tasks.filter((task) => task.status !== 'Finalizată');
  const overdueCount = openTasks.filter(
    (task) => task.dueDate && daysUntil(task.dueDate) < 0,
  ).length;
  const dueTodayCount = openTasks.filter(
    (task) => task.dueDate && daysUntil(task.dueDate) === 0,
  ).length;
  const nextTasks = [...openTasks]
    .filter((task) => Boolean(task.dueDate))
    .sort((left, right) => (left.dueDate ?? '').localeCompare(right.dueDate ?? ''))
    .slice(0, 3);

  const autoBackupEnabled = systemSettings?.autoBackupEnabled === true;
  const autoBackupTime = systemSettings?.autoBackupTime ?? '03:00';

  const todayIso = localIsoDate();
  const recommendations: Recommendation[] = [];

  for (const alert of alerts.filter((item) => item.daysRemaining <= 7).slice(0, 3)) {
    const taskTitle = `Reînnoiește ${alert.documentLabel} — ${alert.entityLabel}`;
    const taskExists = openTasks.some((task) => task.title === taskTitle);
    recommendations.push({
      id: `document-${alert.id}`,
      priority: alert.severity === 'expired' ? 0 : alert.severity === 'today' ? 1 : 2,
      icon: <RefreshCw size={16} />,
      iconWrap:
        alert.severity === 'expired'
          ? 'bg-red-500/10 text-red-400 ring-1 ring-red-500/20'
          : 'bg-amber-500/10 text-amber-300 ring-1 ring-amber-500/20',
      title: taskTitle,
      details: `${alert.entityType === 'vehicle' ? 'Vehicul' : 'Șofer'} · ${describeDays(alert.daysRemaining)} · termen ${formatDateRo(alert.expiryDate)}`,
      actionLabel: taskExists ? 'Sarcină existentă' : 'Creează sarcina',
      onAction: () =>
        onCreateTask({
          title: taskTitle,
          details: `${alert.entityType === 'vehicle' ? 'Vehicul' : 'Șofer'} ${alert.entityLabel} · ${alert.documentLabel} · termen ${formatDateRo(alert.expiryDate)}`,
          dueDate: alert.daysRemaining <= 0 ? todayIso : alert.expiryDate,
          status: 'De făcut',
        }),
      secondary: {
        label: 'Reînnoiește acum',
        onClick: () =>
          onRenew({
            entityType: alert.entityType,
            entityId: alert.entityId,
            entityLabel: alert.entityLabel,
            documentKey: alert.documentKey,
            documentLabel: alert.documentLabel,
            currentExpiry: alert.expiryDate,
            options: [],
          }),
      },
      done: taskExists,
    });
  }

  for (const task of [...openTasks]
    .filter((item) => Boolean(item.dueDate) && daysUntil(item.dueDate as string) <= 0)
    .sort((left, right) => (left.dueDate ?? '').localeCompare(right.dueDate ?? ''))
    .slice(0, 2)) {
    const overdue = daysUntil(task.dueDate as string) < 0;
    recommendations.push({
      id: `sarcina-${task.id}`,
      priority: overdue ? 0 : 1,
      icon: <ListChecks size={16} />,
      iconWrap: overdue
        ? 'bg-red-500/10 text-red-400 ring-1 ring-red-500/20'
        : 'bg-orange-500/10 text-orange-400 ring-1 ring-orange-500/20',
      title: `Finalizează sarcina „${task.title}”`,
      details: `${taskDueLabel(task).label} · status: ${task.status}`,
      actionLabel: 'Deschide sarcinile',
      onAction: onNavigateTasks,
    });
  }

  if (!notificationsEnabled) {
    recommendations.push({
      id: 'recomandare-notificari',
      priority: 4,
      icon: <Bell size={16} />,
      iconWrap: 'bg-sky-500/10 text-sky-400 ring-1 ring-sky-500/20',
      title: 'Activează notificările zilnice',
      details:
        'Primești automat un rezumat al alertelor și sarcinilor, inclusiv când aplicația este închisă.',
      actionLabel: scheduleBusy ? 'Se salvează…' : 'Activează',
      onAction: () => onSetDailyNotifications(true, notificationTime),
      disabled: scheduleBusy || notificationStatus === null,
    });
  }

  if (!autoBackupEnabled) {
    recommendations.push({
      id: 'recomandare-copie-automata',
      priority: 5,
      icon: <Database size={16} />,
      iconWrap: 'bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20',
      title: 'Pornește copia automată zilnică',
      details: 'Păstrezi ultimele 7 copii ale bazei de date, fără internet.',
      actionLabel: autoBackupBusy ? 'Se salvează…' : 'Activează',
      onAction: () => onSetAutoBackup(true, autoBackupTime),
      disabled: autoBackupBusy,
    });
  }

  recommendations.sort((left, right) => left.priority - right.priority);
  const visibleRecommendations = recommendations.slice(0, 6);

  return (
    <div className="mx-auto max-w-[1500px] space-y-6">
      <div>
        <h2 className="text-lg font-bold text-white">Bun venit în panoul de control</h2>
        <p className="mt-1 text-sm text-slate-400">
          Starea flotei, a documentelor și a termenelor limită, actualizată local pe acest computer.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Vehicule"
          value={vehicles.length}
          hint="Cap tractoare, semiremorci, dube"
          icon={<Truck size={21} />}
          accent="text-brand"
          iconWrap="bg-brand/10 text-brand ring-1 ring-brand/20"
        />
        <KpiCard
          label="Total Șoferi"
          value={drivers.length}
          hint="Șoferi înregistrați în aplicație"
          icon={<Users size={21} />}
          accent="text-sky-400"
          iconWrap="bg-sky-500/10 text-sky-400 ring-1 ring-sky-500/20"
        />
        <KpiCard
          label="Documente Expirate"
          value={expiredCount}
          hint="Termen depășit — acțiune imediată"
          icon={<ShieldAlert size={21} />}
          accent="text-red-400"
          iconWrap="bg-red-500/10 text-red-400 ring-1 ring-red-500/20"
        />
        <KpiCard
          label="Expiră în < 30 zile"
          value={soonCount}
          hint="Programați reînnoirea documentelor"
          icon={<Clock3 size={21} />}
          accent="text-amber-300"
          iconWrap="bg-amber-500/10 text-amber-300 ring-1 ring-amber-500/20"
        />
      </div>

      <section className="panel overflow-hidden">
        <AccordionItem
          id="recomandari-azi"
          title="Recomandări pentru azi"
          subtitle="Acțiuni sugerate automat de datele locale, în ordinea urgenței."
          icon={<Lightbulb size={19} />}
          iconWrap="bg-brand/10 text-brand ring-1 ring-brand/20"
          badge={
            <span className="rounded-full border border-navy-600 bg-navy-800 px-2.5 py-0.5 text-[10px] font-semibold text-slate-300">
              {visibleRecommendations.length}{' '}
              {visibleRecommendations.length === 1 ? 'recomandare' : 'recomandări'}
            </span>
          }
          actions={
            <button
              type="button"
              onClick={onNavigateTasks}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-navy-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 transition hover:border-brand/40 hover:text-brand"
            >
              Toate sarcinile <ArrowRight size={13} />
            </button>
          }
        >
          {visibleRecommendations.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20">
                <CircleCheck size={24} />
              </div>
              <p className="text-sm font-semibold text-slate-200">Totul este la zi</p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                Nu există recomandări urgente: documentele sunt valabile, sarcinile sunt la zi, iar
                protecțiile locale sunt active.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-navy-800">
              {visibleRecommendations.map((recommendation) => (
                <li
                  key={recommendation.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${recommendation.iconWrap}`}
                    >
                      {recommendation.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-100">{recommendation.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                        {recommendation.details}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {recommendation.secondary && (
                      <button
                        type="button"
                        onClick={recommendation.secondary.onClick}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700 px-2.5 py-2 text-[11px] font-semibold text-slate-400 transition hover:border-brand/40 hover:text-brand"
                      >
                        {recommendation.secondary.label}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={recommendation.onAction}
                      disabled={recommendation.disabled || recommendation.done}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-bold transition disabled:opacity-60 ${
                        recommendation.done
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                          : 'border-brand/40 bg-brand/10 text-brand hover:bg-brand/20'
                      }`}
                    >
                      {recommendation.done && <CircleCheck size={13} />}
                      {recommendation.actionLabel}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </AccordionItem>
      </section>

      <section className="panel overflow-hidden">
        <AccordionItem
          id="rezumatul-zilei"
          title="Rezumatul zilei"
          subtitle="Alerte și sarcini care necesită atenție azi."
          icon={<CalendarDays size={19} />}
          iconWrap="bg-brand/10 text-brand ring-1 ring-brand/20"
          actions={
            <button
              type="button"
              onClick={onNavigateTasks}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-navy-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 transition hover:border-brand/40 hover:text-brand"
            >
              Toate sarcinile <ArrowRight size={13} />
            </button>
          }
        >
          <div className="grid grid-cols-3 gap-px bg-navy-800">
            {[
              { label: 'Documente expirate', value: expiredCount, tone: 'text-red-400' },
              { label: 'Sarcini deschise', value: openTasks.length, tone: 'text-brand' },
              { label: 'Sarcini întârziate', value: overdueCount, tone: 'text-amber-300' },
            ].map((item) => (
              <div key={item.label} className="bg-navy-900 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{item.label}</p>
                <p className={`mt-1 text-2xl font-black tabular-nums ${item.tone}`}>{item.value}</p>
              </div>
            ))}
          </div>
          <div className="px-5 py-4">
            {nextTasks.length === 0 ? (
              <p className="flex items-center gap-2 text-xs text-slate-500">
                <CircleCheck size={15} className="text-emerald-400" />
                {dueTodayCount === 0
                  ? 'Nicio sarcină cu termen apropiat. Totul este la zi.'
                  : `${dueTodayCount} ${dueTodayCount === 1 ? 'sarcină are' : 'sarcini au'} termen astăzi.`}
              </p>
            ) : (
              <ul className="space-y-2">
                {nextTasks.map((task) => {
                  const due = taskDueLabel(task);
                  return (
                    <li key={task.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-navy-800 bg-navy-950/40 px-3 py-2">
                      <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-200">{task.title}</span>
                      <span className="flex items-center gap-2 text-[11px]">
                        <span className={`font-semibold ${due.tone}`}>{due.label}</span>
                        <span className="rounded-full border border-navy-700 px-2 py-0.5 text-slate-400">{task.status}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </AccordionItem>

        <div className="border-t border-navy-800" />

        <AccordionItem
          id="copie-automata-zilnica"
          title="Copie automată zilnică"
          subtitle={
            <>
              Se păstrează ultimele 7 copii în folderul{' '}
              <span className="font-mono text-slate-400">backups</span>.
            </>
          }
          icon={<Database size={19} />}
          iconWrap={
            autoBackupEnabled
              ? 'bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/25'
              : 'bg-navy-800 text-slate-400 ring-1 ring-navy-700'
          }
          badge={
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${
                autoBackupEnabled
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-navy-600 bg-navy-800 text-slate-400'
              }`}
            >
              {autoBackupEnabled ? 'ACTIVĂ' : 'DEZACTIVATĂ'}
            </span>
          }
        >
          <div className="space-y-4 px-5 py-4">
            <p className="text-xs text-slate-400">
              Ultima copie: <span className="font-semibold text-slate-200">{formatDateTime(systemSettings?.lastAutoBackupAt)}</span>
            </p>
            {systemSettings?.healthMessage && (
              <p className="text-[11px] text-slate-500" title={systemSettings.healthMessage}>
                Verificare bază: <span className={systemSettings.healthOk ? 'text-emerald-400' : 'text-amber-300'}>
                  {systemSettings.healthOk ? 'date verificate' : 'avertismente'}
                </span>
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              {autoBackupEnabled && (
                <label className="flex items-center gap-2 text-xs text-slate-400">
                  <Clock3 size={14} className="text-brand" />
                  Ora
                  <input
                    type="time"
                    value={autoBackupTime}
                    disabled={autoBackupBusy}
                    onChange={(event) => onSetAutoBackup(true, event.target.value)}
                    aria-label="Ora copiei automate zilnice"
                    className="rounded-lg border border-navy-600 bg-navy-850 px-2 py-1.5 text-xs text-slate-100 outline-none focus:border-brand disabled:opacity-50"
                  />
                </label>
              )}
              <button
                type="button"
                aria-pressed={autoBackupEnabled}
                onClick={() => onSetAutoBackup(!autoBackupEnabled, autoBackupTime)}
                disabled={autoBackupBusy}
                className={`inline-flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-bold transition disabled:opacity-50 ${
                  autoBackupEnabled
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                    : 'border-navy-600 bg-navy-800 text-slate-300 hover:border-brand/40 hover:text-white'
                }`}
              >
                <span
                  className={`relative h-4 w-8 shrink-0 rounded-full transition ${autoBackupEnabled ? 'bg-emerald-500' : 'bg-slate-600'}`}
                  aria-hidden="true"
                >
                  <span
                    className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${autoBackupEnabled ? 'left-[18px]' : 'left-0.5'}`}
                  />
                </span>
                {autoBackupBusy ? 'Se salvează…' : autoBackupEnabled ? 'Dezactivează' : 'Activează'}
              </button>
              <button
                type="button"
                onClick={onRunAutoBackup}
                disabled={autoBackupBusy}
                className="inline-flex items-center gap-2 rounded-lg border border-navy-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-brand/40 hover:text-brand disabled:opacity-50"
              >
                {autoBackupBusy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                Rulează acum
              </button>
            </div>
          </div>
        </AccordionItem>
      </section>

      <section className="panel overflow-hidden">
        <AccordionItem
          id="alerte-prioritare"
          title="Alerte Prioritare (Flotă & Șoferi)"
          subtitle="Documente expirate sau care expiră în mai puțin de 30 de zile, ordonate după urgență."
          icon={<AlertOctagon size={19} />}
          iconWrap="bg-red-500/10 text-red-400 ring-1 ring-red-500/20"
          badge={
            <span className="rounded-full border border-navy-600 bg-navy-800 px-2.5 py-0.5 text-[10px] font-semibold text-slate-300">
              {alerts.length} {alerts.length === 1 ? 'alertă' : 'alerte'}
            </span>
          }
          actions={
            <button
              type="button"
              onClick={onPrintPdf}
              disabled={pdfBusy}
              className="btn-secondary whitespace-nowrap disabled:opacity-50"
              title="Generează un raport PDF cu toate alertele active"
            >
              {pdfBusy ? <Loader2 size={15} className="animate-spin" /> : <FileDown size={15} />}
              Printează / Salvează PDF Alerte
            </button>
          }
        >
          {alerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20">
                <CircleCheck size={28} />
              </div>
              <p className="text-sm font-semibold text-slate-200">Nicio alertă prioritară</p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                Toate documentele introduse sunt valabile mai mult de 30 de zile sau nu au dată de expirare.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-left text-sm">
                <thead>
                  <tr className="border-b border-navy-800 bg-navy-900/60 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    <th className="px-5 py-3">Entitate</th>
                    <th className="px-5 py-3">Document</th>
                    <th className="px-5 py-3">Data expirării</th>
                    <th className="px-5 py-3">Zile rămase</th>
                    <th className="px-5 py-3">Stare</th>
                    <th className="px-5 py-3 text-right">Acțiune</th>
                  </tr>
                </thead>
                <tbody>
                  {alerts.map((alert) => {
                    const style = severityStyles(alert.severity);
                    return (
                      <tr key={alert.id} className={`border-b border-navy-800/60 transition hover:bg-navy-800/40 ${style.row}`}>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                            <div>
                              <p className="font-semibold text-slate-100">{alert.entityLabel}</p>
                              <p className="text-[10px] uppercase tracking-wide text-slate-500">
                                {alert.entityType === 'vehicle' ? 'Vehicul' : 'Șofer'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-slate-300">{alert.documentLabel}</td>
                        <td className="px-5 py-3.5 tabular-nums text-slate-400">{formatDateRo(alert.expiryDate)}</td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className={`inline-flex min-w-[70px] justify-center rounded-md px-2 py-1 text-xs font-bold tabular-nums ${style.number}`}>
                              {alert.daysRemaining > 0 ? `+${alert.daysRemaining}` : alert.daysRemaining} zile
                            </span>
                            <span className="text-xs text-slate-400">{describeDays(alert.daysRemaining)}</span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${style.status}`}>
                            <CalendarClock size={12} />
                            {style.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => onRenew({
                              entityType: alert.entityType,
                              entityId: alert.entityId,
                              entityLabel: alert.entityLabel,
                              documentKey: alert.documentKey,
                              documentLabel: alert.documentLabel,
                              currentExpiry: alert.expiryDate,
                              options: [],
                            })}
                            aria-label={`Reînnoiește ${alert.documentLabel} pentru ${alert.entityLabel}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-brand/40 bg-brand/10 px-2.5 py-1.5 text-[11px] font-semibold text-brand transition hover:bg-brand/20"
                          >
                            <RefreshCw size={13} />
                            Reînnoiește
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </AccordionItem>

        <div className="border-t border-navy-800" />

        <AccordionItem
          id="notificari-zilnice"
          title="Notificări zilnice Windows"
          subtitle={
            notificationsEnabled
              ? `Programată zilnic la ora ${notificationTime}. Rezumatul alertelor și al sarcinilor apare automat și când aplicația este închisă — nu mai trebuie apăsat nimic.`
              : 'Activează pentru a primi zilnic un rezumat al alertelor și sarcinilor, automat, fără a apăsa vreun buton.'
          }
          icon={<Bell size={19} />}
          iconWrap={
            notificationsEnabled
              ? 'bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/25'
              : 'bg-navy-800 text-slate-400 ring-1 ring-navy-700'
          }
          badge={
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${
                notificationsEnabled
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-navy-600 bg-navy-800 text-slate-400'
              }`}
            >
              {notificationStatus === null
                ? 'SE VERIFICĂ'
                : notificationsEnabled
                  ? 'ACTIVĂ'
                  : 'DEZACTIVATĂ'}
            </span>
          }
        >
          <div className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            {notificationStatus?.error && (
              <p className="text-xs text-amber-300">{notificationStatus.error}</p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              {notificationsEnabled && (
                <label className="flex items-center gap-2 text-xs text-slate-400">
                  <CalendarDays size={14} className="text-brand" />
                  Ora
                  <input
                    type="time"
                    value={notificationTime}
                    disabled={scheduleBusy}
                    onChange={(event) => onSetDailyNotifications(true, event.target.value)}
                    aria-label="Ora notificării zilnice"
                    className="rounded-lg border border-navy-600 bg-navy-850 px-2 py-1.5 text-xs text-slate-100 outline-none focus:border-brand disabled:opacity-50"
                  />
                </label>
              )}
              <button
                type="button"
                aria-pressed={notificationsEnabled}
                onClick={() => onSetDailyNotifications(!notificationsEnabled, notificationTime)}
                disabled={scheduleBusy || notificationStatus === null}
                className={`inline-flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-bold transition disabled:opacity-50 ${
                  notificationsEnabled
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                    : 'border-navy-600 bg-navy-800 text-slate-300 hover:border-brand/40 hover:text-white'
                }`}
                title={
                  notificationsEnabled
                    ? 'Oprește notificările zilnice și șterge sarcina din Windows'
                    : 'Programează un rezumat zilnic în Windows, fără internet'
                }
              >
                <span
                  className={`relative h-4 w-8 shrink-0 rounded-full transition ${notificationsEnabled ? 'bg-emerald-500' : 'bg-slate-600'}`}
                  aria-hidden="true"
                >
                  <span
                    className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${notificationsEnabled ? 'left-[18px]' : 'left-0.5'}`}
                  />
                </span>
                {scheduleBusy
                  ? 'Se salvează…'
                  : notificationsEnabled
                    ? 'Dezactivează notificările'
                    : 'Activează notificările'}
              </button>
            </div>
          </div>
        </AccordionItem>
      </section>
    </div>
  );
}
