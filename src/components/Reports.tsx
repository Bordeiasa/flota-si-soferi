import { useMemo, useState } from 'react';
import { CalendarRange, FileDown, Loader2, ShieldAlert, Users, Wrench } from 'lucide-react';
import type { Driver, FollowUpTask, MaintenanceEntry, Vehicle } from '../../shared/types';
import { buildAlerts } from '../utils/alerts';
import { todayRo } from '../utils/dates';
import { formatRon } from '../utils/maintenance';

interface ReportsProps {
  vehicles: Vehicle[];
  drivers: Driver[];
  maintenance: MaintenanceEntry[];
  tasks: FollowUpTask[];
  pdfBusy: boolean;
  onPrint: (month: string) => void;
}

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(value: string): string {
  const [year, month] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('ro-RO', { month: 'long', year: 'numeric' }).format(
    new Date(year, month - 1, 1),
  );
}

export default function Reports({ vehicles, drivers, maintenance, tasks, pdfBusy, onPrint }: ReportsProps) {
  const [month, setMonth] = useState(currentMonth);
  const alerts = useMemo(() => buildAlerts(vehicles, drivers), [vehicles, drivers]);
  const monthly = useMemo(
    () => maintenance.filter((entry) => entry.date.startsWith(month)),
    [maintenance, month],
  );
  const totalCost = monthly.reduce((sum, entry) => sum + entry.cost, 0);
  const bucket = (min: number, max: number) =>
    alerts.filter((alert) => alert.daysRemaining >= min && alert.daysRemaining <= max).length;
  const expired = alerts.filter((alert) => alert.daysRemaining < 0).length;
  const openTasks = tasks.filter((task) => task.status !== 'Finalizată').length;

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Raport lunar</h2>
          <p className="mt-1 text-sm text-slate-400">
            Situația flotei, expirările documentelor pe 30/60/90 de zile și costurile de mentenanță pentru luna aleasă.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-400" htmlFor="raport-luna">
            <CalendarRange size={15} className="text-brand" />
            Luna
            <input
              id="raport-luna"
              type="month"
              value={month}
              onChange={(event) => setMonth(event.target.value || currentMonth())}
              className="field-input w-auto tabular-nums"
            />
          </label>
          <button
            type="button"
            onClick={() => onPrint(month)}
            disabled={pdfBusy}
            className="btn-primary disabled:opacity-50"
          >
            {pdfBusy ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}
            Printează / Salvează PDF
          </button>
        </div>
      </div>

      <section className="panel p-5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
          Generat local · {todayRo()}
        </p>
        <h3 className="mt-1 text-base font-bold capitalize text-white">Raport pentru {monthLabel(month)}</h3>
        <p className="mt-2 max-w-3xl text-xs leading-relaxed text-slate-400">
          PDF-ul include toate vehiculele și șoferii, expirările în 30/60/90 de zile (plus cele deja
          expirate), intervențiile și costurile din luna selectată, precum și sarcinile deschise.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Vehicule', value: vehicles.length, icon: <ShieldAlert size={20} />, tone: 'text-brand' },
          { label: 'Șoferi', value: drivers.length, icon: <Users size={20} />, tone: 'text-sky-400' },
          { label: 'Cost mentenanță', value: formatRon(totalCost), icon: <Wrench size={20} />, tone: 'text-emerald-400' },
          { label: 'Sarcini deschise', value: openTasks, icon: <CalendarRange size={20} />, tone: 'text-amber-300' },
        ].map((card) => (
          <div key={card.label} className="panel p-5">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{card.label}</p>
              <span className={card.tone}>{card.icon}</span>
            </div>
            <p className={`mt-3 text-3xl font-black tabular-nums ${card.tone}`}>{card.value}</p>
          </div>
        ))}
      </div>

      <section className="panel overflow-hidden">
        <div className="border-b border-navy-800 px-5 py-4">
          <h3 className="text-sm font-bold text-white">Expirări documente</h3>
          <p className="mt-0.5 text-xs text-slate-500">Calcul la data de azi, pe toate documentele active.</p>
        </div>
        <div className="grid grid-cols-2 gap-px bg-navy-800 sm:grid-cols-4">
          {[
            { label: 'Expirate', value: expired, tone: 'text-red-400' },
            { label: 'Sub 30 zile', value: bucket(0, 30), tone: 'text-orange-400' },
            { label: '31–60 zile', value: bucket(31, 60), tone: 'text-amber-300' },
            { label: '61–90 zile', value: bucket(61, 90), tone: 'text-emerald-400' },
          ].map((item) => (
            <div key={item.label} className="bg-navy-900 px-5 py-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{item.label}</p>
              <p className={`mt-2 text-2xl font-black tabular-nums ${item.tone}`}>{item.value}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="panel overflow-hidden">
        <div className="border-b border-navy-800 px-5 py-4">
          <h3 className="text-sm font-bold text-white">Intervenții în {monthLabel(month)}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{monthly.length} înregistrări incluse în raportul PDF.</p>
        </div>
        {monthly.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">
            Nicio intervenție de mentenanță înregistrată în această lună.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead>
                <tr className="border-b border-navy-800 bg-navy-900/60 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                  <th className="px-5 py-3">Data</th>
                  <th className="px-5 py-3">Vehicul</th>
                  <th className="px-5 py-3">Tip intervenție</th>
                  <th className="px-5 py-3">Service</th>
                  <th className="px-5 py-3 text-right">Cost</th>
                </tr>
              </thead>
              <tbody>
                {monthly.map((entry) => (
                  <tr key={entry.id} className="border-b border-navy-800/60">
                    <td className="px-5 py-3 tabular-nums text-slate-400">{entry.date}</td>
                    <td className="px-5 py-3 font-mono text-slate-200">
                      {vehicles.find((vehicle) => vehicle.id === entry.vehicleId)?.plate ?? '—'}
                    </td>
                    <td className="px-5 py-3 text-slate-300">{entry.type}</td>
                    <td className="px-5 py-3 text-slate-400">{entry.service || '—'}</td>
                    <td className="px-5 py-3 text-right font-bold tabular-nums text-brand">{formatRon(entry.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
