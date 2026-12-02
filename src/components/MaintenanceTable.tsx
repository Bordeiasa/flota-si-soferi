import { CalendarDays, Pencil, Trash2, Wrench } from 'lucide-react';
import type { MaintenanceEntry, Vehicle } from '../../shared/types';
import { formatDateRo } from '../utils/dates';
import { formatRon } from '../utils/maintenance';

interface MaintenanceTableProps {
  entries: MaintenanceEntry[];
  vehicles: Vehicle[];
  showVehicle?: boolean;
  onEdit?: (entry: MaintenanceEntry) => void;
  onDelete?: (entry: MaintenanceEntry) => void;
}

export default function MaintenanceTable({
  entries,
  vehicles,
  showVehicle = true,
  onEdit,
  onDelete,
}: MaintenanceTableProps) {
  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-navy-700 px-6 py-12 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-navy-800 text-slate-500">
          <Wrench size={22} />
        </div>
        <p className="text-sm font-semibold text-slate-300">Nicio intervenție înregistrată</p>
        <p className="mt-1 max-w-sm text-xs text-slate-500">
          Adaugă prima intervenție pentru a calcula automat costul total de mentenanță.
        </p>
      </div>
    );
  }

  const vehicleById = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle.plate]));

  return (
    <div className="overflow-x-auto rounded-xl border border-navy-800">
      <table className="w-full min-w-[900px] text-left text-sm">
        <thead>
          <tr className="border-b border-navy-800 bg-navy-900/60 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
            {showVehicle && <th className="px-4 py-3">Vehicul</th>}
            <th className="px-4 py-3">Data</th>
            <th className="px-4 py-3">Tip Intervenție</th>
            <th className="px-4 py-3 text-right">Kilometraj</th>
            <th className="px-4 py-3">Service / Atelier</th>
            <th className="px-4 py-3 text-right">Cost</th>
            <th className="px-4 py-3">Observații</th>
            {(onEdit || onDelete) && <th className="px-4 py-3 text-right">Acțiuni</th>}
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id} className="border-b border-navy-800/60 transition hover:bg-navy-800/30">
              {showVehicle && (
                <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-200">
                  {vehicleById.get(entry.vehicleId) ?? 'Vehicul șters'}
                </td>
              )}
              <td className="px-4 py-3 text-slate-300">
                <span className="flex items-center gap-1.5 tabular-nums">
                  <CalendarDays size={13} className="text-slate-500" />
                  {formatDateRo(entry.date)}
                </span>
              </td>
              <td className="px-4 py-3">
                <span className="rounded-md border border-brand/30 bg-brand/10 px-2 py-1 text-[11px] font-semibold text-brand">
                  {entry.type}
                </span>
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-slate-300">
                {entry.mileage.toLocaleString('ro-RO')} km
              </td>
              <td className="px-4 py-3 text-slate-300">{entry.service || '—'}</td>
              <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-300">
                {formatRon(entry.cost)}
              </td>
              <td className="max-w-[260px] px-4 py-3 text-xs text-slate-400">
                {entry.notes || '—'}
              </td>
              {(onEdit || onDelete) && (
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    {onEdit && (
                      <button
                        type="button"
                        onClick={() => onEdit(entry)}
                        aria-label={`Editează intervenția din ${formatDateRo(entry.date)}`}
                        className="rounded-md border border-navy-700 p-2 text-slate-400 transition hover:border-brand/40 hover:text-brand"
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                    {onDelete && (
                      <button
                        type="button"
                        onClick={() => onDelete(entry)}
                        aria-label={`Șterge intervenția din ${formatDateRo(entry.date)}`}
                        className="rounded-md border border-navy-700 p-2 text-slate-400 transition hover:border-red-500/40 hover:text-red-400"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
