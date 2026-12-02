import { useEffect, useState, type FormEvent } from 'react';
import { CalendarCheck2, RefreshCw, X } from 'lucide-react';
import type { RenewTarget, RenewalInput } from '../../shared/types';
import { daysUntil, formatDateRo, shiftIsoDate } from '../utils/dates';

interface RenewModalProps {
  target: RenewTarget | null;
  onClose: () => void;
  onSave: (input: RenewalInput) => Promise<void>;
}

const SHORTCUTS = [
  { label: '+6 Luni', months: 6 },
  { label: '+1 An', months: 12 },
  { label: '+5 Ani', months: 60 },
];

function expiryClass(days: number): string {
  if (!Number.isFinite(days)) return 'text-slate-400';
  if (days < 0) return 'text-red-400';
  if (days <= 30) return 'text-amber-300';
  return 'text-emerald-300';
}

/** Modal unic pentru reînnoirea rapidă, folosit de Vehicule, Șoferi și Dashboard. */
export default function RenewModal({ target, onClose, onSave }: RenewModalProps) {
  const [documentKey, setDocumentKey] = useState('');
  const [newExpiry, setNewExpiry] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    const options = target.documentKey
      ? [{ key: target.documentKey, label: target.documentLabel, expiry: target.currentExpiry }]
      : target.options;
    const initial = options.find((option) => option.expiry) ?? options[0];
    setDocumentKey(initial?.key ?? '');
    setNewExpiry(shiftIsoDate(initial?.expiry, 12));
    setError(null);
    setSaving(false);
  }, [target]);

  if (!target) return null;

  const options = target.documentKey
    ? [{ key: target.documentKey, label: target.documentLabel, expiry: target.currentExpiry }]
    : target.options;
  const selected = options.find((option) => option.key === documentKey);
  const currentDays = selected?.expiry ? daysUntil(selected.expiry) : Number.POSITIVE_INFINITY;

  function changeDocument(key: string) {
    setDocumentKey(key);
    const option = options.find((item) => item.key === key);
    setNewExpiry(shiftIsoDate(option?.expiry, 12));
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!documentKey) {
      setError('Selectați documentul care trebuie reînnoit.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newExpiry) || Number.isNaN(new Date(newExpiry).getTime())) {
      setError('Selectați o dată de expirare validă.');
      return;
    }

    try {
      setSaving(true);
      await onSave({
        entityType: target!.entityType,
        entityId: target!.entityId,
        documentKey,
        newExpiry,
      });
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-navy-950/85 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-navy-700 bg-navy-900 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-navy-800 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-brand ring-1 ring-brand/20">
              <RefreshCw size={19} />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Reînnoiește Act</h3>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Noua dată se salvează imediat pe HDD, în baza de date locală.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Închide"
            className="rounded-md p-1.5 text-slate-500 transition hover:bg-navy-800 hover:text-white"
          >
            <X size={19} />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-navy-700 bg-navy-850 px-3.5 py-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
              {target.entityType === 'vehicle' ? 'Vehicul' : 'Șofer'}
            </span>
            <span className="text-sm font-bold text-slate-100">{target.entityLabel}</span>
          </div>

          {options.length > 1 ? (
            <div>
              <label className="field-label" htmlFor="renew-document">Document de reînnoit *</label>
              <select
                id="renew-document"
                value={documentKey}
                onChange={(event) => changeDocument(event.target.value)}
                className="field-input"
              >
                {options.map((option) => (
                  <option key={option.key} value={option.key}>{option.label}</option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <p className="field-label">Document de reînnoit</p>
              <div className="flex items-center gap-2 rounded-lg border border-navy-700 bg-navy-850 px-3.5 py-2.5 text-sm font-semibold text-slate-100">
                <CalendarCheck2 size={15} className="text-brand" />
                {selected?.label || target.documentLabel}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="field-label">Data expirării curente</p>
              <div className={`flex h-10 items-center rounded-lg border border-navy-700 bg-navy-950 px-3 text-sm font-semibold tabular-nums ${expiryClass(currentDays)}`}>
                {selected?.expiry ? formatDateRo(selected.expiry) : 'N/A'}
                {selected?.expiry && Number.isFinite(currentDays) && (
                  <span className="ml-auto text-[10px] font-normal text-slate-500">
                    {currentDays < 0 ? `expirat de ${Math.abs(currentDays)} zile` : `${currentDays} zile`}
                  </span>
                )}
              </div>
            </div>
            <div>
              <label className="field-label" htmlFor="renew-expiry">Noua dată de expirare *</label>
              <input
                id="renew-expiry"
                type="date"
                value={newExpiry}
                onChange={(event) => {
                  setNewExpiry(event.target.value);
                  setError(null);
                }}
                className="field-input tabular-nums"
              />
            </div>
          </div>

          <div>
            <p className="field-label">Scurtături (de la data curentă)</p>
            <div className="flex flex-wrap gap-2">
              {SHORTCUTS.map((shortcut) => (
                <button
                  key={shortcut.label}
                  type="button"
                  onClick={() => setNewExpiry(shiftIsoDate(selected?.expiry, shortcut.months))}
                  className="rounded-lg border border-navy-600 bg-navy-800 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-brand/50 hover:text-brand"
                >
                  {shortcut.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-navy-800 bg-navy-900 px-6 py-4">
          <button type="button" onClick={onClose} className="btn-secondary" disabled={saving}>
            Anulează
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            <RefreshCw size={16} />
            Salvează reînnoirea
          </button>
        </div>
      </form>
    </div>
  );
}
