import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Trash2, Truck, Wrench } from 'lucide-react';
import type {
  MaintenanceEntry,
  MaintenanceInput,
  Vehicle,
} from '../../shared/types';
import { formatRon, maintenanceTotal, maintenanceForVehicle } from '../utils/maintenance';
import MaintenanceFormModal from './MaintenanceFormModal';
import MaintenanceTable from './MaintenanceTable';

interface MaintenanceProps {
  maintenance: MaintenanceEntry[];
  vehicles: Vehicle[];
  /** Termen trimis de căutarea rapidă (Ctrl+K); sincronizează câmpul local. */
  searchTerm?: string;
  onCreate: (input: MaintenanceInput) => Promise<void>;
  onUpdate: (entry: MaintenanceEntry) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function Maintenance({
  maintenance,
  vehicles,
  searchTerm = '',
  onCreate,
  onUpdate,
  onDelete,
}: MaintenanceProps) {
  const [query, setQuery] = useState(searchTerm);
  const [vehicleFilter, setVehicleFilter] = useState('all');
  const [formEntry, setFormEntry] = useState<MaintenanceEntry | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MaintenanceEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setQuery(searchTerm);
  }, [searchTerm]);

  const vehicleById = useMemo(
    () => new Map(vehicles.map((vehicle) => [vehicle.id, vehicle])),
    [vehicles],
  );

  const perVehicle = useMemo(
    () =>
      vehicles.map((vehicle) => {
        const entries = maintenanceForVehicle(maintenance, vehicle.id);
        return { vehicle, count: entries.length, total: maintenanceTotal(entries) };
      }),
    [vehicles, maintenance],
  );

  const filtered = useMemo(() => {
    const search = query.trim().toLocaleUpperCase('ro-RO');
    return maintenance
      .filter((entry) => vehicleFilter === 'all' || entry.vehicleId === vehicleFilter)
      .filter((entry) => {
        if (!search) return true;
        const plate = vehicleById.get(entry.vehicleId)?.plate ?? '';
        return [plate, entry.type, entry.service, entry.notes]
          .join(' ')
          .toLocaleUpperCase('ro-RO')
          .includes(search);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [maintenance, vehicleFilter, query, vehicleById]);

  const grandTotal = maintenanceTotal(maintenance);

  async function handleSave(input: MaintenanceInput, entryId: string | null) {
    if (entryId) {
      const current = maintenance.find((entry) => entry.id === entryId);
      if (!current) throw new Error('Intervenția nu mai există în baza de date.');
      await onUpdate({ ...current, ...input });
    } else {
      await onCreate(input);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await onDelete(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Jurnal Mentenanță</h2>
          <p className="mt-1 text-sm text-slate-400">
            Toate intervențiile din flotă, cu costul total calculat automat pentru fiecare vehicul.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => { setFormEntry(null); setFormOpen(true); }}
          disabled={vehicles.length === 0}
        >
          <Plus size={17} />
          Adaugă intervenție
        </button>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="panel p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Cost total mentenanță</p>
          <p className="mt-3 text-3xl font-black tabular-nums text-brand">{formatRon(grandTotal)}</p>
          <p className="mt-3 border-t border-navy-800 pt-3 text-xs text-slate-500">
            {maintenance.length} {maintenance.length === 1 ? 'intervenție înregistrată' : 'intervenții înregistrate'}
          </p>
        </div>
        {perVehicle.slice(0, 3).map(({ vehicle, count, total }) => (
          <div key={vehicle.id} className="panel p-5">
            <p className="truncate font-mono text-xs font-bold text-slate-200">{vehicle.plate}</p>
            <p className="mt-3 text-2xl font-black tabular-nums text-emerald-300">{formatRon(total)}</p>
            <p className="mt-3 border-t border-navy-800 pt-3 text-xs text-slate-500">{count} intervenții</p>
          </div>
        ))}
      </section>

      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-navy-800 px-5 py-4">
          <div className="relative min-w-[240px] flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Caută după vehicul, tip, service sau observații…"
              className="field-input pl-9"
            />
          </div>
          <select
            value={vehicleFilter}
            onChange={(event) => setVehicleFilter(event.target.value)}
            className="field-input w-auto min-w-[200px]"
            aria-label="Filtrează după vehicul"
          >
            <option value="all">Toate vehiculele</option>
            {vehicles.map((vehicle) => (
              <option key={vehicle.id} value={vehicle.id}>{vehicle.plate}</option>
            ))}
          </select>
          <span className="text-xs text-slate-500">
            {filtered.length} / {maintenance.length} intervenții
          </span>
        </div>

        <div className="p-5">
          <MaintenanceTable
            entries={filtered}
            vehicles={vehicles}
            onEdit={(entry) => { setFormEntry(entry); setFormOpen(true); }}
            onDelete={setDeleteTarget}
          />
        </div>
      </section>

      {perVehicle.length > 0 && (
        <section className="panel overflow-hidden">
          <div className="flex items-center gap-3 border-b border-navy-800 px-5 py-4">
            <Truck size={17} className="text-brand" />
            <h3 className="text-sm font-bold text-white">Total cost per vehicul</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-navy-800 bg-navy-900/60 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                  <th className="px-5 py-3">Vehicul</th>
                  <th className="px-5 py-3">Marcă / Model</th>
                  <th className="px-5 py-3 text-right">Intervenții</th>
                  <th className="px-5 py-3 text-right">Cost total</th>
                </tr>
              </thead>
              <tbody>
                {perVehicle.map(({ vehicle, count, total }) => (
                  <tr key={vehicle.id} className="border-b border-navy-800/60">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-100">{vehicle.plate}</td>
                    <td className="px-5 py-3 text-slate-300">{vehicle.model || vehicle.type}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-slate-300">{count}</td>
                    <td className="px-5 py-3 text-right font-bold tabular-nums text-brand">{formatRon(total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {formOpen && (
        <MaintenanceFormModal
          vehicles={vehicles}
          entry={formEntry}
          onSave={handleSave}
          onClose={() => setFormOpen(false)}
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-navy-950/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-navy-700 bg-navy-900 p-6 shadow-2xl">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/10 text-red-400 ring-1 ring-red-500/20">
              <Trash2 size={21} />
            </div>
            <h3 className="text-base font-bold text-white">Confirmă ștergerea intervenției</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Intervenția <span className="font-bold text-slate-100">{deleteTarget.type}</span> va fi
              ștearsă definitiv din jurnalul de mentenanță.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" className="btn-secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                Anulează
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                disabled={deleting}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-500 disabled:opacity-50"
              >
                <Wrench size={15} />
                Șterge definitiv
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
