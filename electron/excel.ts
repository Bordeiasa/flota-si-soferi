import * as XLSX from 'xlsx';
import { buildAlerts, describeDays, severityLabel } from '../shared/alerts';
import {
  DOCUMENTS,
  DRIVER_DOCUMENTS,
  type AppData,
  type FleetAlert,
  type MaintenanceEntry,
} from '../shared/types';

type Row = (string | number | null)[];

const HEADER_STYLE = {
  font: { bold: true, sz: 11, color: { rgb: 'FFFFFF' } },
  fill: { fgColor: { rgb: '0F172A' } },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: { bottom: { style: 'thin', color: { rgb: 'F97316' } } },
};

const TITLE_STYLE = {
  font: { bold: true, sz: 14, color: { rgb: 'F97316' } },
  alignment: { horizontal: 'left', vertical: 'center' },
};

const MONEY_FORMAT = '#,##0.00 "RON"';

function columnName(index: number): string {
  let result = '';
  let value = index;
  while (value > 0) {
    value -= 1;
    result = String.fromCharCode(65 + (value % 26)) + result;
    value = Math.floor(value / 26);
  }
  return result;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return 'N/A';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return 'N/A';
  return `${match[3]}.${match[2]}.${match[1]}`;
}

function totalForVehicle(maintenance: MaintenanceEntry[], vehicleId: string): number {
  return maintenance
    .filter((entry) => entry.vehicleId === vehicleId)
    .reduce((sum, entry) => sum + entry.cost, 0);
}

function setCellStyle(worksheet: XLSX.WorkSheet, address: string, style: unknown): void {
  const cell = worksheet[address] as XLSX.CellObject | undefined;
  if (cell) {
    (cell as XLSX.CellObject & { s?: unknown }).s = style;
  }
}

function buildSheet(
  title: string,
  headers: string[],
  rows: Row[],
  widths: number[],
  moneyColumns: number[] = [],
): XLSX.WorkSheet {
  const data: Row[] = [[title], [], headers, ...rows];
  const worksheet = XLSX.utils.aoa_to_sheet(data, { cellDates: false });
  const headerRow = 3;
  const firstDataRow = 4;
  const lastRow = Math.max(firstDataRow, firstDataRow + rows.length - 1);

  worksheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(0, headers.length - 1) } },
  ];
  worksheet['!cols'] = widths.map((width) => ({ wch: width }));
  worksheet['!rows'] = [{ hpt: 30 }, { hpt: 8 }, { hpt: 34 }];
  worksheet['!autofilter'] = {
    ref: `A${headerRow}:${columnName(headers.length)}${lastRow}`,
  };

  setCellStyle(worksheet, 'A1', TITLE_STYLE);
  for (let column = 1; column <= headers.length; column += 1) {
    setCellStyle(worksheet, `${columnName(column)}${headerRow}`, HEADER_STYLE);
  }
  for (const column of moneyColumns) {
    for (let row = firstDataRow; row <= lastRow; row += 1) {
      const address = `${columnName(column)}${row}`;
      const cell = worksheet[address] as XLSX.CellObject | undefined;
      if (cell && typeof cell.v === 'number') {
        cell.z = MONEY_FORMAT;
      }
    }
  }

  return worksheet;
}

function fleetSheet(data: AppData): XLSX.WorkSheet {
  const headers = [
    'Nr. înmatriculare',
    'Tip',
    'Marcă / Model',
    'Kilometraj',
    ...DOCUMENTS.map((document) => document.label),
    'Cost Mentenanță (RON)',
  ];
  const rows: Row[] = data.vehicles.map((vehicle) => [
    vehicle.plate,
    vehicle.type,
    vehicle.model,
    vehicle.mileage,
    ...DOCUMENTS.map((document) => formatDate(vehicle.documents?.[document.key])),
    totalForVehicle(data.maintenance, vehicle.id),
  ]);
  return buildSheet(
    'FLOTA SI SOFERI · Flota & Expirari',
    headers,
    rows,
    [20, 16, 28, 14, 13, 13, 13, 13, 18, 13, 24, 12, 22],
    [headers.length],
  );
}

function driversSheet(data: AppData): XLSX.WorkSheet {
  const headers = [
    'Nume complet',
    'Telefon',
    'Camion alocat',
    'Status',
    ...DRIVER_DOCUMENTS.map((document) => document.label),
  ];
  const vehicleById = new Map(data.vehicles.map((vehicle) => [vehicle.id, vehicle.plate]));
  const rows: Row[] = data.drivers.map((driver) => [
    driver.fullName,
    driver.phone,
    driver.assignedVehicleId ? vehicleById.get(driver.assignedVehicleId) ?? 'Vehicul șters' : '—',
    driver.status,
    ...DRIVER_DOCUMENTS.map((document) => formatDate(driver.documents?.[document.key])),
  ]);
  return buildSheet(
    'FLOTA SI SOFERI · Soferi & Acte',
    headers,
    rows,
    [28, 16, 18, 14, 18, 26, 18, 16, 18, 18, 22],
  );
}

function maintenanceSheet(data: AppData): XLSX.WorkSheet {
  const headers = [
    'Vehicul',
    'Data',
    'Tip Intervenție',
    'Kilometraj',
    'Service / Atelier',
    'Cost (RON)',
    'Observații',
  ];
  const vehicleById = new Map(data.vehicles.map((vehicle) => [vehicle.id, vehicle.plate]));
  const sorted = [...data.maintenance].sort((a, b) => b.date.localeCompare(a.date));
  const rows: Row[] = sorted.map((entry) => [
    vehicleById.get(entry.vehicleId) ?? 'Vehicul șters',
    formatDate(entry.date),
    entry.type,
    entry.mileage,
    entry.service,
    entry.cost,
    entry.notes,
  ]);
  const total = data.maintenance.reduce((sum, entry) => sum + entry.cost, 0);
  rows.push(['TOTAL GENERAL', null, null, null, null, total, null]);
  return buildSheet(
    'FLOTA SI SOFERI · Jurnal Mentenanta',
    headers,
    rows,
    [20, 14, 24, 14, 28, 16, 48],
    [6],
  );
}

function alertsSheet(alerts: FleetAlert[]): XLSX.WorkSheet {
  const headers = [
    'Entitate',
    'Tip',
    'Document',
    'Data expirării',
    'Zile rămase',
    'Stare',
    'Recomandare',
  ];
  const rows: Row[] = alerts.map((alert) => [
    alert.entityLabel,
    alert.entityType === 'vehicle' ? 'Vehicul' : 'Șofer',
    alert.documentLabel,
    formatDate(alert.expiryDate),
    alert.daysRemaining,
    severityLabel(alert.severity),
    describeDays(alert.daysRemaining),
  ]);
  if (rows.length === 0) {
    rows.push(['Nicio alertă activă', null, null, null, null, null, null]);
  }
  return buildSheet(
    'FLOTA SI SOFERI · Alerte Active',
    headers,
    rows,
    [28, 12, 26, 16, 14, 16, 26],
  );
}

/** Generează un workbook XLSX cu 4 foi, complet local, fără nicio solicitare de rețea. */
export function buildWorkbook(data: AppData): Buffer {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, fleetSheet(data), 'Flotă & Expirări');
  XLSX.utils.book_append_sheet(workbook, driversSheet(data), 'Șoferi & Acte');
  XLSX.utils.book_append_sheet(workbook, maintenanceSheet(data), 'Jurnal Mentenanță');
  XLSX.utils.book_append_sheet(workbook, alertsSheet(buildAlerts(data.vehicles, data.drivers)), 'Alerte Active');

  workbook.Props = {
    Title: 'Flota si Soferi — Flota, Soferi si Mentenanta',
    Author: 'Flota si Soferi (offline)',
    Comments: 'Export local generat de aplicatia Flota si Soferi',
  };
  workbook.Workbook = {
    ...workbook.Workbook,
    Views: [{ RTL: false }],
  };

  return XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer', compression: true }) as Buffer;
}
