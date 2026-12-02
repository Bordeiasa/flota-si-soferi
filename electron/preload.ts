import { contextBridge, ipcRenderer } from 'electron';
import type { ElectronAPI } from '../shared/types';

const api: ElectronAPI = {
  getData: () => ipcRenderer.invoke('data:get'),
  createVehicle: (input) => ipcRenderer.invoke('vehicle:create', input),
  updateVehicle: (vehicle) => ipcRenderer.invoke('vehicle:update', vehicle),
  deleteVehicle: (id: string) => ipcRenderer.invoke('vehicle:delete', id),
  createDriver: (input) => ipcRenderer.invoke('driver:create', input),
  updateDriver: (driver) => ipcRenderer.invoke('driver:update', driver),
  deleteDriver: (id: string) => ipcRenderer.invoke('driver:delete', id),
  renewDocument: (input) => ipcRenderer.invoke('renew:document', input),
  createMaintenance: (input) => ipcRenderer.invoke('maintenance:create', input),
  updateMaintenance: (entry) => ipcRenderer.invoke('maintenance:update', entry),
  deleteMaintenance: (id: string) => ipcRenderer.invoke('maintenance:delete', id),
  createTask: (input) => ipcRenderer.invoke('task:create', input),
  updateTask: (task) => ipcRenderer.invoke('task:update', task),
  deleteTask: (id: string) => ipcRenderer.invoke('task:delete', id),
  exportBackup: () => ipcRenderer.invoke('backup:export'),
  importBackup: () => ipcRenderer.invoke('backup:import'),
  loadDemoData: () => ipcRenderer.invoke('demo:load'),
  resetAllData: () => ipcRenderer.invoke('demo:reset'),
  exportExcel: () => ipcRenderer.invoke('excel:export'),
  printAlertsPdf: (alerts) => ipcRenderer.invoke('alerts:pdf', alerts),
  printActivityPdf: () => ipcRenderer.invoke('audit:pdf'),
  printMonthlyPdf: (month: string) => ipcRenderer.invoke('report:monthlyPdf', month),
  getDatabasePath: () => ipcRenderer.invoke('app:dbPath'),
  revealDatabase: () => ipcRenderer.invoke('app:revealDb'),
  getHelpGuidePath: () => ipcRenderer.invoke('help:guidePath'),
  openHelpGuide: () => ipcRenderer.invoke('help:openGuide'),
  showAlertNotifications: () => ipcRenderer.invoke('notifications:showAlerts'),
  getNotificationSettings: () => ipcRenderer.invoke('notifications:status'),
  setDailyNotifications: (enabled: boolean, time: string) =>
    ipcRenderer.invoke('notifications:setDaily', enabled, time),
  setAutoBackup: (enabled: boolean, time: string) =>
    ipcRenderer.invoke('system:setAutoBackup', enabled, time),
  runAutoBackupNow: () => ipcRenderer.invoke('system:autoBackupNow'),
  checkDatabaseHealth: () => ipcRenderer.invoke('system:health'),
  reportView: (view: string) => ipcRenderer.invoke('app:reportView', view),
  onNavigateHelp: (callback: (context: string) => void) => {
    const listener = (_event: unknown, context: string) => callback(context);
    ipcRenderer.on('menu:open-help', listener);
    return () => ipcRenderer.removeListener('menu:open-help', listener);
  },
  onNavigateDashboard: (callback: () => void) => {
    const listener = () => callback();
    ipcRenderer.on('menu:open-dashboard', listener);
    return () => ipcRenderer.removeListener('menu:open-dashboard', listener);
  },
};

contextBridge.exposeInMainWorld('electronAPI', api);
