export function parseLocalDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

/** Zile calendaristice rămase până la dată (negativ = expirat). */
export function daysUntil(value: string, reference: Date = new Date()): number {
  const target = parseLocalDate(value);
  if (!target) return Number.POSITIVE_INFINITY;
  const today = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function formatDateRo(value: string | null | undefined): string {
  const date = parseLocalDate(value);
  if (!date) return 'N/A';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${date.getFullYear()}`;
}

function daysWord(days: number): string {
  return days === 1 ? 'zi' : 'zile';
}

export function describeDays(days: number): string {
  if (!Number.isFinite(days)) return 'Dată invalidă';
  if (days < 0) return `Expirat de ${Math.abs(days)} ${daysWord(Math.abs(days))}`;
  if (days === 0) return 'Expiră astăzi';
  return `Mai rămân ${days} ${daysWord(days)}`;
}

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Mută o dată cu un număr de luni păstrând ziua (31 → ultima zi a lunii).
 * Când data lipsă, punctul de plecare este ziua de azi.
 */
export function shiftIsoDate(
  value: string | null | undefined,
  months: number,
  reference: Date = new Date(),
): string {
  const base = parseLocalDate(value) ?? new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const day = base.getDate();
  const target = new Date(base.getFullYear(), base.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, lastDay));
  return toIsoDate(target);
}

/** Zile trecute de la ultimul backup; null înseamnă „nicio dată înregistrată”. */
export function daysSince(value: string | null | undefined): number | null {
  const date = parseLocalDate(value) ?? (value ? new Date(value) : null);
  if (!date || Number.isNaN(date.getTime())) return null;
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((startOfToday.getTime() - startOfDate.getTime()) / 86_400_000);
}

export function todayRo(): string {
  const now = new Date();
  return new Intl.DateTimeFormat('ro-RO', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(now);
}
