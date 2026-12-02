import type { ActivityEntry, AppData, FleetAlert } from '../shared/types';
import { describeDays, severityLabel } from '../shared/alerts';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function formatDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : 'N/A';
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value || 'N/A';
  return new Intl.DateTimeFormat('ro-RO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function money(value: number): string {
  return `${value.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} RON`;
}

function severityClass(severity: FleetAlert['severity']): string {
  if (severity === 'expired') return 'expired';
  if (severity === 'today') return 'today';
  return 'soon';
}

/** HTML local pentru tipărirea / salvarea PDF a alertelor active. */
export function buildAlertsHtml(alerts: FleetAlert[]): string {
  const expired = alerts.filter((alert) => alert.severity === 'expired').length;
  const today = alerts.filter((alert) => alert.severity === 'today').length;
  const soon = alerts.length - expired - today;
  const generatedAt = new Intl.DateTimeFormat('ro-RO', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date());

  const rows = alerts.length
    ? alerts
        .map(
          (alert) => `
            <tr>
              <td><strong>${escapeHtml(alert.entityLabel)}</strong><br><span class="muted">${alert.entityType === 'vehicle' ? 'Vehicul' : 'Șofer'}</span></td>
              <td>${escapeHtml(alert.documentLabel)}</td>
              <td>${formatDate(alert.expiryDate)}</td>
              <td class="num">${alert.daysRemaining > 0 ? `+${alert.daysRemaining}` : alert.daysRemaining}</td>
              <td>${escapeHtml(describeDays(alert.daysRemaining))}</td>
              <td><span class="badge ${severityClass(alert.severity)}">${escapeHtml(severityLabel(alert.severity))}</span></td>
            </tr>`,
        )
        .join('')
    : '<tr><td colspan="6" class="empty">Nicio alertă activă la data generării raportului.</td></tr>';

  return `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<title>Alerte Active — Flota si Soferi</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; background: #ffffff; }
  header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #f97316; padding-bottom: 12px; margin-bottom: 18px; }
  .brand { font-size: 12px; letter-spacing: .18em; text-transform: uppercase; font-weight: 800; color: #f97316; }
  h1 { margin: 4px 0 0; font-size: 22px; color: #0f172a; }
  .meta { text-align: right; font-size: 11px; color: #64748b; line-height: 1.5; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
  .kpi { border: 1px solid #e2e8f0; border-left: 4px solid #334155; border-radius: 8px; padding: 12px; }
  .kpi.red { border-left-color: #dc2626; }
  .kpi.orange { border-left-color: #ea580c; }
  .kpi.amber { border-left-color: #d97706; }
  .kpi span { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: .1em; color: #64748b; }
  .kpi strong { display: block; margin-top: 6px; font-size: 24px; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th { background: #0f172a; color: #ffffff; text-align: left; padding: 9px 10px; text-transform: uppercase; letter-spacing: .08em; font-size: 9px; }
  td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  tr:nth-child(even) td { background: #f8fafc; }
  tr { page-break-inside: avoid; }
  .num { text-align: right; font-variant-numeric: tabular-nums; font-weight: 700; }
  .muted { color: #64748b; font-size: 9px; text-transform: uppercase; letter-spacing: .06em; }
  .badge { display: inline-block; border-radius: 999px; padding: 3px 8px; font-size: 9px; font-weight: 700; border: 1px solid; }
  .badge.expired { color: #b91c1c; border-color: #fecaca; background: #fef2f2; }
  .badge.today { color: #c2410c; border-color: #fed7aa; background: #fff7ed; }
  .badge.soon { color: #b45309; border-color: #fde68a; background: #fffbeb; }
  .empty { text-align: center; padding: 24px; color: #64748b; }
  footer { margin-top: 16px; border-top: 1px solid #e2e8f0; padding-top: 8px; font-size: 9px; color: #94a3b8; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <header>
    <div>
      <div class="brand">Flota si Soferi</div>
      <h1>Alerte Prioritare — Raport PDF</h1>
    </div>
    <div class="meta">Generat local, fără internet<br>${escapeHtml(generatedAt)}</div>
  </header>

  <section class="kpis">
    <div class="kpi red"><span>Total alerte</span><strong>${alerts.length}</strong></div>
    <div class="kpi red"><span>Expirate</span><strong>${expired}</strong></div>
    <div class="kpi orange"><span>Expiră astăzi</span><strong>${today}</strong></div>
    <div class="kpi amber"><span>Sub 30 zile</span><strong>${soon}</strong></div>
  </section>

  <table>
    <thead>
      <tr>
        <th>Entitate</th>
        <th>Document</th>
        <th>Data expirării</th>
        <th class="num">Zile</th>
        <th>Descriere</th>
        <th>Stare</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <footer>
    <span>Document generat de Flota si Soferi — instalare locala pe HDD</span>
    <span>${escapeHtml(generatedAt)}</span>
  </footer>
</body>
</html>`;
}

/** HTML local pentru jurnalul de activitate / audit. */
export function buildActivityHtml(entries: ActivityEntry[]): string {
  const generatedAt = new Intl.DateTimeFormat('ro-RO', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date());
  const sorted = [...entries].sort((a, b) => b.at.localeCompare(a.at));
  const rows = sorted.length
    ? sorted
        .map(
          (entry) => `
            <tr>
              <td class="num">${escapeHtml(formatDateTime(entry.at))}</td>
              <td><span class="code">${escapeHtml(entry.action)}</span></td>
              <td><strong>${escapeHtml(entry.label)}</strong></td>
              <td>${escapeHtml(entry.details || '—')}</td>
            </tr>`,
        )
        .join('')
    : '<tr><td colspan="4" class="empty">Nicio acțiune înregistrată în jurnal.</td></tr>';

  return `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<title>Jurnal de Activitate — Flota si Soferi</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; background: #fff; }
  header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #f97316; padding-bottom: 12px; margin-bottom: 18px; }
  .brand { font-size: 12px; letter-spacing: .18em; text-transform: uppercase; font-weight: 800; color: #f97316; }
  h1 { margin: 4px 0 0; font-size: 22px; }
  .meta { text-align: right; font-size: 11px; color: #64748b; line-height: 1.5; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th { background: #0f172a; color: #fff; text-align: left; padding: 9px 10px; text-transform: uppercase; letter-spacing: .08em; font-size: 9px; }
  td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  tr:nth-child(even) td { background: #f8fafc; }
  tr { page-break-inside: avoid; }
  .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .code { font-family: Consolas, monospace; color: #b45309; font-size: 10px; }
  .empty { text-align: center; padding: 24px; color: #64748b; }
  footer { margin-top: 16px; border-top: 1px solid #e2e8f0; padding-top: 8px; font-size: 9px; color: #94a3b8; display: flex; justify-content: space-between; }
</style>
</head>
<body>
<header>
  <div><div class="brand">Flota si Soferi</div><h1>Jurnal de Activitate — Raport PDF</h1></div>
  <div class="meta">Generat local, fără internet<br>${escapeHtml(generatedAt)}</div>
</header>
<table>
  <thead><tr><th>Dată și oră</th><th>Cod acțiune</th><th>Descriere</th><th>Detalii</th></tr></thead>
  <tbody>${rows}</tbody>
</table>
<footer>
  <span>Jurnal local de audit — ${sorted.length} înregistrări</span>
  <span>${escapeHtml(generatedAt)}</span>
</footer>
</body>
</html>`;
}

/** HTML local pentru raportul lunar (expirări 30/60/90 zile + costuri mentenanță). */
export function buildMonthlyHtml(
  data: AppData,
  alerts: FleetAlert[],
  month: string,
): string {
  const now = new Date();
  const selected = /^\d{4}-\d{2}$/.test(month)
    ? month
    : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [year, monthNumber] = selected.split('-').map(Number);
  const monthLabel = new Intl.DateTimeFormat('ro-RO', { month: 'long', year: 'numeric' }).format(
    new Date(year, monthNumber - 1, 1),
  );
  const generatedAt = new Intl.DateTimeFormat('ro-RO', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(now);

  const maintenance = data.maintenance.filter((entry) => entry.date.startsWith(selected));
  const maintenanceCost = maintenance.reduce((total, entry) => total + entry.cost, 0);
  const bucket = (min: number, max: number) =>
    alerts.filter((alert) => alert.daysRemaining >= min && alert.daysRemaining <= max).length;
  const expired = alerts.filter((alert) => alert.daysRemaining < 0).length;
  const upcoming = alerts.filter((alert) => alert.daysRemaining >= 0 && alert.daysRemaining <= 90);
  const tasks = data.tasks
    .filter((task) => task.status !== 'Finalizată' && (!task.dueDate || task.dueDate.startsWith(selected)))
    .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));

  const expirationRows = upcoming.length
    ? upcoming
        .map(
          (alert) => `
            <tr>
              <td><strong>${escapeHtml(alert.entityLabel)}</strong></td>
              <td>${escapeHtml(alert.documentLabel)}</td>
              <td>${formatDate(alert.expiryDate)}</td>
              <td class="num">${alert.daysRemaining}</td>
            </tr>`,
        )
        .join('')
    : '<tr><td colspan="4" class="empty">Nicio expirare în următoarele 90 de zile.</td></tr>';

  const maintenanceRows = maintenance.length
    ? maintenance
        .map(
          (entry) => `
            <tr>
              <td>${formatDate(entry.date)}</td>
              <td>${escapeHtml(data.vehicles.find((v) => v.id === entry.vehicleId)?.plate ?? '—')}</td>
              <td>${escapeHtml(entry.type)}</td>
              <td>${escapeHtml(entry.service || '—')}</td>
              <td class="num">${money(entry.cost)}</td>
            </tr>`,
        )
        .join('')
    : '<tr><td colspan="5" class="empty">Nicio intervenție înregistrată în luna selectată.</td></tr>';

  const taskRows = tasks.length
    ? tasks
        .map(
          (task) => `
            <tr>
              <td><strong>${escapeHtml(task.title)}</strong></td>
              <td>${task.dueDate ? formatDate(task.dueDate) : 'fără termen'}</td>
              <td>${escapeHtml(task.status)}</td>
            </tr>`,
        )
        .join('')
    : '<tr><td colspan="3" class="empty">Nicio sarcină deschisă pentru luna selectată.</td></tr>';

  return `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<title>Raport Lunar — Flota si Soferi</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; background: #fff; }
  header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #f97316; padding-bottom: 12px; margin-bottom: 16px; }
  .brand { font-size: 12px; letter-spacing: .18em; text-transform: uppercase; font-weight: 800; color: #f97316; }
  h1 { margin: 4px 0 0; font-size: 22px; }
  .meta { text-align: right; font-size: 11px; color: #64748b; line-height: 1.5; }
  .kpis { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin-bottom: 16px; }
  .kpi { border: 1px solid #e2e8f0; border-left: 4px solid #334155; border-radius: 8px; padding: 10px; }
  .kpi.red { border-left-color: #dc2626; } .kpi.orange { border-left-color: #ea580c; }
  .kpi.amber { border-left-color: #d97706; } .kpi.green { border-left-color: #059669; }
  .kpi span { display: block; font-size: 9px; text-transform: uppercase; letter-spacing: .08em; color: #64748b; }
  .kpi strong { display: block; margin-top: 5px; font-size: 20px; }
  h2 { font-size: 13px; margin: 16px 0 8px; text-transform: uppercase; letter-spacing: .08em; color: #334155; }
  table { width: 100%; border-collapse: collapse; font-size: 10px; }
  th { background: #0f172a; color: #fff; text-align: left; padding: 8px 9px; text-transform: uppercase; letter-spacing: .06em; font-size: 9px; }
  td { padding: 7px 9px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  tr:nth-child(even) td { background: #f8fafc; }
  tr { page-break-inside: avoid; }
  .num { text-align: right; font-variant-numeric: tabular-nums; font-weight: 700; }
  .empty { text-align: center; padding: 16px; color: #64748b; }
  footer { margin-top: 16px; border-top: 1px solid #e2e8f0; padding-top: 8px; font-size: 9px; color: #94a3b8; display: flex; justify-content: space-between; }
</style>
</head>
<body>
<header>
  <div><div class="brand">Flota si Soferi</div><h1>Raport Lunar — ${escapeHtml(monthLabel)}</h1></div>
  <div class="meta">Generat local, fără internet<br>${escapeHtml(generatedAt)}</div>
</header>
<section class="kpis">
  <div class="kpi"><span>Vehicule</span><strong>${data.vehicles.length}</strong></div>
  <div class="kpi"><span>Șoferi</span><strong>${data.drivers.length}</strong></div>
  <div class="kpi green"><span>Cost mentenanță lună</span><strong>${money(maintenanceCost)}</strong></div>
  <div class="kpi red"><span>Expirate</span><strong>${expired}</strong></div>
  <div class="kpi orange"><span>Sub 30 zile</span><strong>${bucket(0, 30)}</strong></div>
  <div class="kpi amber"><span>30–90 zile</span><strong>${bucket(31, 90)}</strong></div>
</section>
<h2>Expirări în următoarele 90 de zile</h2>
<table><thead><tr><th>Entitate</th><th>Document</th><th>Data expirării</th><th class="num">Zile</th></tr></thead><tbody>${expirationRows}</tbody></table>
<h2>Intervenții de mentenanță în ${escapeHtml(monthLabel)}</h2>
<table><thead><tr><th>Data</th><th>Vehicul</th><th>Tip</th><th>Service</th><th class="num">Cost</th></tr></thead><tbody>${maintenanceRows}</tbody></table>
<h2>Sarcini de urmărire deschise</h2>
<table><thead><tr><th>Sarcină</th><th>Termen</th><th>Status</th></tr></thead><tbody>${taskRows}</tbody></table>
<footer>
  <span>Raport lunar generat de Flota si Soferi — instalare locala pe HDD</span>
  <span>${escapeHtml(generatedAt)}</span>
</footer>
</body>
</html>`;
}
