import type { MaintenanceEntry } from '../../shared/types';

export function formatRon(value: number): string {
  return new Intl.NumberFormat('ro-RO', {
    style: 'currency',
    currency: 'RON',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function maintenanceForVehicle(entries: MaintenanceEntry[], vehicleId: string): MaintenanceEntry[] {
  return entries
    .filter((entry) => entry.vehicleId === vehicleId)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function maintenanceTotal(entries: MaintenanceEntry[]): number {
  return entries.reduce((sum, entry) => sum + entry.cost, 0);
}
