import { useState, type FormEvent } from 'react';
import { AlertCircle, Wrench, X } from 'lucide-react';
import {
  MAINTENANCE_TYPES,
  type MaintenanceEntry,
  type MaintenanceInput,
  type MaintenanceType,
  type Vehicle,
} from '../../shared/types';
import { toIsoDate } from '../utils/dates';

interface MaintenanceFormModalProps {
  vehicles: Vehicle[];
  entry: MaintenanceEntry | null;
  defaultVehicleId?: string | null;
  /** când e deschis din modalul unui vehicul, vehiculul nu poate fi schimbat */
  lockedVehicleId?: string | null;
  onSave: (input: MaintenanceInput, entryId: string | null) => Promise<void>;
  onClose: () => void;
}

interface FormState {
  vehicleId: string;
  date: string;
  type: MaintenanceType;
  mileage: string;
  service: string;
  cost: string;
  notes: string;
}

function initialState(
  entry: MaintenanceEntry | null,
  vehicles: Vehicle[],
  defaultVehicleId: string | null | undefined,
): FormState {
  const vehicleId = entry?.vehicleId ?? defaultVehicleId ?? vehicles[0]?.id ?? '';
  return {
    vehicleId,
    date: entry?.date ?? toIsoDate(new Date()),
    type: entry?.type ?? MAINTENANCE_TYPES[0],
    mileage: String(entry?.mileage ?? vehicles.find((vehicle) => vehicle.id === vehicleId)?.mileage ?? 0),
    service: entry?.service ?? '',
    cost: entry ? String(entry.cost) : '0',
    notes: entry?.notes ?? '',
  };
}

export default function MaintenanceFormModal({
  vehicles,
  entry,
  defaultVehicleId,
  lockedVehicleId,
  onSave,
  onClose,
}: MaintenanceFormModalProps) {
  const [form, setForm] = useState<FormState>(() => initialState(entry, vehicles, defaultVehicleId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    const mileage = Number(form.mileage);
    const cost = Number(form.cost);

    if (!form.vehicleId) nextErrors.vehicleId = 'Selectați vehiculul.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date)) nextErrors.date = 'Selectați data intervenției.';
    if (!MAINTENANCE_TYPES.includes(form.type)) nextErrors.type = 'Selectați tipul intervenției.';
    if (!Number.isFinite(mileage) || mileage < 0) nextErrors.mileage = 'Kilometrajul trebuie să fie pozitiv.';
    if (!Number.isFinite(cost) || cost < 0) nextErrors.cost = 'Costul trebuie să fie un număr pozitiv.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const input: MaintenanceInput = {
      vehicleId: form.vehicleId,
      date: form.date,
      type: form.type,
      mileage: Math.round(mileage),
      service: form.service.trim(),
      cost: Math.round(cost * 100) / 100,
      notes: form.notes.trim(),
    };

    try {
      setSaving(true);
      await onSave(input, entry?.id ?? null);
      onClose();
    } catch (error) {
      setErrors({ general: error instanceof Error ? error.message : String(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-navy-950/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-navy-700 bg-navy-900 shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-navy-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/10 text-brand">
              <Wrench size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                {entry ? 'Editează intervenția' : 'Adaugă intervenție'}
              </h3>
              <p className="text-[11px] text-slate-500">Înregistrare salvată în baza de date locală.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Închide formularul de mentenanță"
            className="rounded-md p-1.5 text-slate-500 transition hover:bg-navy-800 hover:text-white"
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="maint-vehicle">Vehicul *</label>
                <select
                  id="maint-vehicle"
                  value={form.vehicleId}
                  disabled={Boolean(lockedVehicleId) || vehicles.length === 0}
                  onChange={(event) => setForm({ ...form, vehicleId: event.target.value })}
                  className="field-input disabled:opacity-60"
                >
                  {vehicles.length === 0 && <option value="">Nu există vehicule</option>}
                  {vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.plate} — {vehicle.model || vehicle.type}
                    </option>
                  ))}
                </select>
                {errors.vehicleId && <p className="mt-1 text-[11px] text-red-400">{errors.vehicleId}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="maint-date">Data *</label>
                <input
                  id="maint-date"
                  type="date"
                  value={form.date}
                  onChange={(event) => setForm({ ...form, date: event.target.value })}
                  className="field-input tabular-nums"
                />
                {errors.date && <p className="mt-1 text-[11px] text-red-400">{errors.date}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="maint-type">Tip Intervenție *</label>
                <select
                  id="maint-type"
                  value={form.type}
                  onChange={(event) => setForm({ ...form, type: event.target.value as MaintenanceType })}
                  className="field-input"
                >
                  {MAINTENANCE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
                {errors.type && <p className="mt-1 text-[11px] text-red-400">{errors.type}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="maint-mileage">Kilometraj *</label>
                <input
                  id="maint-mileage"
                  type="number"
                  min="0"
                  step="1"
                  value={form.mileage}
                  onChange={(event) => setForm({ ...form, mileage: event.target.value })}
                  className="field-input tabular-nums"
                />
                {errors.mileage && <p className="mt-1 text-[11px] text-red-400">{errors.mileage}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="maint-service">Service / Atelier</label>
                <input
                  id="maint-service"
                  type="text"
                  value={form.service}
                  onChange={(event) => setForm({ ...form, service: event.target.value })}
                  placeholder="Ex. Service Auto SRL, Sibiu"
                  className="field-input"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="maint-cost">Cost (RON) *</label>
                <input
                  id="maint-cost"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.cost}
                  onChange={(event) => setForm({ ...form, cost: event.target.value })}
                  className="field-input tabular-nums"
                />
                {errors.cost && <p className="mt-1 text-[11px] text-red-400">{errors.cost}</p>}
              </div>
            </div>

            <div>
              <label className="field-label" htmlFor="maint-notes">Observații</label>
              <textarea
                id="maint-notes"
                rows={3}
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
                placeholder="Lucrări efectuate, piese înlocuite, recomandări…"
                className="field-input resize-none"
              />
            </div>

            {errors.general && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-xs text-red-300">
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                {errors.general}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-3 border-t border-navy-800 bg-navy-900 px-6 py-4">
            <button type="button" onClick={onClose} className="btn-secondary" disabled={saving}>
              Anulează
            </button>
            <button type="submit" className="btn-primary" disabled={saving || vehicles.length === 0}>
              {entry ? 'Salvează modificările' : 'Salvează intervenția'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
