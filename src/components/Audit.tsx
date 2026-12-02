import { useMemo, useState } from 'react';
import { FileDown, History, Loader2 } from 'lucide-react';
import type { ActivityEntry } from '../../shared/types';

interface AuditProps {
  activity: ActivityEntry[];
  onPrintPdf: () => void;
  pdfBusy: boolean;
}

const ACTION_GROUPS = [
  { value: 'all', label: 'Toate acțiunile' },
  { value: 'vehicul', label: 'Vehicule' },
  { value: 'sofer', label: 'Șoferi' },
  { value: 'mentenanta', label: 'Mentenanță' },
  { value: 'document', label: 'Documente' },
  { value: 'sarcina', label: 'Sarcini' },
  { value: 'backup', label: 'Backup / restaurare' },
  { value: 'sistem', label: 'Sistem' },
  { value: 'demo', label: 'Date demo / reset' },
] as const;

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('ro-RO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

export default function Audit({ activity, onPrintPdf, pdfBusy }: AuditProps) {
  const [group, setGroup] = useState<string>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase('ro-RO');
    return [...activity]
      .sort((left, right) => right.at.localeCompare(left.at))
      .filter((entry) => group === 'all' || entry.action.startsWith(group))
      .filter(
        (entry) =>
          !search ||
          entry.label.toLocaleLowerCase('ro-RO').includes(search) ||
          entry.details.toLocaleLowerCase('ro-RO').includes(search) ||
          entry.action.toLocaleLowerCase('ro-RO').includes(search),
      );
  }, [activity, group, query]);

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Jurnal de activitate</h2>
          <p className="mt-1 text-sm text-slate-400">
            Istoric local al modificărilor: ce s-a schimbat, când și cu ce detalii.
          </p>
        </div>
        <button type="button" onClick={onPrintPdf} disabled={pdfBusy} className="btn-secondary disabled:opacity-50">
          {pdfBusy ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}
          Printează / Salvează PDF
        </button>
      </div>

      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-navy-800 px-5 py-4">
          <select
            value={group}
            onChange={(event) => setGroup(event.target.value)}
            className="field-input w-auto min-w-[200px]"
            aria-label="Filtrează jurnalul după categorie"
          >
            {ACTION_GROUPS.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Caută în jurnal…"
            className="field-input min-w-[240px] flex-1"
            aria-label="Caută în jurnalul de activitate"
          />
          <span className="text-xs text-slate-500">
            {filtered.length} / {activity.length} înregistrări
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-navy-800 text-slate-500">
              <History size={27} />
            </div>
            <p className="text-sm font-semibold text-slate-200">Nicio înregistrare în jurnal</p>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Acțiunile efectuate în aplicație vor apărea aici automat.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-navy-800 bg-navy-900/60 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                  <th className="px-5 py-3">Dată și oră</th>
                  <th className="px-5 py-3">Cod</th>
                  <th className="px-5 py-3">Acțiune</th>
                  <th className="px-5 py-3">Detalii</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 300).map((entry) => (
                  <tr key={entry.id} className="border-b border-navy-800/60 transition hover:bg-navy-800/30">
                    <td className="whitespace-nowrap px-5 py-3 tabular-nums text-slate-400">{formatDateTime(entry.at)}</td>
                    <td className="px-5 py-3 font-mono text-[11px] text-brand/80">{entry.action}</td>
                    <td className="px-5 py-3 font-semibold text-slate-200">{entry.label}</td>
                    <td className="px-5 py-3 text-xs text-slate-500">{entry.details || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length > 300 && (
              <p className="border-t border-navy-800 px-5 py-3 text-[11px] text-slate-500">
                Primele 300 de înregistrări sunt afișate. Exportul PDF conține tot jurnalul.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
