import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Pencil, Phone, Plus, RefreshCw, Search, Trash2, Truck, UserRound, Users, X } from 'lucide-react';
import {
  DRIVER_DOCUMENTS,
  DRIVER_STATUSES,
  type Driver,
  type DriverDocuments,
  type DriverInput,
  type DriverStatus,
  type RenewTarget,
  type Vehicle,
} from '../../shared/types';
import { buildAlerts } from '../utils/alerts';
import { daysUntil, formatDateRo } from '../utils/dates';

interface DriversProps {
  drivers: Driver[];
  vehicles: Vehicle[];
  /** Termen trimis de căutarea rapidă (Ctrl+K); sincronizează câmpul local. */
  searchTerm?: string;
  onCreate: (input: DriverInput) => Promise<void>;
  onUpdate: (driver: Driver) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onRenew: (target: RenewTarget) => void;
}

const STATUS_STYLES: Record<DriverStatus, string> = {
  Activ: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  'În Cursă': 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  Concediu: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  'În service': 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  Retras: 'border-slate-600/40 bg-slate-600/10 text-slate-400',
};

function emptyForm(): DriverInput {
  return {
    fullName: '',
    phone: '',
    assignedVehicleId: null,
    status: 'Activ',
    documents: Object.fromEntries(
      DRIVER_DOCUMENTS.map((document) => [document.key, null]),
    ) as unknown as DriverDocuments,
  };
}

function formFromDriver(driver: Driver, vehicles: Vehicle[]): DriverInput {
  return {
    fullName: driver.fullName,
    phone: driver.phone,
    assignedVehicleId: vehicles.some((vehicle) => vehicle.id === driver.assignedVehicleId)
      ? driver.assignedVehicleId
      : null,
    status: driver.status,
    documents: { ...driver.documents },
  };
}

/** Verde > 30 zile · Galben 1–30 zile · Roșu expirat · Gri fără dată (N/A). */
function documentChipClass(days: number): string {
  if (!Number.isFinite(days)) return 'border-navy-700 bg-navy-900 text-slate-500';
  if (days < 0) return 'border-red-500/40 bg-red-500/15 text-red-400';
  if (days <= 30) return 'border-amber-400/40 bg-amber-400/15 text-amber-300';
  return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
}

function DocumentChips({ driver }: { driver: Driver }) {
  return (
    <div className="flex max-w-[420px] flex-wrap gap-1.5">
      {DRIVER_DOCUMENTS.map((document) => {
        const value = driver.documents?.[document.key];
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
        const days = daysUntil(value);
        return (
          <span
            key={document.key}
            title={`${document.label}: ${formatDateRo(value)}`}
            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${documentChipClass(days)}`}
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

export default function Drivers({
  drivers,
  vehicles,
  searchTerm = '',
  onCreate,
  onUpdate,
  onDelete,
  onRenew,
}: DriversProps) {
  const [query, setQuery] = useState(searchTerm);
  const [statusFilter, setStatusFilter] = useState<'all' | DriverStatus>('all');
  const [adrOnly, setAdrOnly] = useState(false);
  const [alertsOnly, setAlertsOnly] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Driver | null>(null);
  const [form, setForm] = useState<DriverInput>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Driver | null>(null);

  useEffect(() => {
    setQuery(searchTerm);
  }, [searchTerm]);

  const alertDriverIds = useMemo(
    () =>
      new Set(
        buildAlerts(vehicles, drivers)
          .filter((alert) => alert.entityType === 'driver')
          .map((alert) => alert.entityId),
      ),
    [vehicles, drivers],
  );

  const filtered = useMemo(() => {
    const search = query.trim().toLocaleUpperCase('ro-RO');
    return drivers.filter((driver) => {
      const assigned = vehicles.find((vehicle) => vehicle.id === driver.assignedVehicleId);
      const matchesSearch =
        !search ||
        driver.fullName.toLocaleUpperCase('ro-RO').includes(search) ||
        driver.phone.toLocaleUpperCase('ro-RO').includes(search) ||
        (assigned?.plate ?? '').toLocaleUpperCase('ro-RO').includes(search);
      const matchesStatus = statusFilter === 'all' || driver.status === statusFilter;
      const adrDate = assigned?.documents?.agreareAdr;
      const matchesAdr = !adrOnly || Boolean(adrDate && daysUntil(adrDate) >= 0);
      const matchesAlerts = !alertsOnly || alertDriverIds.has(driver.id);
      return matchesSearch && matchesStatus && matchesAdr && matchesAlerts;
    });
  }, [drivers, vehicles, query, statusFilter, adrOnly, alertsOnly, alertDriverIds]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setErrors({});
    setFormOpen(true);
  }

  function openEdit(driver: Driver) {
    setEditing(driver);
    setForm(formFromDriver(driver, vehicles));
    setErrors({});
    setFormOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!form.fullName.trim()) nextErrors.fullName = 'Numele complet este obligatoriu.';
    if (!DRIVER_STATUSES.includes(form.status)) nextErrors.status = 'Selectați un status valid.';
    if (form.assignedVehicleId && !vehicles.some((vehicle) => vehicle.id === form.assignedVehicleId)) {
      nextErrors.assignedVehicleId = 'Vehiculul selectat nu mai există în baza de date.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const documents = {} as DriverDocuments;
    for (const document of DRIVER_DOCUMENTS) {
      documents[document.key] = form.documents[document.key]?.trim() || null;
    }
    const payload: DriverInput = {
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      assignedVehicleId: form.assignedVehicleId || null,
      status: form.status,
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
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Echipa de șoferi</h2>
          <p className="mt-1 text-sm text-slate-400">
            Gestionează șoferii, vehiculele alocate și termenele de valabilitate ale documentelor.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus size={17} />
          Adaugă șofer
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
              placeholder="Caută după nume, telefon sau număr de înmatriculare…"
              className="field-input pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as 'all' | DriverStatus)}
            className="field-input w-auto min-w-[170px]"
            aria-label="Filtrează după status"
          >
            <option value="all">Toate statusurile</option>
            {DRIVER_STATUSES.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
          <button
            type="button"
            aria-pressed={adrOnly}
            onClick={() => setAdrOnly((current) => !current)}
            title="Arată doar șoferii cu vehicul alocat cu ADR activ"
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
            {filtered.length} / {drivers.length} șoferi
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-navy-800 text-slate-500">
              <Users size={27} />
            </div>
            <p className="text-sm font-semibold text-slate-200">
              {drivers.length === 0 ? 'Niciun șofer înregistrat' : 'Niciun rezultat pentru filtrul selectat'}
            </p>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              {drivers.length === 0
                ? 'Apasă „Adaugă șofer” pentru a introduce primul șofer din echipă.'
                : 'Modifică termenul de căutare sau filtrele selectate.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] text-left text-sm">
              <thead>
                <tr className="border-b border-navy-800 bg-navy-900/60 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                  <th className="px-5 py-3">Nume complet</th>
                  <th className="px-5 py-3">Telefon</th>
                  <th className="px-5 py-3">Camion alocat</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Documente</th>
                  <th className="px-5 py-3 text-right">Acțiuni</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((driver) => {
                  const assigned = vehicles.find((vehicle) => vehicle.id === driver.assignedVehicleId);
                  return (
                    <tr key={driver.id} className="border-b border-navy-800/60 transition hover:bg-navy-800/30">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-brand/10 text-brand">
                            <UserRound size={16} />
                          </div>
                          <span className="font-semibold text-slate-100">{driver.fullName}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-slate-300">
                        <span className="flex items-center gap-1.5">
                          <Phone size={13} className="text-slate-500" />
                          {driver.phone || '—'}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        {assigned ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-navy-700 bg-navy-800 px-2 py-1 font-mono text-xs font-semibold text-slate-200">
                            <Truck size={13} className="text-brand" />
                            {assigned.plate}
                          </span>
                        ) : driver.assignedVehicleId ? (
                          <span className="text-xs text-red-400">Vehicul șters</span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLES[driver.status]}`}>
                          {driver.status}
                        </span>
                      </td>
                      <td className="px-5 py-4"><DocumentChips driver={driver} /></td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onRenew({
                              entityType: 'driver',
                              entityId: driver.id,
                              entityLabel: driver.fullName,
                              documentKey: null,
                              documentLabel: '',
                              currentExpiry: null,
                              options: DRIVER_DOCUMENTS.map((document) => ({
                                key: document.key,
                                label: document.label,
                                expiry: driver.documents?.[document.key] ?? null,
                              })),
                            })}
                            aria-label={`Reînnoiește Act pentru ${driver.fullName}`}
                            title="Reînnoiește Act"
                            className="inline-flex items-center gap-1.5 rounded-md border border-brand/40 bg-brand/10 px-2 py-2 text-[11px] font-semibold text-brand transition hover:bg-brand/20"
                          >
                            <RefreshCw size={14} />
                            Reînnoiește Act
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(driver)}
                            aria-label={`Editează ${driver.fullName}`}
                            className="rounded-md border border-navy-700 p-2 text-slate-400 transition hover:border-brand/40 hover:text-brand"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(driver)}
                            aria-label={`Șterge ${driver.fullName}`}
                            className="rounded-md border border-navy-700 p-2 text-slate-400 transition hover:border-red-500/40 hover:text-red-400"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-navy-800 px-5 py-3 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-emerald-500" /> valabil (&gt; 30 zile)</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-amber-400" /> 1–30 zile</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-red-500" /> expirat</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-slate-600" /> N/A (fără dată)</span>
        </div>
      </section>

      {formOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-navy-700 bg-navy-900 shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-navy-800 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/10 text-brand">
                  <Users size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {editing ? 'Editare șofer' : 'Adaugă șofer'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Datele se salvează local, în același fișier JSON al flotei.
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

            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
                <section>
                  <h4 className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-brand">
                    <span className="h-px w-6 bg-brand/50" /> Date șofer
                  </h4>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="field-label" htmlFor="fullName">Nume complet *</label>
                      <input
                        id="fullName"
                        value={form.fullName}
                        onChange={(event) => setForm({ ...form, fullName: event.target.value })}
                        placeholder="Popescu Ion Alexandru"
                        className="field-input"
                      />
                      {errors.fullName && <p className="mt-1 text-[11px] text-red-400">{errors.fullName}</p>}
                    </div>
                    <div>
                      <label className="field-label" htmlFor="phone">Telefon</label>
                      <input
                        id="phone"
                        type="tel"
                        value={form.phone}
                        onChange={(event) => setForm({ ...form, phone: event.target.value })}
                        placeholder="07xx xxx xxx"
                        className="field-input"
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="assignedVehicleId">Camion alocat</label>
                      <select
                        id="assignedVehicleId"
                        value={form.assignedVehicleId ?? ''}
                        onChange={(event) => setForm({ ...form, assignedVehicleId: event.target.value || null })}
                        className="field-input"
                      >
                        <option value="">Fără vehicul alocat</option>
                        {vehicles.map((vehicle) => (
                          <option key={vehicle.id} value={vehicle.id}>
                            {vehicle.plate} — {vehicle.model || vehicle.type}
                          </option>
                        ))}
                      </select>
                      {errors.assignedVehicleId && (
                        <p className="mt-1 text-[11px] text-red-400">{errors.assignedVehicleId}</p>
                      )}
                      {vehicles.length === 0 && (
                        <p className="mt-1 text-[11px] text-slate-500">
                          Nu există vehicule. Adaugă unul în tabul Vehicule.
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="field-label" htmlFor="status">Status *</label>
                      <select
                        id="status"
                        value={form.status}
                        onChange={(event) => setForm({ ...form, status: event.target.value as DriverStatus })}
                        className="field-input"
                      >
                        {DRIVER_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                      </select>
                      {errors.status && <p className="mt-1 text-[11px] text-red-400">{errors.status}</p>}
                    </div>
                  </div>
                </section>

                <section>
                  <h4 className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-brand">
                    <span className="h-px w-6 bg-brand/50" /> Documente și termene de expirare
                  </h4>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {DRIVER_DOCUMENTS.map((document) => (
                      <div key={document.key}>
                        <label className="field-label" htmlFor={`driver-doc-${document.key}`}>
                          {document.label}
                          {document.optional && <span className="ml-1 text-slate-600">(opțional)</span>}
                        </label>
                        <input
                          id={`driver-doc-${document.key}`}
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
                  {editing ? 'Salvează modificările' : 'Salvează șoferul'}
                </button>
              </div>
            </form>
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
              Șoferul <span className="font-bold text-slate-100">{deleteTarget.fullName}</span> și toate
              documentele sale vor fi șterse definitiv din baza de date locală. Această acțiune nu poate fi anulată.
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
