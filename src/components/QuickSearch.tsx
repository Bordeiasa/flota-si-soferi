import { useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardList, Search, Truck, UserRound, Wrench, X } from 'lucide-react';
import type { FollowUpTask, MaintenanceEntry } from '../../shared/types';
import type { View } from './Layout';

interface QuickSearchProps {
  open: boolean;
  vehicles: { id: string; plate: string; model: string }[];
  drivers: { id: string; fullName: string; phone: string }[];
  tasks: FollowUpTask[];
  maintenance: MaintenanceEntry[];
  onClose: () => void;
  onSelect: (view: View, term: string) => void;
}

interface SearchItem {
  key: string;
  kind: 'vehicle' | 'driver' | 'task' | 'maintenance';
  title: string;
  subtitle: string;
  view: View;
  term: string;
}

const KIND_LABEL: Record<SearchItem['kind'], string> = {
  vehicle: 'Vehicul',
  driver: 'Șofer',
  task: 'Sarcină',
  maintenance: 'Mentenanță',
};

function KindIcon({ kind }: { kind: SearchItem['kind'] }) {
  if (kind === 'vehicle') return <Truck size={16} />;
  if (kind === 'driver') return <UserRound size={16} />;
  if (kind === 'task') return <ClipboardList size={16} />;
  return <Wrench size={16} />;
}

export default function QuickSearch({
  open,
  vehicles,
  drivers,
  tasks,
  maintenance,
  onClose,
  onSelect,
}: QuickSearchProps) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const items = useMemo<SearchItem[]>(() => {
    const all: SearchItem[] = [
      ...vehicles.map((vehicle) => ({
        key: `vehicle-${vehicle.id}`,
        kind: 'vehicle' as const,
        title: vehicle.plate,
        subtitle: vehicle.model || 'Vehicul fără model',
        view: 'vehicule' as View,
        term: vehicle.plate,
      })),
      ...drivers.map((driver) => ({
        key: `driver-${driver.id}`,
        kind: 'driver' as const,
        title: driver.fullName,
        subtitle: driver.phone || 'Șofer fără telefon',
        view: 'soferi' as View,
        term: driver.fullName,
      })),
      ...tasks.map((task) => ({
        key: `task-${task.id}`,
        kind: 'task' as const,
        title: task.title,
        subtitle: `${task.status}${task.dueDate ? ` · termen ${task.dueDate}` : ''}`,
        view: 'sarcini' as View,
        term: task.title,
      })),
      ...maintenance.map((entry) => ({
        key: `maintenance-${entry.id}`,
        kind: 'maintenance' as const,
        title: entry.type,
        subtitle: `${entry.date} · ${entry.service || 'Service N/A'}`,
        view: 'mentenanta' as View,
        term: entry.type,
      })),
    ];
    const search = query.trim().toLocaleLowerCase('ro-RO');
    if (!search) return all.slice(0, 12);
    return all
      .filter((item) =>
        `${item.title} ${item.subtitle} ${KIND_LABEL[item.kind]}`
          .toLocaleLowerCase('ro-RO')
          .includes(search),
      )
      .slice(0, 12);
  }, [query, vehicles, drivers, tasks, maintenance]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  if (!open) return null;

  function choose(item: SearchItem) {
    onSelect(item.view, item.term);
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center bg-navy-950/85 p-4 pt-[12vh] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Căutare rapidă în aplicație"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-navy-700 bg-navy-900 shadow-2xl">
        <div className="flex items-center gap-3 border-b border-navy-800 px-5 py-4">
          <Search size={20} className="shrink-0 text-brand" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                onClose();
              } else if (event.key === 'ArrowDown') {
                event.preventDefault();
                setActive((current) => Math.min(current + 1, items.length - 1));
              } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                setActive((current) => Math.max(current - 1, 0));
              } else if (event.key === 'Enter' && items[active]) {
                event.preventDefault();
                choose(items[active]);
              }
            }}
            placeholder="Caută vehicul, șofer, sarcină sau intervenție…"
            className="w-full bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-600"
            aria-label="Termen de căutare"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Închide căutarea"
            className="rounded-md p-1.5 text-slate-500 transition hover:bg-navy-800 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500">
              Niciun rezultat pentru „{query}”.
            </p>
          ) : (
            items.map((item, index) => (
              <button
                key={item.key}
                type="button"
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(item)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                  index === active ? 'bg-brand/10 ring-1 ring-brand/20' : 'hover:bg-navy-800/70'
                }`}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy-800 text-brand">
                  <KindIcon kind={item.kind} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-100">{item.title}</span>
                  <span className="block truncate text-[11px] text-slate-500">{item.subtitle}</span>
                </span>
                <span className="shrink-0 rounded-full border border-navy-700 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
                  {KIND_LABEL[item.kind]}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-navy-800 px-5 py-2.5 text-[10px] text-slate-500">
          <span>↑ ↓ navighează · Enter deschide · Esc închide</span>
          <span>Ctrl+K pentru căutare rapidă</span>
        </div>
      </div>
    </div>
  );
}
