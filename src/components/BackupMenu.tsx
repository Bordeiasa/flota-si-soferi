import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  Eraser,
  FlaskConical,
  HardDriveDownload,
  HardDriveUpload,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';
import { daysSince, formatDateRo } from '../utils/dates';

interface BackupMenuProps {
  lastBackupAt: string | null;
  busy: boolean;
  onExport: () => void;
  onImport: () => void;
  onLoadDemo: () => void;
  onReset: () => void;
}

/** Meniu în header pentru copii de siguranță pe HDD/USB și date demonstrative. */
export default function BackupMenu({
  lastBackupAt,
  busy,
  onExport,
  onImport,
  onLoadDemo,
  onReset,
}: BackupMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const elapsed = daysSince(lastBackupAt);
  const needsBackup = elapsed === null || elapsed >= 7;

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        disabled={busy}
        aria-expanded={open}
        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:opacity-60 ${
          needsBackup
            ? 'border-amber-500/30 bg-amber-500/5 text-amber-300 hover:border-amber-400/50'
            : 'border-navy-700 bg-navy-800 text-slate-300 hover:border-brand/40 hover:text-brand'
        }`}
      >
        {needsBackup ? <TriangleAlert size={15} /> : <ShieldCheck size={15} className="text-emerald-400" />}
        <span className="hidden md:inline">Backup &amp; Date HDD</span>
        <span className="md:hidden">Backup</span>
        <ChevronDown size={14} className={`transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-[320px] overflow-hidden rounded-xl border border-navy-700 bg-navy-900 shadow-2xl">
          <div className="border-b border-navy-800 px-4 py-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand">Backup &amp; Date HDD</p>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              {needsBackup
                ? elapsed === null
                  ? 'Nicio copie de siguranță exportată manual.'
                  : `Ultima copie: ${formatDateRo(lastBackupAt)} (acum ${elapsed} ${elapsed === 1 ? 'zi' : 'zile'}).`
                : `Ultima copie: ${formatDateRo(lastBackupAt)}. Totul la zi.`}
            </p>
            {needsBackup && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Exportă o copie nouă la fiecare 7 zile.
              </p>
            )}
          </div>

          <div className="p-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => { setOpen(false); onExport(); }}
              className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-navy-800 disabled:opacity-60"
            >
              <HardDriveDownload size={18} className="mt-0.5 shrink-0 text-emerald-400" />
              <span>
                <span className="block text-xs font-semibold text-slate-100">Exportă Copie Siguranță (.json)</span>
                <span className="mt-0.5 block text-[10px] leading-relaxed text-slate-500">
                  Alege locul pe HDD sau pe stick USB.
                </span>
              </span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => { setOpen(false); onImport(); }}
              className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-navy-800 disabled:opacity-60"
            >
              <HardDriveUpload size={18} className="mt-0.5 shrink-0 text-sky-400" />
              <span>
                <span className="block text-xs font-semibold text-slate-100">Restaurează din Fișier</span>
                <span className="mt-0.5 block text-[10px] leading-relaxed text-slate-500">
                  Înlocuiește datele curente cu un backup salvat.
                </span>
              </span>
            </button>

            <div className="mt-1.5 border-t border-navy-800 px-3 pb-1.5 pt-3">
              <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-brand">
                Date Demo &amp; Testare
              </p>
              <p className="mb-2 text-[10px] leading-relaxed text-slate-500">
                Termenele sunt calculate față de data de azi, pentru testarea alertelor.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => { setOpen(false); onLoadDemo(); }}
                className="flex w-full items-start gap-3 rounded-lg px-2 py-2.5 text-left transition hover:bg-navy-800 disabled:opacity-60"
              >
                <FlaskConical size={18} className="mt-0.5 shrink-0 text-violet-400" />
                <span>
                  <span className="block text-xs font-semibold text-slate-100">Încarcă Date Demonstrative</span>
                  <span className="mt-0.5 block text-[10px] leading-relaxed text-slate-500">
                    Înlocuiește datele cu 4 vehicule, 3 șoferi și 2 intervenții de test.
                  </span>
                </span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => { setOpen(false); onReset(); }}
                className="flex w-full items-start gap-3 rounded-lg px-2 py-2.5 text-left transition hover:bg-navy-800 disabled:opacity-60"
              >
                <Eraser size={18} className="mt-0.5 shrink-0 text-red-400" />
                <span>
                  <span className="block text-xs font-semibold text-slate-100">Golește Toate Datele (Reset)</span>
                  <span className="mt-0.5 block text-[10px] leading-relaxed text-slate-500">
                    Sterge datele de test dupa confirmare. Jurnalul de activitate ramane pastrat.
                  </span>
                </span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 border-t border-navy-800 px-4 py-2.5 text-[10px] text-slate-600">
            <Download size={12} />
            Fără internet · fișier JSON local
          </div>
        </div>
      )}
    </div>
  );
}
