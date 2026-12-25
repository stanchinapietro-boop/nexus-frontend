import { useEffect, useState } from "react";
import { BookOpen, CalendarDays, GraduationCap, Activity, Wallet, FolderKanban, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { eur, req } from "../api";
import { displayDay, usePrefs } from "../prefs";
import { btn, field } from "../planner";
import {ModuleCards,ModuleCard} from "../ModuleCards";
import Productivity from "./Trends";

const measures = [
  { key: "notes", title: "Note create", module: "Second Brain", path: "/knowledge", icon: BookOpen },
  { key: "events", title: "Eventi con inizio nel periodo", module: "Calendario", path: "/calendar", icon: CalendarDays },
  { key: "study", title: "Sessioni di studio completate", module: "Academic", path: "/academic?sezione=study", icon: GraduationCap },
  { key: "workouts", title: "Allenamenti completati", module: "Health & Fitness", path: "/health", icon: Activity },
  { key: "transactions", title: "Movimenti registrati", module: "Finance", path: "/finance/movimenti", icon: Wallet },
  { key: "projects_due", title: "Progetti in scadenza", module: "Project OS", path: "/projects", icon: FolderKanban },
] as const satisfies ReadonlyArray<{key:string;title:string;module:string;path:string;icon:LucideIcon}>;
type Measure = typeof measures[number]["key"];
type Period = { start:string; end:string; projects_completed:number; income_cents:number; expense_cents:number } & Record<Measure,number>;
type WorkoutWeek = {start:string;end:string;planned:number;completed:number};
type Report = {current:Period; previous:Period;workout_weeks:WorkoutWeek[]};

type Pair = {label:string;name:string;values:[number,number]};
function ComparisonBars({pairs,legend}:{pairs:Pair[];legend:[string,string]}) {
  const max = Math.max(1,...pairs.flatMap(pair=>pair.values));
  return <>
    <div className="comparison-bars" role="list">{pairs.map(({label,name,values})=>
      <div key={name} role="listitem" aria-label={name+" · "+legend[0]+" "+values[0]+", "+legend[1]+" "+values[1]}>
        <div className="comparison-pair" aria-hidden="true">{values.map((n,i)=>
          <div key={i} style={{height:(100*n/max)+"%"}}><span>{n}</span></div>)}</div><small>{label}</small>
      </div>)}</div>
    <p className="analytics-legend">{legend.map(label=><span key={label}>{label}</span>)}</p>
  </>;
}

function dateLabel(day:string) {
  return new Intl.DateTimeFormat("it-IT", {day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(day + "T12:00:00Z"));
}

export default function Analytics() {
  const prefs = usePrefs();
  const [days, setDays] = useState("7");
  const [end, setEnd] = useState(() => displayDay(new Date(),prefs));
  const [module, setModule] = useState("");
  const [result, setResult] = useState<Report|null>(null);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const zone = prefs.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  useEffect(() => {
    const controller = new AbortController();
    setResult(null); setError("");
    if (end) {
      req<Report>("/analytics?" + new URLSearchParams({end,days,zone}), {signal:controller.signal})
        .then(report=>{if (!controller.signal.aborted) setResult(report);})
        .catch(err=>{if (!controller.signal.aborted) setError(err.message);});
    }
    return () => controller.abort();
  },[end,days,zone,attempt]);
  return <section className="mx-auto max-w-[920px] space-y-5">
    <header className="nexus-report-header"><span className="command-date">Numeri e andamento</span><h1 className="text-3xl font-semibold">Analytics</h1>
      <p className="mt-2 text-mute">Attività, abitudini e benessere nel tempo, poi il confronto fra i moduli.</p></header>
    <Productivity/>
    <h2 className="pt-2 text-xl font-semibold">Confronto fra moduli</h2>
    <div className="grid gap-3 sm:grid-cols-3">
      <label>Intervallo<select aria-label="Intervallo" className={field} value={days} onChange={e=>setDays(e.target.value)}>
        {[7,30,90].map(d=><option key={d} value={d}>{d} giorni</option>)}</select></label>
      <label>Fino al giorno<input className={field} type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label>
      <label>Modulo<select aria-label="Modulo" className={field} value={module} onChange={e=>setModule(e.target.value)}>
        <option value="">Tutti i moduli</option>{measures.map(m=><option key={m.key} value={m.key}>{m.module}</option>)}</select></label>
    </div>
    {!end ? <p>Seleziona una data di fine.</p> : error ? <div role="alert">{error} <button className={btn} onClick={()=>retry(n=>n+1)}>Riprova</button></div> :
      !result ? <p role="status">Caricamento del confronto…</p> : <>
        <p className="text-sm text-mute">{dateLabel(result.current.start)} – {dateLabel(result.current.end)} · Confronto con {dateLabel(result.previous.start)} – {dateLabel(result.previous.end)} · {zone}</p>
        <ModuleCards group="analytics">
          <ModuleCard id="training-weeks" title="Ultime cinque settimane" filtered={!!module && module!=="workouts"}>
            <article className="analytics-chart bg-panel"><h2 className="font-semibold">Ultime cinque settimane</h2>
              <p className="text-xs text-mute">Allenamenti per settimana fino al {dateLabel(result.current.end)}</p>
              <ComparisonBars legend={["Completati","Pianificati"]} pairs={result.workout_weeks.map(week=>({
                name:dateLabel(week.start)+" – "+dateLabel(week.end),label:week.start.slice(8)+"/"+week.start.slice(5,7),
                values:[week.completed,week.planned]
              }))}/>
            </article>
          </ModuleCard>
          <ModuleCard id="project-completion" title="Completamento progetti" filtered={!!module && module!=="projects_due"}>
            <article className="analytics-chart bg-panel"><h2 className="font-semibold">Completamento progetti</h2>
              <p className="text-xs text-mute">Stato attuale dei progetti con scadenza nel periodo selezionato</p>
              {result.current.projects_due ? <div className="analytics-completion">
                <div className="analytics-ring" style={{backgroundImage:`conic-gradient(rgb(var(--accent)) ${100*result.current.projects_completed/result.current.projects_due}%,rgb(var(--nexus-line)) 0)`}}>
                  <strong>{Math.round(100*result.current.projects_completed/result.current.projects_due)}%</strong></div>
                <p>{result.current.projects_completed} completati su {result.current.projects_due}</p>
              </div>:<p className="py-4 text-mute">Nessun progetto con scadenza nel periodo.</p>}
              <p className="text-sm text-mute">Periodo precedente · {result.previous.projects_completed} completati su {result.previous.projects_due}</p>
            </article>
          </ModuleCard>
          <ModuleCard id="comparison" title="Confronto fra periodi" wide><article className="analytics-chart bg-panel">
            <h2 className="font-semibold">Confronto fra periodi</h2>
            <p className="text-xs text-mute">Record registrati · periodo corrente e precedente</p>
            <ComparisonBars legend={["Corrente","Precedente"]} pairs={measures.filter(m=>!module || m.key===module).map(m=>({
              name:m.module,label:m.module,values:[result.current[m.key],result.previous[m.key]]
            }))}/>
          </article></ModuleCard>
          <ModuleCard id="cash-flow" title="Entrate e uscite" filtered={!!module && module!=="transactions"}>
            <article className="analytics-chart bg-panel"><h2 className="font-semibold">Entrate e uscite</h2>
              <table className="analytics-money"><caption className="sr-only">Importi dei movimenti registrati</caption>
                <thead><tr><th scope="col">Movimenti</th><th scope="col">Corrente</th><th scope="col">Precedente</th></tr></thead>
                <tbody>{([["Entrate","income_cents"],["Uscite","expense_cents"]] as const).map(([label,key])=>
                  <tr key={key}><th scope="row">{label}</th><td>{eur(result.current[key])}</td><td>{eur(result.previous[key])}</td></tr>)}</tbody></table>
          </article></ModuleCard>{measures.map(m=>{
          const current=result.current[m.key], previous=result.previous[m.key], max=Math.max(1,current,previous);
          return <ModuleCard key={m.key} id={m.key.replaceAll("_","-")} title={m.title} filtered={!!module && m.key!==module}><article aria-label={m.title} className="rounded-xl border border-line bg-panel p-5">
            <Link className="inline-flex items-center gap-2 text-sm text-accent" to={m.path}><m.icon size={16}/>{m.module}</Link>
            <h2 className="mt-2 font-semibold">{m.title}</h2><div className="my-3 text-3xl font-semibold">{current}</div>
            <div aria-hidden="true" className="space-y-1">
              <div className="h-1 rounded bg-accent" style={{width:current/max*100+"%"}}/>
              <div className="h-1 rounded bg-mute" style={{width:previous/max*100+"%"}}/>
            </div><p className="mt-2 text-sm text-mute">Periodo precedente: {previous}</p>
            {!current && !previous && <p className="mt-1 text-sm">Nessun record nei due periodi.</p>}
          </article></ModuleCard>;
        })}</ModuleCards>
      </>}
  </section>;
}
