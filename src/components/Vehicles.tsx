import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import {
  DOCUMENTS,
  VEHICLE_STATUSES,
  VEHICLE_TYPES,
  type MaintenanceEntry,
  type MaintenanceInput,
  type RenewTarget,
  type Vehicle,
  type VehicleDocuments,
  type VehicleInput,
  type VehicleStatus,
  type VehicleType,
} from '../../shared/types';
import { buildAlerts } from '../utils/alerts';
import { daysUntil, formatDateRo } from '../utils/dates';
import { formatRon, maintenanceForVehicle, maintenanceTotal } from '../utils/maintenance';
import MaintenanceFormModal from './MaintenanceFormModal';
import MaintenanceTable from './MaintenanceTable';

interface VehiclesProps {
  vehicles: Vehicle[];
  maintenance: MaintenanceEntry[];
  /** Termen trimis de căutarea rapidă (Ctrl+K); sincronizează câmpul local. */
  searchTerm?: string;
  onCreate: (input: VehicleInput) => Promise<void>;
  onUpdate: (vehicle: Vehicle) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onRenew: (target: RenewTarget) => void;
  onCreateMaintenance: (input: MaintenanceInput) => Promise<void>;
  onUpdateMaintenance: (entry: MaintenanceEntry) => Promise<void>;
  onDeleteMaintenance: (id: string) => Promise<void>;
}

function emptyForm(): VehicleInput {
  return {
    plate: '',
    type: 'Cap Tractor',
    model: '',
    mileage: 0,
    status: 'Activ',
    documents: Object.fromEntries(DOCUMENTS.map((doc) => [doc.key, null])) as unknown as VehicleDocuments,
  };
}

function formFromVehicle(vehicle: Vehicle): VehicleInput {
  return {
    plate: vehicle.plate,
    type: vehicle.type,
    model: vehicle.model,
    mileage: vehicle.mileage,
    status: vehicle.status,
    documents: { ...vehicle.documents },
  };
}

function documentChipClass(days: number): string {
  if (days < 0) return 'border-red-500/40 bg-red-500/10 text-red-400';
  if (days < 30) return 'border-amber-500/40 bg-amber-500/10 text-amber-300';
  return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
}

function DocumentChips({ vehicle }: { vehicle: Vehicle }) {
  return (
    <div className="flex max-w-md flex-wrap gap-1.5">
      {DOCUMENTS.map((document) => {
        const value = vehicle.documents?.[document.key];
        if (!value) {
          return (
            <span
              key={document.key}
              title={`${document.label}: N/A`}
              className="rounded border border-navy-700 bg-navy-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-500"
            >
              {document.shortLabel}: N/A
            </span>
          );
        }
        return (
          <span
            key={document.key}
            title={`${document.label}: ${formatDateRo(value)}`}
            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${documentChipClass(daysUntil(value))}`}
          >
            {document.shortLabel}
          </span>
        );
      })}
    </div>
  );
}

function toggleClass(active: boolean): string {
  return active
    ? 'border-brand/50 bg-brand/15 text-brand'
    : 'border-navy-700 bg-navy-950/60 text-slate-400 hover:border-navy-600 hover:text-slate-200';
}

const STATUS_STYLES: Record<VehicleStatus, string> = {
  Activ: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  'În service': 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  Retras: 'border-slate-600/40 bg-slate-600/10 text-slate-400',
};

export default function Vehicles({
  vehicles,
  maintenance,
  searchTerm = '',
  onCreate,
  onUpdate,
  onDelete,
  onRenew,
  onCreateMaintenance,
  onUpdateMaintenance,
  onDeleteMaintenance,
}: VehiclesProps) {
  const [query, setQuery] = useState(searchTerm);
  const [typeFilter, setTypeFilter] = useState<'all' | VehicleType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | VehicleStatus>('all');
  const [adrOnly, setAdrOnly] = useState(false);
  const [alertsOnly, setAlertsOnly] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'detalii' | 'mentenanta'>('detalii');
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [form, setForm] = useState<VehicleInput>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Vehicle | null>(null);
  const [maintenanceFormOpen, setMaintenanceFormOpen] = useState(false);
  const [maintenanceFormEntry, setMaintenanceFormEntry] = useState<MaintenanceEntry | null>(null);
  const [deleteMaintenanceTarget, setDeleteMaintenanceTarget] = useState<MaintenanceEntry | null>(null);
  const [maintenanceSaving, setMaintenanceSaving] = useState(false);

  useEffect(() => {
    setQuery(searchTerm);
  }, [searchTerm]);

  const alertVehicleIds = useMemo(
    () => new Set(buildAlerts(vehicles).filter((alert) => alert.entityType === 'vehicle').map((alert) => alert.entityId)),
    [vehicles],
  );

  const filtered = useMemo(() => {
    const search = query.trim().toLocaleUpperCase('ro-RO');
    return vehicles.filter((vehicle) => {
      const matchesSearch =
        !search ||
        vehicle.plate.toLocaleUpperCase('ro-RO').includes(search) ||
        vehicle.model.toLocaleUpperCase('ro-RO').includes(search);
      const matchesType = typeFilter === 'all' || vehicle.type === typeFilter;
      const matchesStatus = statusFilter === 'all' || vehicle.status === statusFilter;
      const adrDate = vehicle.documents?.agreareAdr;
      const matchesAdr = !adrOnly || Boolean(adrDate && daysUntil(adrDate) >= 0);
      const matchesAlerts = !alertsOnly || alertVehicleIds.has(vehicle.id);
      return matchesSearch && matchesType && matchesStatus && matchesAdr && matchesAlerts;
    });
  }, [vehicles, query, typeFilter, statusFilter, adrOnly, alertsOnly, alertVehicleIds]);

  const vehicleEntries = useMemo(
    () => (editing ? maintenanceForVehicle(maintenance, editing.id) : []),
    [maintenance, editing],
  );

  function openCreate() {
    setEditing(null);
    setActiveTab('detalii');
    setForm(emptyForm());
    setErrors({});
    setFormOpen(true);
  }

  function openEdit(vehicle: Vehicle) {
    setEditing(vehicle);
    setActiveTab('detalii');
    setForm(formFromVehicle(vehicle));
    setErrors({});
    setFormOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!form.plate.trim()) nextErrors.plate = 'Numărul de înmatriculare este obligatoriu.';
    if (!VEHICLE_TYPES.includes(form.type)) nextErrors.type = 'Selectați un tip valid.';
    if (!form.status || !VEHICLE_STATUSES.includes(form.status)) nextErrors.status = 'Selectați un status valid.';
    const mileage = Number(form.mileage);
    if (!Number.isFinite(mileage) || mileage < 0) nextErrors.mileage = 'Kilometrajul trebuie să fie pozitiv.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const documents = {} as VehicleDocuments;
    for (const document of DOCUMENTS) {
      documents[document.key] = form.documents[document.key]?.trim() || null;
    }
    const payload: VehicleInput = {
      plate: form.plate.trim().toUpperCase(),
      type: form.type,
      model: form.model.trim(),
      mileage: Math.round(mileage),
      status: form.status ?? 'Activ',
      documents,
    };

    try {
      setSaving(true);
      if (editing) {
        await onUpdate({ ...editing, ...payload });
      } else {
        await onCreate(payload);
      }
      setFormOpen(false);
    } catch (error) {
      setErrors({ general: error instanceof Error ? error.message : String(error) });
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      setSaving(true);
      await onDelete(deleteTarget.id);
      setDeleteTarget(null);
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleMaintenanceSave(input: MaintenanceInput, entryId: string | null) {
    if (entryId) {
      const current = maintenance.find((entry) => entry.id === entryId);
      if (!current) throw new Error('Intervenția nu mai există în baza de date.');
      await onUpdateMaintenance({ ...current, ...input });
    } else {
      await onCreateMaintenance(input);
    }
  }

  async function confirmDeleteMaintenance() {
    if (!deleteMaintenanceTarget) return;
    try {
      setMaintenanceSaving(true);
      await onDeleteMaintenance(deleteMaintenanceTarget.id);
      setDeleteMaintenanceTarget(null);
    } finally {
      setMaintenanceSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Flota de vehicule</h2>
          <p className="mt-1 text-sm text-slate-400">
            Gestionează cap tractoare, semiremorci și dube, împreună cu documentele și mentenanța fiecăruia.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus size={17} />
          Adaugă vehicul
        </button>
      </div>

      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-navy-800 px-5 py-4">
          <div className="relative min-w-[240px] flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Caută după număr de înmatriculare sau model…"
              className="field-input pl-9"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value as 'all' | VehicleType)}
            className="field-input w-auto min-w[160px]"
            aria-label="Filtrează după tip"
          >
            <option value="all">Toate tipurile</option>
            {VEHICLE_TYPES.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as 'all' | VehicleStatus)}
            className="field-input w-auto min-w-[160px]"
            aria-label="Filtrează după status"
          >
            <option value="all">Toate statusurile</option>
            {VEHICLE_STATUSES.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
          <button
            type="button"
            aria-pressed={adrOnly}
            onClick={() => setAdrOnly((current) => !current)}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${toggleClass(adrOnly)}`}
          >
            ADR Activ
          </button>
          <button
            type="button"
            aria-pressed={alertsOnly}
            onClick={() => setAlertsOnly((current) => !current)}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${toggleClass(alertsOnly)}`}
          >
            Doar cu Alerte
          </button>
          <span className="text-xs text-slate-500">
            {filtered.length} / {vehicles.length} vehicule
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-navy-800 text-slate-500">
              <Truck size={27} />
            </div>
            <p className="text-sm font-semibold text-slate-200">
              {vehicles.length === 0 ? 'Niciun vehicul înregistrat' : 'Niciun rezultat pentru filtrul selectat'}
            </p>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              {vehicles.length === 0
                ? 'Apasă „Adaugă vehicul” pentru a introduce primul vehicul din flotă.'
                : 'Modifică termenul de căutare sau filtrele selectate.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1450px] text-left text-sm">
              <thead>
                <tr className="border-b border-navy-800 bg-navy-900/60 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                  <th className="px-5 py-3">Nr. înmatriculare</th>
                  <th className="px-5 py-3">Tip</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Marcă / Model</th>
                  <th className="px-5 py-3 text-right">Kilometraj</th>
                  <th className="px-5 py-3 text-right">Cost Mentenanță</th>
                  <th className="px-5 py-3">Documente</th>
                  <th className="px-5 py-3 text-right">Acțiuni</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((vehicle) => (
                  <tr key={vehicle.id} className="border-b border-navy-800/60 transition hover:bg-navy-800/30">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-brand/10 text-brand">
                          <Truck size={16} />
                        </div>
                        <span className="font-bold tracking-wide text-slate-100">{vehicle.plate}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-slate-300">{vehicle.type}</td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLES[vehicle.status]}`}>
                        {vehicle.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-300">{vehicle.model || '—'}</td>
                    <td className="px-5 py-4 text-right tabular-nums text-slate-300">
                      {vehicle.mileage.toLocaleString('ro-RO')} km
                    </td>
                    <td className="px-5 py-4 text-right font-bold tabular-nums text-brand">
                      {formatRon(maintenanceTotal(maintenanceForVehicle(maintenance, vehicle.id)))}
                    </td>
                    <td className="px-5 py-4"><DocumentChips vehicle={vehicle} /></td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onRenew({
                            entityType: 'vehicle',
                            entityId: vehicle.id,
                            entityLabel: vehicle.plate,
                            documentKey: null,
                            documentLabel: '',
                            currentExpiry: null,
                            options: DOCUMENTS.map((document) => ({
                              key: document.key,
                              label: document.label,
                              expiry: vehicle.documents?.[document.key] ?? null,
                            })),
                          })}
                          aria-label={`Reînnoiește Act pentru ${vehicle.plate}`}
                          title="Reînnoiește Act"
                          className="inline-flex items-center gap-1.5 rounded-md border border-brand/40 bg-brand/10 px-2 py-2 text-[11px] font-semibold text-brand transition hover:bg-brand/20"
                        >
                          <RefreshCw size={14} />
                          Reînnoiește Act
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(vehicle)}
                          aria-label={`Editează ${vehicle.plate}`}
                          className="rounded-md border border-navy-700 p-2 text-slate-400 transition hover:border-brand/40 hover:text-brand"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(vehicle)}
                          aria-label={`Șterge ${vehicle.plate}`}
                          className="rounded-md border border-navy-700 p-2 text-slate-400 transition hover:border-red-500/40 hover:text-red-400"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4 border-t border-navy-800 px-5 py-3 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-red-500" /> expirat</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-amber-400" /> &lt; 30 zile</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-emerald-500" /> valabil</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-slate-600" /> N/A (fără dată)</span>
        </div>
      </section>

      {formOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-navy-700 bg-navy-900 shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-navy-800 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/10 text-brand">
                  <Truck size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {editing ? `Vehicul ${editing.plate}` : 'Adaugă vehicul'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Datele se salvează local, pe HDD-ul acestui computer.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Închide"
                className="rounded-md p-1.5 text-slate-500 transition hover:bg-navy-800 hover:text-white"
              >
                <X size={19} />
              </button>
            </div>

            {editing && (
              <div className="flex shrink-0 gap-1 border-b border-navy-800 px-6">
                <button
                  type="button"
                  onClick={() => setActiveTab('detalii')}
                  className={`border-b-2 px-4 py-3 text-xs font-semibold transition ${
                    activeTab === 'detalii'
                      ? 'border-brand text-brand'
                      : 'border-transparent text-slate-500 hover:text-slate-300'
                  }`}
                >
                  Date vehicul
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('mentenanta')}
                  aria-label="Deschide jurnalul de mentenanță al vehiculului"
                  className={`flex items-center gap-1.5 border-b-2 px-4 py-3 text-xs font-semibold transition ${
                    activeTab === 'mentenanta'
                      ? 'border-brand text-brand'
                      : 'border-transparent text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <Wrench size={14} />
                  Jurnal Mentenanță
                </button>
              </div>
            )}

            {activeTab === 'detalii' || !editing ? (
              <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
                <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
                  <section>
                    <h4 className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-brand">
                      <span className="h-px w-6 bg-brand/50" /> Date vehicul
                    </h4>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="field-label" htmlFor="plate">Nr. înmatriculare *</label>
                        <input
                          id="plate"
                          value={form.plate}
                          onChange={(event) => setForm({ ...form, plate: event.target.value })}
                          placeholder="SV-01-CNL"
                          className="field-input uppercase"
                        />
                        {errors.plate && <p className="mt-1 text-[11px] text-red-400">{errors.plate}</p>}
                      </div>
                      <div>
                        <label className="field-label" htmlFor="type">Tip *</label>
                        <select
                          id="type"
                          value={form.type}
                          onChange={(event) => setForm({ ...form, type: event.target.value as VehicleType })}
                          className="field-input"
                        >
                          {VEHICLE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                        </select>
                        {errors.type && <p className="mt-1 text-[11px] text-red-400">{errors.type}</p>}
                      </div>
                      <div>
                        <label className="field-label" htmlFor="status">Status</label>
                        <select
                          id="status"
                          value={form.status}
                          onChange={(event) => setForm({ ...form, status: event.target.value as VehicleStatus })}
                          className="field-input"
                        >
                          {VEHICLE_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                        </select>
                        {errors.status && <p className="mt-1 text-[11px] text-red-400">{errors.status}</p>}
                      </div>
                      <div>
                        <label className="field-label" htmlFor="model">Marcă / Model</label>
                        <input
                          id="model"
                          value={form.model}
                          onChange={(event) => setForm({ ...form, model: event.target.value })}
                          placeholder="Mercedes-Benz Actros 1845"
                          className="field-input"
                        />
                      </div>
                      <div>
                        <label className="field-label" htmlFor="mileage">Kilometraj curent</label>
                        <input
                          id="mileage"
                          type="number"
                          min="0"
                          step="1"
                          value={form.mileage}
                          onChange={(event) => setForm({ ...form, mileage: Number(event.target.value) })}
                          className="field-input tabular-nums"
                        />
                        {errors.mileage && <p className="mt-1 text-[11px] text-red-400">{errors.mileage}</p>}
                      </div>
                    </div>
                  </section>

                  <section>
                    <h4 className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-brand">
                      <span className="h-px w-6 bg-brand/50" /> Documente și termene de expirare
                    </h4>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      {DOCUMENTS.map((document) => (
                        <div key={document.key}>
                          <label className="field-label" htmlFor={`doc-${document.key}`}>
                            {document.label}
                            {document.optional && <span className="ml-1 text-slate-600">(opțional)</span>}
                          </label>
                          <input
                            id={`doc-${document.key}`}
                            type="date"
                            value={form.documents[document.key] ?? ''}
                            onChange={(event) =>
                              setForm({
                                ...form,
                                documents: {
                                  ...form.documents,
                                  [document.key]: event.target.value || null,
                                },
                              })
                            }
                            className="field-input tabular-nums"
                          />
                          {!form.documents[document.key] && (
                            <p className="mt-1 text-[10px] text-slate-600">Se afișează N/A</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>

                  {errors.general && (
                    <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-xs text-red-300">
                      <AlertCircle size={15} className="mt-0.5 shrink-0" />
                      {errors.general}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center justify-end gap-3 border-t border-navy-800 bg-navy-900 px-6 py-4">
                  <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary" disabled={saving}>
                    Anulează
                  </button>
                  <button type="submit" className="btn-primary" disabled={saving}>
                    {editing ? 'Salvează modificările' : 'Salvează vehiculul'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-navy-700 bg-navy-950/60 p-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
                        Cost total mentenanță — {editing?.plate}
                      </p>
                      <p className="mt-2 text-3xl font-black tabular-nums text-brand">
                        {formatRon(maintenanceTotal(vehicleEntries))}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-400">
                        {vehicleEntries.length} {vehicleEntries.length === 1 ? 'intervenție' : 'intervenții'}
                      </p>
                      <button
                        type="button"
                        className="btn-primary mt-2"
                        onClick={() => { setMaintenanceFormEntry(null); setMaintenanceFormOpen(true); }}
                      >
                        <Plus size={15} />
                        Adaugă intervenție
                      </button>
                    </div>
                  </div>

                  <MaintenanceTable
                    entries={vehicleEntries}
                    vehicles={vehicles}
                    showVehicle={false}
                    onEdit={(entry) => { setMaintenanceFormEntry(entry); setMaintenanceFormOpen(true); }}
                    onDelete={setDeleteMaintenanceTarget}
                  />
                </div>

                <div className="flex shrink-0 justify-end border-t border-navy-800 bg-navy-900 px-6 py-4">
                  <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
                    Închide
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {maintenanceFormOpen && editing && (
        <MaintenanceFormModal
          vehicles={vehicles}
          entry={maintenanceFormEntry}
          defaultVehicleId={editing.id}
          lockedVehicleId={editing.id}
          onSave={handleMaintenanceSave}
          onClose={() => setMaintenanceFormOpen(false)}
        />
      )}

      {deleteMaintenanceTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-navy-950/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-navy-700 bg-navy-900 p-6 shadow-2xl">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/10 text-red-400 ring-1 ring-red-500/20">
              <Trash2 size={21} />
            </div>
            <h3 className="text-base font-bold text-white">Confirmă ștergerea intervenției</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Intervenția <span className="font-bold text-slate-100">{deleteMaintenanceTarget.type}</span> va fi
              ștearsă definitiv din jurnalul de mentenanță.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setDeleteMaintenanceTarget(null)}
                disabled={maintenanceSaving}
              >
                Anulează
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteMaintenance()}
                disabled={maintenanceSaving}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-500 disabled:opacity-50"
              >
                {maintenanceSaving ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                Șterge definitiv
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-navy-700 bg-navy-900 p-6 shadow-2xl">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/10 text-red-400 ring-1 ring-red-500/20">
              <Trash2 size={21} />
            </div>
            <h3 className="text-base font-bold text-white">Confirmă ștergerea</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Vehiculul <span className="font-bold text-slate-100">{deleteTarget.plate}</span>, documentele și
              jurnalul său de mentenanță vor fi șterse definitiv din baza de date locală.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" className="btn-secondary" onClick={() => setDeleteTarget(null)} disabled={saving}>
                Anulează
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-500 disabled:opacity-50"
              >
                <Trash2 size={16} />
                Șterge definitiv
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
