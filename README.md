# Flota si Soferi

Aplicatie desktop **100% offline-first** pentru managementul flotei: Electron + React + TypeScript + Vite + Tailwind CSS. Interfata complet in limba romana, tema industriala albastru inchis (`#0F172A`) cu portocaliu (`#F97316`).

> Folderul `preview/` contine un proiect web separat si nu a fost modificat.

## Ce este implementat

- **Deschidere directa** — aplicatia porneste fara parola/PIN.
- **Dashboard** cu KPI, alerte prioritare, recomandari pentru azi, rezumatul zilei, notificari Windows locale si copie automata zilnica.
- **Vehicule** — CRUD, statusuri (Activ, In service, Retras), documente, filtre, reinnnoire rapida, jurnal per vehicul.
- **Soferi** — CRUD, statusuri (Activ, In Cursa, Concediu, In service, Retras), documente, alocare vehicul, ADR optional.
- **Jurnal Mentenanta** — interventii, costuri, filtre, totaluri per vehicul.
- **Sarcini de urmarire** — De facut / In lucru / Finalizata, termene, integrare in dashboard si notificari.
- **Jurnal de activitate** — audit local filtrabil, export PDF.
- **Raport lunar** — PDF cu vehicule, soferi, expirari 30/60/90 zile si costuri mentenanta.
- **Exporturi** — Excel (.xlsx) cu 4 foi si PDF-uri locale (alerte, jurnal activitate, raport lunar).
- **Backup & Date HDD** — export/import JSON, memento 7 zile, date demo si reset, compatibil cu backup-uri vechi Cosmos Niga.
- **Notificari Windows locale** — Task Scheduler `FlotaSiSoferi_NotificariZilnice`, proces headless `--notification-daemon`, fara internet.
- **Copie automata zilnica** — Task Scheduler `FlotaSiSoferi_AutoBackup`, ultimele 7 copii in `<userData>/flota-si-soferi/backups`.
- **Verificare baza de date** — indicator „Date verificate / Ultima verificare”, verificare manuala si deschidere locatie `database.json`.
- **Cautare rapida si comenzi** — `Ctrl+K`, comenzi rapide, `F1` contextual, ghid HTML local in `docs/GHID_NAVIGARE.html`.

## Rulare

```bash
npm install
npm run dev                  # Vite + Electron (dezvoltare)
npm run build && npm start   # aplicatia construita, fara server
npm run dist                 # instalator Windows NSIS x64 in release/
```

Instalatorul rezultat este `release/FlotaSiSoferi-Setup-1.0.0.exe`.

## Structura

| Director / fisier | Rol |
| --- | --- |
| `electron/main.ts` | fereastra Electron, IPC, meniuri, Task Scheduler, PDF/Excel, notificari, auto-backup, ghid |
| `electron/preload.ts` | podul `contextBridge` catre renderer |
| `electron/database.ts` | baza JSON schema v6, CRUD, migrari, backup/import, auto-backup, verificare sanatate |
| `electron/excel.ts` | workbook XLSX cu 4 foi |
| `electron/pdf.ts` | HTML pentru rapoarte PDF locale |
| `shared/types.ts` | tipuri comune si contractul API Electron |
| `shared/alerts.ts` | logica de alerte partajata |
| `src/components/` | Dashboard, Vehicles, Drivers, Maintenance, Tasks, Audit, Reports, QuickSearch, Help, BackupMenu etc. |
| `docs/GHID_NAVIGARE.html` | ghid complet de navigare, offline |

## Date locale

- Baza principala: `<userData>/flota-si-soferi/database.json`
- Copii automate: `<userData>/flota-si-soferi/backups/`
- Backup manual: fisier `.json` ales de utilizator; formatul curent este `flota-si-soferi-backup`, iar importul accepta si backup-uri vechi `cosmos-niga-backup`.

## Note de securitate offline

- `contextIsolation` activ, fara `nodeIntegration`.
- Navigare externa blocata.
- Nicio solicitare de retea la runtime pentru functionalitatea aplicatiei.
- Task Scheduler ruleaza doar procese locale Electron cu flag-uri `--notification-daemon` / `--auto-backup-daemon`.
