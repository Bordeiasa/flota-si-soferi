import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  CircleHelp,
  ClipboardList,
  Database,
  ExternalLink,
  FileBarChart2,
  FileDown,
  FileSpreadsheet,
  FolderOpen,
  History,
  Info,
  Keyboard,
  LayoutDashboard,
  Lightbulb,
  ListChecks,

  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
  TriangleAlert,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { HelpGuideResult } from '../../shared/types';
import type { View } from './Layout';

interface HelpProps {
  onNavigate: (view: View) => void;
  /** Secțiunea din care a fost apăsat F1 sau meniul Ajutor. */
  context?: string;
}

const VIEW_LABELS: Record<View, string> = {
  dashboard: 'Panou de Control',
  vehicule: 'Vehicule',
  soferi: 'Șoferi',
  mentenanta: 'Jurnal Mentenanță',
  sarcini: 'Sarcini de Urmărire',
  audit: 'Jurnal de Activitate',
  rapoarte: 'Rapoarte Lunare',
  ajutor: 'Ajutor & Ghid Utilizare',
};

const CONTEXT_TIPS: Record<View, string> = {
  dashboard: 'Verificați alertele prioritare, rezumatul zilei și comutatoarele pentru notificări și copie automată.',
  vehicule: 'Filtrați după tip și status (Activ, În service, Retras) și folosiți „Reînnoiește Act” pentru documente.',
  soferi: 'Filtrați după status, atribuiți vehiculul și reînnoiți documentele șoferului direct din tabel.',
  mentenanta: 'Adăugați intervenții cu dată, cost și kilometraj; costul total se calculează automat.',
  sarcini: 'Creați sarcini cu dată limită și status, apoi bifați-le când sunt finalizate.',
  audit: 'Filtrați istoricul pe categorii și exportați jurnalul complet în PDF.',
  rapoarte: 'Alegeți luna și generați PDF-ul cu vehicule, șoferi, expirări 30/60/90 zile și costuri.',
  ajutor: 'Consultați pașii de mai jos sau deschideți ghidul HTML complet, pas cu pas.',
};

interface StepProps {
  number: number;
  title: string;
  children: ReactNode;
}

function Step({ number, title, children }: StepProps) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/15 text-[11px] font-bold text-brand ring-1 ring-brand/25">
        {number}
      </span>
      <div>
        <p className="text-sm font-semibold text-slate-100">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{children}</p>
      </div>
    </li>
  );
}

interface ModuleCardProps {
  icon: ReactNode;
  label: string;
  description: string;
  onClick: () => void;
}

function ModuleCard({ icon, label, description, onClick }: ModuleCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-start gap-3 rounded-lg border border-navy-700 bg-navy-850 p-4 text-left transition hover:border-brand/40 hover:bg-navy-800"
    >
      <span className="mt-0.5 text-brand">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-slate-100">{label}</span>
          <ArrowRight size={14} className="text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-brand" />
        </span>
        <span className="mt-1 block text-[11px] leading-relaxed text-slate-400">{description}</span>
      </span>
    </button>
  );
}

interface FaqProps {
  question: string;
  answer: string;
}

function Faq({ question, answer }: FaqProps) {
  return (
    <div className="border-b border-navy-800 py-3 last:border-b-0">
      <p className="flex items-start gap-2 text-sm font-semibold text-slate-100">
        <CircleHelp size={15} className="mt-0.5 shrink-0 text-brand" />
        {question}
      </p>
      <p className="ml-[23px] mt-1 text-xs leading-relaxed text-slate-400">{answer}</p>
    </div>
  );
}

export default function Help({ onNavigate, context = 'dashboard' }: HelpProps) {
  const activeView: View = (context in VIEW_LABELS ? context : 'dashboard') as View;
  const [guidePath, setGuidePath] = useState('');
  const [guideResult, setGuideResult] = useState<HelpGuideResult | null>(null);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    let active = true;
    const fallback = 'docs/GHID_NAVIGARE.html';
    if (typeof window.electronAPI?.getHelpGuidePath !== 'function') {
      setGuidePath(fallback);
      return () => {
        active = false;
      };
    }
    try {
      Promise.resolve(window.electronAPI.getHelpGuidePath())
        .then((path) => {
          if (active) setGuidePath(path || fallback);
        })
        .catch(() => {
          if (active) setGuidePath(fallback);
        });
    } catch {
      setGuidePath(fallback);
    }
    return () => {
      active = false;
    };
  }, []);

  async function handleOpenGuide() {
    if (typeof window.electronAPI?.openHelpGuide !== 'function') {
      setGuideResult({
        ok: false,
        filePath: guidePath,
        error: 'Această versiune a aplicației nu include deschiderea ghidului. Actualizați la ultima versiune.',
      });
      return;
    }
    setOpening(true);
    setGuideResult(null);
    try {
      setGuideResult(await window.electronAPI.openHelpGuide());
    } catch (reason) {
      setGuideResult({
        ok: false,
        filePath: guidePath,
        error: reason instanceof Error ? reason.message : String(reason),
      });
    } finally {
      setOpening(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-6">
      <section className="panel p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand ring-1 ring-brand/25">
            <BookOpen size={24} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Bine ați venit în Ajutor</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-400">
              Această aplicație vă ajută să țineți sub control documentele flotei și ale șoferilor,
              expirările și intervențiile de mentenanță. Toate datele sunt salvate local, pe
              calculatorul dumneavoastră. Mai jos găsiți pașii esențiali, iar ghidul complet pas cu
              pas se deschide cu un clic.
            </p>
          </div>
        </div>
      </section>

      <section className="panel flex flex-col gap-3 border-brand/25 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand ring-1 ring-brand/20">
            <Search size={17} />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand">Ajutor contextual · F1</p>
            <p className="mt-1 text-sm font-semibold text-slate-100">{VIEW_LABELS[activeView]}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">{CONTEXT_TIPS[activeView]}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate(activeView === 'ajutor' ? 'dashboard' : activeView)}
          className="btn-secondary shrink-0 self-start"
        >
          Înapoi la {VIEW_LABELS[activeView === 'ajutor' ? 'dashboard' : activeView]}
        </button>
      </section>

      <section className="rounded-xl border border-brand/30 bg-gradient-to-r from-brand/10 to-transparent p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-brand">
              <ListChecks size={14} /> Ghid complet
            </p>
            <h3 className="mt-2 text-base font-bold text-white">Cum navighezi în aplicație — pas cu pas</h3>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-400">
              Fișierul <span className="font-mono text-slate-300">GHID_NAVIGARE.html</span> din
              folderul <span className="font-mono text-slate-300">docs</span> conține instrucțiunile
              complete, ilustrate pas cu pas, pentru fiecare ecran și operațiune.
            </p>
            <p className="mt-2 flex items-center gap-1.5 break-all text-[10px] text-slate-500" title={guidePath}>
              <FolderOpen size={12} className="shrink-0" />
              {guidePath || 'Se determină calea fișierului…'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleOpenGuide()}
            disabled={opening}
            className="btn-primary shrink-0 self-start disabled:opacity-60"
          >
            {opening ? 'Se deschide…' : 'Deschide ghidul'}
            <ExternalLink size={15} />
          </button>
        </div>
        {guideResult && (
          <p
            className={`mt-4 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
              guideResult.ok
                ? 'border-emerald-500/25 bg-emerald-500/5 text-emerald-300'
                : 'border-red-500/25 bg-red-500/5 text-red-300'
            }`}
          >
            {guideResult.ok ? <ShieldCheck size={14} className="mt-0.5 shrink-0" /> : <TriangleAlert size={14} className="mt-0.5 shrink-0" />}
            <span className="break-all">
              {guideResult.ok
                ? `Ghidul a fost deschis: ${guideResult.filePath}`
                : `Nu s-a putut deschide ghidul: ${guideResult.error ?? 'eroare necunoscută'}`}
            </span>
          </p>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="panel p-6">
          <h3 className="flex items-center gap-2 text-base font-bold text-white">
            <ClipboardList size={18} className="text-brand" /> Prima pornire
          </h3>
          <ol className="mt-4 space-y-4">
            <Step number={1} title="Deschideti aplicatia">
              Aplicatia se deschide direct, fara parola de pornire. Datele raman salvate local, pe calculatorul
              dumneavoastra.
            </Step>
            <Step number={2} title="Incarcati datele demonstrative (optional)">
              Din meniul „Backup &amp; Date HDD” → „Date Demo &amp; Testare” puteti incarca vehicule, soferi,
              interventii si sarcini de test, cu alerte activate imediat.
            </Step>
            <Step number={3} title="Introduceti datele reale">
              In „Vehicule” si „Soferi” adaugati inregistrarile dumneavoastra. Cand terminati testele,
              folositi „Goleste Toate Datele (Reset)”.
            </Step>
          </ol>
        </section>

        <section className="panel p-6">
          <h3 className="flex items-center gap-2 text-base font-bold text-white">
            <LayoutDashboard size={18} className="text-brand" /> Navigare în aplicație
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Meniul din stânga conține toate ecranele. Faceți clic pe un modul pentru a-l deschide:
          </p>
          <div className="mt-4 grid gap-2.5">
            <ModuleCard
              icon={<LayoutDashboard size={17} />}
              label="Dashboard"
              description="Indicatori, alerte prioritare și raport PDF."
              onClick={() => onNavigate('dashboard')}
            />
            <ModuleCard
              icon={<Truck size={17} />}
              label="Vehicule"
              description="Flota, actele și jurnalul per vehicul."
              onClick={() => onNavigate('vehicule')}
            />
            <ModuleCard
              icon={<Users size={17} />}
              label="Șoferi"
              description="Personalul, actele și vehiculul alocat."
              onClick={() => onNavigate('soferi')}
            />
            <ModuleCard
              icon={<Wrench size={17} />}
              label="Jurnal Mentenanță"
              description="Intervenții, costuri și filtre."
              onClick={() => onNavigate('mentenanta')}
            />
            <ModuleCard
              icon={<ClipboardList size={17} />}
              label="Sarcini de Urmărire"
              description="Termene, status și sarcini întârziate."
              onClick={() => onNavigate('sarcini')}
            />
            <ModuleCard
              icon={<History size={17} />}
              label="Jurnal de Activitate"
              description="Istoric filtrabil și export PDF."
              onClick={() => onNavigate('audit')}
            />
            <ModuleCard
              icon={<FileBarChart2 size={17} />}
              label="Raport Lunar"
              description="Expirări 30/60/90 zile și costuri."
              onClick={() => onNavigate('rapoarte')}
            />
          </div>
        </section>
      </div>

      <section className="panel p-6">
        <h3 className="flex items-center gap-2 text-base font-bold text-white">
          <Lightbulb size={18} className="text-brand" /> Funcții esențiale
        </h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: <TriangleAlert size={17} />, title: 'Alerte expirări', text: 'Dashboardul arată documentele expirate, expirate azi și pe cele care expiră în sub 30 de zile.' },
            { icon: <Lightbulb size={17} />, title: 'Recomandări pentru azi', text: 'Primul panou de pe Dashboard transformă alertele și sarcinile întârziate în acțiuni: „Creează sarcina”, „Reînnoiește acum” sau activarea notificărilor/copiei automate. Panourile se pliază independent prin săgeata din antet.' },
            { icon: <Bell size={17} />, title: 'Notificări Windows', text: 'Pe Dashboard, comutatorul „Activează notificările” programează un rezumat zilnic în Windows, chiar și când aplicația este închisă. Starea ACTIVĂ / DEZACTIVATĂ este afișată permanent, iar ora se poate schimba. Când este dezactivat, nu se mai trimite nicio notificare. Totul rămâne pe calculator; nu se folosește internetul.' },
            { icon: <Database size={17} />, title: 'Copie automată zilnică', text: 'Tot pe Dashboard: activați copia automată, alegeți ora și vedeți „Ultima copie: …”. Se păstrează ultimele 7 copii în folderul backups, fără internet.' },
            { icon: <ClipboardList size={17} />, title: 'Sarcini și rezumatul zilei', text: 'Secțiunea „Sarcini” permite stabilirea unei date limită și a statusului (De făcut, În lucru, Finalizată). Sarcinile deschise și cele întârziate apar și pe Dashboard și în notificarea zilnică.' },
            { icon: <RotateCcw size={17} />, title: 'Reînnoiește act', text: 'Buton pe fiecare rând: alege documentul și noua dată de expirare. Alertelor li se actualizează imediat.' },
            { icon: <FileSpreadsheet size={17} />, title: 'Export Excel', text: 'Butonul „Exportă în Excel” din header salvează 4 foi: flotă, șoferi, mentenanță și alerte.' },
            { icon: <Printer size={17} />, title: 'Raport PDF', text: 'Pe Dashboard, „Printează / Salvează PDF Alerte” creează un raport A4 cu alerte active.' },
            { icon: <FileBarChart2 size={17} />, title: 'Raport lunar PDF', text: 'Secțiunea „Raport Lunar” conține vehiculele, șoferii, expirările în 30/60/90 de zile și costurile de mentenanță din luna aleasă.' },
            { icon: <History size={17} />, title: 'Jurnal de activitate', text: 'Modificările importante sunt înregistrate automat. Filtrați pe categorie, căutați și exportați întregul jurnal în PDF.' },
            { icon: <Keyboard size={17} />, title: 'Scurtături și F1 contextual', text: 'Ctrl+K deschide căutarea rapidă; F1 deschide Ajutorul direct la secțiunea curentă. Comenzi rapide: D dashboard, N vehicule, Ș șoferi, M mentenanță, T sarcini, J jurnal, R rapoarte, A ajutor.' },
            { icon: <Truck size={17} />, title: 'Statusuri flotă', text: 'Vehiculele au status Activ, În service sau Retras; șoferii au și În Cursă, Concediu, În service și Retras. Filtrați direct în tabel.' },
            { icon: <FileDown size={17} />, title: 'Backup pe HDD / USB', text: 'Meniu „Backup & Date HDD”: exportă și restaurează un fișier JSON. Faceți o copie la fiecare 7 zile.' },
            { icon: <Database size={17} />, title: 'Bază de date locală', text: 'Calea fișierului database.json este afișată în stânga jos; toate modificările se salvează automat.' },
          ].map((item) => (
            <div key={item.title} className="rounded-lg border border-navy-700/70 bg-navy-850 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <span className="text-brand">{item.icon}</span>
                {item.title}
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="panel p-6">
          <h3 className="flex items-center gap-2 text-base font-bold text-white">
            <Info size={18} className="text-brand" /> Întrebări frecvente
          </h3>
          <div className="mt-3">
            <Faq
              question="Aplicatia cere parola la pornire?"
              answer="Nu. Versiunea curenta se deschide direct. Datele raman salvate local in fisierul database.json, iar backup-ul exportat poate fi folosit pentru restaurare pe acelasi PC sau pe alt calculator."
            />
            <Faq
              question="Datele mele ajung pe internet?"
              answer="Nu. Aplicația nu are nicio conexiune la internet; totul se petrece local, în fișierul JSON din folderul utilizatorului."
            />
            <Faq
              question="Cum opresc notificările zilnice?"
              answer="Pe Dashboard apăsați „Dezactivează notificările”. Comutatorul trece pe DEZACTIVATĂ, sarcina Windows este ștearsă și nu se mai afișează niciun rezumat."
            />
            <Faq
              question="Cum găsesc rapid un vehicul sau un șofer?"
              answer="Apăsați Ctrl+K, scrieți numărul de înmatriculare, numele, sarcina sau intervenția și apăsați Enter. Se deschide secțiunea potrivită cu termenul deja căutat."
            />
            <Faq
              question="Ce face F1?"
              answer="Deschide Ajutorul contextual pentru ecranul pe care vă aflați. Același lucru îl face și meniul nativ Ajutor → Deschide secțiunea Ajutor."
            />
            <Faq
              question="Cum verific integritatea bazei de date?"
              answer="În stânga jos, sub „Bază de date locală”, apare „Date verificate / Ultima verificare”. Apăsați pe acel indicator pentru o verificare nouă; „Deschide locația” selectează database.json în Explorer."
            />
            <Faq
              question="Pot folosi aplicația pe alt calculator?"
              answer="Da. Exportați o copie de siguranță (.json) din meniul Backup, transferați fișierul pe celălalt calculator și restaurați-l de acolo."
            />
            <Faq
              question="Ce fac daca am incarcat datele de test?"
              answer="Din „Date Demo & Testare” alegeti „Goleste Toate Datele (Reset)”. Confirmati si baza ramane goala; jurnalul de activitate este pastrat."
            />
          </div>
        </section>

        <section className="panel p-6">
          <h3 className="flex items-center gap-2 text-base font-bold text-white">
            <ShieldCheck size={18} className="text-brand" /> Siguranța datelor
          </h3>
          <ul className="mt-4 space-y-3 text-xs leading-relaxed text-slate-400">
            <li className="flex gap-2">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-400" />
              Aplicatia ruleaza 100% local, fara internet. Datele dumneavoastra raman pe HDD-ul calculatorului.
            </li>
            <li className="flex gap-2">
              <Database size={15} className="mt-0.5 shrink-0 text-emerald-400" />
              Fișierul <span className="font-mono text-slate-300">database.json</span> este scris atomic: o copie temporară este redenumită după salvare.
            </li>
            <li className="flex gap-2">
              <FileDown size={15} className="mt-0.5 shrink-0 text-emerald-400" />
              Faceți periodic o copie de siguranță pe HDD sau stick USB; aplicația vă reamintește după 7 zile.
            </li>
            <li className="flex gap-2">
              <Database size={15} className="mt-0.5 shrink-0 text-emerald-400" />
              Copia automată zilnică păstrează ultimele 7 fișiere în folderul <span className="font-mono text-slate-300">backups</span>, separat de fișierul principal.
            </li>
            <li className="flex gap-2">
              <TriangleAlert size={15} className="mt-0.5 shrink-0 text-amber-400" />
              Operațiile de restaurare, încărcare demo și reset înlocuiesc datele curente — verificați întâi copia de siguranță.
            </li>
          </ul>
          <div className="mt-5 rounded-lg border border-navy-700 bg-navy-850 p-3 text-[11px] text-slate-500">
            Flota si Soferi · versiunea 1.0.0 · ghidul complet se afla in folderul
            <span className="font-mono text-slate-400"> docs/</span> al aplicatiei.
          </div>
        </section>
      </div>
    </div>
  );
}
