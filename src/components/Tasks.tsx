import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  TASK_STATUSES,
  type FollowUpTask,
  type FollowUpTaskInput,
  type TaskStatus,
} from '../../shared/types';
import { daysUntil, formatDateRo } from '../utils/dates';

interface TasksProps {
  tasks: FollowUpTask[];
  /** Termen trimis de căutarea rapidă (Ctrl+K); sincronizează câmpul local. */
  searchTerm?: string;
  onCreate: (input: FollowUpTaskInput) => Promise<void>;
  onUpdate: (task: FollowUpTask) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const STATUS_STYLES: Record<TaskStatus, string> = {
  'De făcut': 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  'În lucru': 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  Finalizată: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
};

function emptyForm(): FollowUpTaskInput {
  return { title: '', details: '', dueDate: null, status: 'De făcut' };
}

function formFromTask(task: FollowUpTask): FollowUpTaskInput {
  return { title: task.title, details: task.details, dueDate: task.dueDate, status: task.status };
}

function dueInfo(task: FollowUpTask): { label: string; className: string } {
  if (!task.dueDate) return { label: 'Fără termen', className: 'text-slate-500' };
  if (task.status === 'Finalizată') return { label: formatDateRo(task.dueDate), className: 'text-slate-500' };
  const days = daysUntil(task.dueDate);
  if (days < 0) return { label: `Întârziată de ${Math.abs(days)} zile`, className: 'text-red-400' };
  if (days === 0) return { label: 'Termen astăzi', className: 'text-orange-400' };
  if (days <= 7) return { label: `Mai rămân ${days} zile`, className: 'text-amber-300' };
  return { label: `Mai rămân ${days} zile`, className: 'text-slate-400' };
}

export default function Tasks({ tasks, searchTerm = '', onCreate, onUpdate, onDelete }: TasksProps) {
  const [filter, setFilter] = useState<'all' | TaskStatus>('all');
  const [query, setQuery] = useState(searchTerm);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<FollowUpTask | null>(null);
  const [form, setForm] = useState<FollowUpTaskInput>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FollowUpTask | null>(null);

  useEffect(() => {
    setQuery(searchTerm);
  }, [searchTerm]);

  const filtered = useMemo(
    () => [...tasks]
      .filter((task) => filter === 'all' || task.status === filter)
      .filter((task) => {
        const search = query.trim().toLocaleLowerCase('ro-RO');
        return (
          !search ||
          task.title.toLocaleLowerCase('ro-RO').includes(search) ||
          task.details.toLocaleLowerCase('ro-RO').includes(search)
        );
      })
      .sort((left, right) => {
        if (left.status === 'Finalizată' && right.status !== 'Finalizată') return 1;
        if (right.status === 'Finalizată' && left.status !== 'Finalizată') return -1;
        return (left.dueDate ?? '9999').localeCompare(right.dueDate ?? '9999');
      }),
    [tasks, filter, query],
  );

  const openCount = tasks.filter((task) => task.status !== 'Finalizată').length;
  const overdueCount = tasks.filter(
    (task) => task.status !== 'Finalizată' && task.dueDate && daysUntil(task.dueDate) < 0,
  ).length;

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setErrors({});
    setFormOpen(true);
  }

  function openEdit(task: FollowUpTask) {
    setEditing(task);
    setForm(formFromTask(task));
    setErrors({});
    setFormOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.title.trim()) {
      setErrors({ title: 'Titlul sarcinii este obligatoriu.' });
      return;
    }
    try {
      setSaving(true);
      const payload: FollowUpTaskInput = {
        title: form.title.trim(),
        details: form.details.trim(),
        dueDate: form.dueDate || null,
        status: form.status,
      };
      if (editing) await onUpdate({ ...editing, ...payload });
      else await onCreate(payload);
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

  async function toggleDone(task: FollowUpTask) {
    await onUpdate({
      ...task,
      status: task.status === 'Finalizată' ? 'De făcut' : 'Finalizată',
    });
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Sarcini de urmărire</h2>
          <p className="mt-1 text-sm text-slate-400">
            Sună șoferul, programează revizia sau depune documentele — cu termen și stare, tot local.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus size={17} />
          Adaugă sarcină
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="panel p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Sarcini deschise</p>
          <p className="mt-2 text-3xl font-black text-brand">{openCount}</p>
        </div>
        <div className="panel p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Întârziate</p>
          <p className="mt-2 text-3xl font-black text-red-400">{overdueCount}</p>
        </div>
        <div className="panel p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Finalizate</p>
          <p className="mt-2 text-3xl font-black text-emerald-400">
            {tasks.length - openCount}
          </p>
        </div>
      </div>

      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-navy-800 px-5 py-4">
          <div className="relative min-w-[240px] flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Caută sarcină…"
              className="field-input pl-9"
              aria-label="Caută în sarcini"
            />
          </div>
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as 'all' | TaskStatus)}
            className="field-input w-auto min-w-[180px]"
            aria-label="Filtrează sarcini după status"
          >
            <option value="all">Toate statusurile</option>
            {TASK_STATUSES.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
          <span className="text-xs text-slate-500">
            {filtered.length} / {tasks.length} sarcini
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-navy-800 text-slate-500">
              <ClipboardList size={27} />
            </div>
            <p className="text-sm font-semibold text-slate-200">
              {tasks.length === 0 ? 'Nicio sarcină înregistrată' : 'Nicio sarcină pentru acest filtru'}
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Folosește „Adaugă sarcină” pentru a crea prima sarcină de urmărire.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-navy-800/70">
            {filtered.map((task) => {
              const due = dueInfo(task);
              return (
                <li key={task.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <button
                    type="button"
                    onClick={() => void toggleDone(task)}
                    title={task.status === 'Finalizată' ? 'Marchează ca deschisă' : 'Marchează ca finalizată'}
                    aria-label={`Schimbă statusul sarcinii ${task.title}`}
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition ${
                      task.status === 'Finalizată'
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                        : 'border-navy-600 text-slate-500 hover:border-emerald-500/40 hover:text-emerald-400'
                    }`}
                  >
                    <CheckCircle2 size={17} />
                  </button>
                  <div className="min-w-[220px] flex-1">
                    <p className={`text-sm font-semibold ${task.status === 'Finalizată' ? 'text-slate-500 line-through' : 'text-slate-100'}`}>
                      {task.title}
                    </p>
                    {task.details && <p className="mt-0.5 text-xs text-slate-500">{task.details}</p>}
                  </div>
                  <span className={`text-xs font-semibold ${due.className}`}>{due.label}</span>
                  <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLES[task.status]}`}>
                    {task.status}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(task)}
                      aria-label={`Editează sarcina ${task.title}`}
                      className="rounded-md border border-navy-700 p-2 text-slate-400 transition hover:border-brand/40 hover:text-brand"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(task)}
                      aria-label={`Șterge sarcina ${task.title}`}
                      className="rounded-md border border-navy-700 p-2 text-slate-400 transition hover:border-red-500/40 hover:text-red-400"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {formOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-navy-700 bg-navy-900 p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">{editing ? 'Editează sarcina' : 'Adaugă sarcină'}</h3>
                <p className="mt-0.5 text-[11px] text-slate-500">Salvată în baza de date locală.</p>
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

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="field-label" htmlFor="task-title">Titlu *</label>
                <input
                  id="task-title"
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                  placeholder="Sună șoferul pentru permis"
                  className="field-input"
                />
                {errors.title && <p className="mt-1 text-[11px] text-red-400">{errors.title}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="task-details">Detalii</label>
                <textarea
                  id="task-details"
                  rows={3}
                  value={form.details}
                  onChange={(event) => setForm({ ...form, details: event.target.value })}
                  className="field-input resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="field-label" htmlFor="task-due">Data limită</label>
                  <input
                    id="task-due"
                    type="date"
                    value={form.dueDate ?? ''}
                    onChange={(event) => setForm({ ...form, dueDate: event.target.value || null })}
                    className="field-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="task-status">Status</label>
                  <select
                    id="task-status"
                    value={form.status}
                    onChange={(event) => setForm({ ...form, status: event.target.value as TaskStatus })}
                    className="field-input"
                  >
                    {TASK_STATUSES.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </div>
              </div>
              {errors.general && (
                <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-xs text-red-300">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  {errors.general}
                </div>
              )}
              <div className="flex justify-end gap-3 border-t border-navy-800 pt-4">
                <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)} disabled={saving}>
                  Anulează
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {editing ? 'Salvează modificările' : 'Salvează sarcina'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-red-500/25 bg-navy-900 p-6 shadow-2xl">
            <h3 className="text-base font-bold text-white">Șterge sarcina</h3>
            <p className="mt-2 text-sm text-slate-400">
              Sarcina „{deleteTarget.title}” va fi ștearsă definitiv din baza locală.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" className="btn-secondary" onClick={() => setDeleteTarget(null)}>Anulează</button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                className="rounded-lg bg-red-500 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-400"
              >
                Șterge
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
