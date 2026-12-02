import { DOCUMENTS, DRIVER_DOCUMENTS } from './types';
import type { AlertSeverity, Driver, FleetAlert, Vehicle } from './types';

/** Compatibil cu utilitarul din renderer, folosit și de procesul principal Electron. */
export function daysUntil(date: string, reference: Date = new Date()): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return Number.POSITIVE_INFINITY;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const target = new Date(year, month - 1, day);
  if (
    target.getFullYear() !== year ||
    target.getMonth() !== month - 1 ||
    target.getDate() !== day
  ) {
    return Number.POSITIVE_INFINITY;
  }
  const today = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

function severityFor(days: number): AlertSeverity {
  if (days < 0) return 'expired';
  if (days === 0) return 'today';
  return 'soon';
}

export function severityLabel(severity: AlertSeverity): string {
  if (severity === 'expired') return 'Expirat';
  if (severity === 'today') return 'Expiră astăzi';
  return 'Atenție';
}

export function describeDays(days: number): string {
  if (!Number.isFinite(days)) return 'Dată invalidă';
  if (days < 0) return `Expirat de ${Math.abs(days)} ${Math.abs(days) === 1 ? 'zi' : 'zile'}`;
  if (days === 0) return 'Expiră astăzi';
  return `Mai rămân ${days} ${days === 1 ? 'zi' : 'zile'}`;
}

/** Construiește lista completă de alerte pentru documente expirate sau < 30 zile. */
export function buildAlerts(vehicles: Vehicle[], drivers: Driver[] = []): FleetAlert[] {
  const alerts: FleetAlert[] = [];

  for (const vehicle of vehicles) {
    for (const document of DOCUMENTS) {
      const expiryDate = vehicle.documents?.[document.key];
      if (!expiryDate) continue;
      const daysRemaining = daysUntil(expiryDate);
      if (!Number.isFinite(daysRemaining) || daysRemaining >= 30) continue;
      alerts.push({
        id: `${vehicle.id}:${document.key}`,
        entityType: 'vehicle',
        entityId: vehicle.id,
        entityLabel: vehicle.plate,
        documentKey: document.key,
        documentLabel: document.label,
        expiryDate,
        daysRemaining,
        severity: severityFor(daysRemaining),
      });
    }
  }

  for (const driver of drivers) {
    for (const document of DRIVER_DOCUMENTS) {
      const expiryDate = driver.documents?.[document.key];
      if (!expiryDate) continue;
      const daysRemaining = daysUntil(expiryDate);
      if (!Number.isFinite(daysRemaining) || daysRemaining >= 30) continue;
      alerts.push({
        id: `${driver.id}:${document.key}`,
        entityType: 'driver',
        entityId: driver.id,
        entityLabel: driver.fullName || 'Șofer',
        documentKey: document.key,
        documentLabel: document.label,
        expiryDate,
        daysRemaining,
        severity: severityFor(daysRemaining),
      });
    }
  }

  return alerts.sort(
    (a, b) => a.daysRemaining - b.daysRemaining || a.entityLabel.localeCompare(b.entityLabel, 'ro'),
  );
}
