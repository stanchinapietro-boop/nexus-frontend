import {quickActions} from "../quickActions";
import {weekSummary,type WeekSummary} from "../planner";
import { useEffect, useState } from "react";
import { House } from "lucide-react";
import { Link } from "react-router-dom";
import { academic, api, eur, fin, type Note, type StudyTask, type Summary } from "../api";
import { events, projects, projectStates, type LifeEvent, type Project } from "../coreRecords";
import DashboardLayout from "../DashboardLayout";
import StatRing from "../StatRing";
import DashboardChart from "./DashboardChart";
import {catalogWidgets,isOpen} from "./CatalogWidgets";
import {recordKinds,type recordNames} from "../pageLayouts";
import {useGridSlot} from "../gridSlots";
import AssistantWidget from "../AssistantWidget";
import WorkspaceSettings from "../WorkspaceSettings";
import InterfaceProfiles from "../InterfaceProfiles";
import TrainingWeekWidget from "../TrainingWeek";
import LifeWidget from "./LifeWidget";
import { widgetRows, type WidgetOptions } from "../widgetOptions";
import InboxForm from "../InboxForm";
import { inboxApi } from "../inboxApi";
import { displayDay, type WidgetId, getClockOptions, getDateOptions, getZoneOptions, usePrefs } from "../prefs";
import { inNextWeek, localDay, schoolEntries, type SchoolEntry } from "../schoolAgenda";
import ActivityFeed from "./ActivityFeed";
import DailyFocus, { type FocusOption } from "./DailyFocus";
import { TodayTasks, useTasks } from "./TodayTasks";

const panel = "rounded-xl border border-line bg-panel p-4 sm:p-5";
const action = "text-sm font-medium text-accent underline-offset-4 hover:underline";
const commandViews: Record<string, Record<string, WidgetId[] | undefined>> = {
  Oggi: { Panoramica: undefined, Priorità: ["focus","tasks","deadlines","insights"], Agenda: ["timeline","upcoming","school","habits","clock"] },
  Settimana: { Scuola: ["school","exams","deadlines","insights","focus"], Progetti: ["projects","goals","history"] },
  Moduli: { Recenti: ["history","notes","chart","capture"], Collegati: ["modules","projects","upcoming","balance","income","spending","health"] },
  Insight: { AI: ["ai"], Suggerimenti: ["focus","deadlines"], Andamento: ["chart","insights","habits","goals"] },
};

function CommandStat({label,value,total,to,action}:{label:string;value:number|null;total:number;to:string;action:string}) {
  return <article className="command-stat bg-panel">
    <small>{label}</small><strong>{value ?? "—"}</strong>
    <StatRing value={value} total={total}/>
    <Link to={to}>{action}</Link>
  </article>;
}

type Data<T> = { value: T } | { error: true } | null;

const recordWidgets=Object.fromEntries(recordKinds.map(kind=>[kind,(options:WidgetOptions)=><LifeWidget kind={kind} options={options}/>])) as
  Record<keyof typeof recordNames,(options:WidgetOptions)=>JSX.Element>;

function CaptureCard() {
  const [saved,setSaved] = useState<number|null>(null);
  return <section className={panel}><h2 className="mb-2 font-semibold">Raccolta rapida</h2>
    <InboxForm key={saved} inline onSave={async (values, token) => {const row=await inboxApi.create(values,token);setSaved(row.id);}}/>
    {saved!==null && <p role="status" className="mt-2 text-sm">Elemento salvato. <Link className={action} to={"/inbox?id="+saved}>Apri in Inbox</Link></p>}
  </section>;
}

function PlannerWeek({today}:{today:string}){
  const [summary,setSummary]=useState<WeekSummary|null>(null),[failed,setFailed]=useState(false);
  useEffect(()=>{let active=true;weekSummary(today).then(v=>{if(active)setSummary(v);}).catch(()=>{if(active)setFailed(true);});return()=>{active=false;};},[today]);
  return <div className={panel}><Link className={action} to="/life?tab=settimana">La settimana nel Planner</Link>
    {summary?<p className="mt-2 text-sm">{summary.weekly_objectives_done} / {summary.weekly_objectives} obiettivi · {summary.habit_completions} abitudini completate · {summary.focus_minutes} min di focus</p>:<p>{failed?"Riepilogo indisponibile.":"Caricamento…"}</p>}</div>;
}

function WeeklyProgress({ tasks, day }: { tasks: StudyTask[]; day: string }) {
  const start = new Date(day + "T12:00:00");
  start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const first = localDay(start), until = localDay(end);
  const week = tasks.filter(t => t.status !== "cancelled" && t.due_date && t.due_date >= first && t.due_date < until);
  if (!week.length) return null;
  const done = week.filter(t => t.done || t.status === "done").length;
  return <div className="my-3"><p className="text-sm">{done} su {week.length} completate tra le attività in scadenza questa settimana</p>
    <progress className="w-full" aria-label="Avanzamento scolastico settimanale" value={done} max={week.length}/></div>;
}

export default function Dashboard({workspaceView=false}:{workspaceView?:boolean}) {
  const prefs = usePrefs();
  const slot = useGridSlot(workspaceView);
  const [now, setNow] = useState(() => new Date());
  const today = displayDay(now, prefs);
  const month = today.slice(0, 7);
  const [view, setView] = useState("Oggi");
  const [filter, setFilter] = useState("Panoramica");
  const [workspacePanel,setWorkspacePanel]=useState<"presets"|"workspace"|null>(null);
  const tick = useTasks();
  const [notes, setNotes] = useState<Data<Note[]>>(null);
  const [school, setSchool] = useState<Data<{ tasks: StudyTask[]; entries: SchoolEntry[] }>>(null);
  const [eventRows, setEvents] = useState<Data<LifeEvent[]>>(null);
  const [projectRows, setProjects] = useState<Data<Project[]>>(null);
  const [finance, setFinance] = useState<Data<Summary>>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    function refresh() { setAttempt(n => n + 1); }
    window.addEventListener("nexus:inbox-updated", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("nexus:inbox-updated", refresh); };
  }, []);
  useEffect(() => {
    let active = true;
    api.listNotes().then(value => { if (active) setNotes({ value }); }).catch(() => { if (active) setNotes({ error: true }); });
    Promise.all([academic.tasks(), academic.exams()]).then(([tasks, exams]) => {
      if (active) setSchool({ value: { tasks, entries: schoolEntries(tasks, exams) } });
    }).catch(() => { if (active) setSchool({ error: true }); });
    events.list().then(value => { if (active) setEvents({ value }); }).catch(() => { if (active) setEvents({ error: true }); });
    projects.list().then(value => { if (active) setProjects({ value }); }).catch(() => { if (active) setProjects({ error: true }); });
    fin.summary(month).then(value => { if (active) setFinance({ value }); }).catch(() => { if (active) setFinance({ error: true }); });
    return () => { active = false; };
  }, [attempt, today, month]);
  const rows = school && "value" in school ? school.value : null;
  const noteRows = notes && "value" in notes ? notes.value : null;
  const balance = finance && "value" in finance ? finance.value : null;
  const personalEvents = eventRows && "value" in eventRows ? eventRows.value : null;
  const upcoming = personalEvents?.filter(e => new Date(e.ends_at || e.starts_at) >= now).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
  const portfolio = projectRows && "value" in projectRows ? projectRows.value : null;
  const nextEvent=upcoming?.find(event=>Date.parse(event.starts_at)>now.getTime());
  const ongoing = portfolio?.filter(p => ["planning", "active", "paused"].includes(p.status));
  const next = inNextWeek(rows?.entries ?? [], new Date(today + "T12:00:00"));
  const retry = <button className={action} onClick={() => setAttempt(n => n + 1)}>Riprova</button>;
  const unavailable = (failed: boolean) => failed ? <p role="alert" className="text-sm">Dati non disponibili. {retry}</p> : <p role="status">Caricamento…</p>;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { ...getZoneOptions(prefs), hour: "2-digit", hourCycle: "h23" }).format(now));
  const openTasks = (rows?.tasks ?? []).filter(isOpen);
  const focus: FocusOption[] = [
    ...(tick.data?.tasks ?? []).map(t => ({ key: "tt-" + t.project_id + "-" + t.id, title: t.title, to: "/tasks", source: "TickTick" })),
    ...openTasks.map(t => ({ key: "school-" + t.id, title: t.title, to: "/academic?sezione=agenda", source: t.course_name || "Academic" })),
    ...(rows?.entries ?? []).filter(e => e.source === "exams" && !e.completed && e.date >= today).map(e => ({ key: e.key, title: e.title, to: "/academic?sezione=exams", source: e.type })),
  ];
  const overdue = openTasks.filter(t => t.due_date && t.due_date < today).length;
  const review = openTasks.filter(task=>task.due_date && task.due_date<=today)
    .sort((a,b)=>a.due_date!.localeCompare(b.due_date!)||a.id-b.id).slice(0,3);
  const nextExam=next.find(entry=>entry.source==="exams" && !entry.completed);
  const suggestions=<section className={panel} aria-label="Suggerimenti dalle scadenze">
    <h2 className="font-semibold">Suggerimenti</h2>
    {!rows?unavailable(Boolean(school)):<>
      {review.map(task=><p key={task.id} className="border-b border-line py-2"><Link className={action} to="/academic?sezione=agenda">{task.title}</Link>
        <small className="block text-mute">{task.due_date===today?"Da chiudere oggi":"Da ripianificare"} · {task.due_date}</small></p>)}
      {nextExam && <p className="py-2"><Link className={action} to="/academic?sezione=exams">{nextExam.title}</Link><small className="block text-mute">Prepara la verifica del {nextExam.date}</small></p>}
      {!review.length && !nextExam && <p className="text-sm text-mute">Nessuna attività aperta in scadenza oggi o in ritardo, né verifiche da preparare nei prossimi sette giorni.</p>}
    </>}
  </section>;
  const dueToday = (rows?.tasks ?? []).filter(t => t.due_date === today && t.status !== "cancelled");
  const schoolWidget = <section className={panel}>
    <header className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-semibold">Scuola nei prossimi 7 giorni</h2><Link className={action} to="/calendar">Apri calendario</Link></header>
    {!rows ? unavailable(Boolean(school)) : next.length === 0 ? <p className="text-mute">Nessuna scadenza scolastica in programma.</p>
      : <ul className="divide-y divide-line">{next.map(entry => <li key={entry.key}><Link className="block py-3 hover:text-accent" to={"/academic?sezione=" + entry.source}>
        <span className="block break-words font-medium">{entry.title}</span><span className="text-sm text-mute">{[entry.date === today ? "Oggi" : new Date(entry.date + "T12:00:00").toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" }), entry.type, entry.course].filter(Boolean).join(" · ")}</span>
      </Link></li>)}</ul>}
  </section>;
  const todayEvents = personalEvents?.filter(event => {
    const start=new Date(event.starts_at);
    const end=event.ends_at?new Date(Math.max(start.getTime(),Date.parse(event.ends_at)-1)):start;
    return displayDay(start,prefs)<=today && displayDay(end,prefs)>=today;
  });
  const eventCount=todayEvents?.length;
  const todayEntries=(rows?.entries??[]).filter(entry=>entry.date===today);
  const future = rows?.entries.filter(entry=>!entry.completed && entry.date>today).length;
  return <div className="nexus-command">
    {!workspaceView && <><header className="nexus-report-header command-hero">
      <div className="command-icon"><House size={19} aria-hidden="true"/></div>
      <div className="command-title"><time dateTime={today} className="command-date">{now.toLocaleDateString("it-IT",getDateOptions(prefs))}</time>
        <h1>{hour < 12 ? "Buongiorno." : hour < 18 ? "Buon pomeriggio." : "Buonasera."}</h1>
        <p>{rows ? openTasks.length ? "Prossima attività · "+([...openTasks].sort((a,b)=>(a.due_date||"9999").localeCompare(b.due_date||"9999"))[0].title) : "Nessuna attività scolastica aperta." : school ? "Attività scolastiche indisponibili." : "Caricamento attività…"}</p>
      </div>
      <dl className="command-totals"><div><dt>Task scuola oggi</dt><dd>{rows ? dueToday.length : "—"}</dd></div>
        <div><dt>Eventi oggi</dt><dd>{eventCount ?? "—"}</dd></div></dl>
    </header>
    {!!prefs.quickActions.length && <nav aria-label="Azioni rapide del workspace" className="flex flex-wrap gap-2">{prefs.quickActions.map(key=>{
      const action=quickActions.find(row=>row.id===key)!;
      return <Link className="rounded-lg border border-line bg-panel px-3 py-2 text-sm hover:border-accent" key={key} to={action.path}>{action.label}</Link>;
    })}</nav>}
    <div className="command-segments" role="group" aria-label="Vista Command Center">{Object.keys(commandViews).map(name=>
      <button key={name} aria-pressed={view===name} onClick={()=>{setView(name);setFilter(Object.keys(commandViews[name])[0]);}}>{name}</button>)}</div></>}
    <DashboardLayout workspaceView={workspaceView} selection={workspaceView?undefined:commandViews[view][filter]} filters={workspaceView?<><h1>Dashboard · {prefs.profiles.find(p=>p.id===prefs.activeProfile)?.name}</h1>
      {([["presets","Layout"],["workspace","Workspace e profili"]] as const).map(([id,label])=><button key={id} aria-expanded={workspacePanel===id}
        onClick={()=>setWorkspacePanel(open=>open===id?null:id)}>{label}</button>)}</>:<div className="flex flex-wrap gap-2" role="group" aria-label="Filtra widget">
      {Object.keys(commandViews[view]).map(name=><button key={name} className="command-filter" aria-pressed={filter===name} onClick={()=>setFilter(name)}>{name}</button>)}</div>}
      summary={workspaceView?(workspacePanel && <section className={panel} aria-label={workspacePanel==="presets"?"Layout della dashboard":"Workspace e profili"}>
        <WorkspaceSettings panel={workspacePanel} slot={slot} key={prefs.activeProfile+workspacePanel+slot}/>{workspacePanel==="workspace" && <InterfaceProfiles/>}</section>):view==="Insight" && filter==="Suggerimenti"?suggestions:view==="Oggi" && filter==="Panoramica" && <div className="command-stats">
        <CommandStat label="Attività scolastiche aperte" value={rows?openTasks.length:null} total={rows?.tasks.filter(t=>t.status!=="cancelled").length??0} to="/academic?sezione=agenda" action="Apri attività"/>
        <CommandStat label="Scadenze future" value={future??null} total={rows?.entries.filter(e=>!e.completed).length??0} to="/calendar" action="Apri calendario"/>
        <CommandStat label="In ritardo" value={rows?overdue:null} total={openTasks.length} to="/academic?sezione=agenda" action="Da recuperare"/>
      </div>} widgets={{
      clock:<section className={panel}><h2 className="font-semibold">Orologio</h2><time className="text-3xl">{now.toLocaleTimeString("it-IT",getClockOptions(prefs))}</time>
        <p className="text-mute">{now.toLocaleDateString("it-IT",getDateOptions(prefs))}</p></section>,
      balance:<section className={panel}><h2 className="font-semibold">Saldo conti</h2>{balance?<p>{balance.accounts.length?eur(balance.balance_cents):"Nessun conto registrato."}</p>:unavailable(Boolean(finance))}</section>,
      income:<section className={panel}><h2 className="font-semibold">Entrate del mese</h2>{balance?<p>{month} · {eur(balance.income_cents)}</p>:unavailable(Boolean(finance))}</section>,
      spending:<section className={panel}><h2 className="font-semibold">Spese per categoria</h2>{!balance?unavailable(Boolean(finance)):!balance.by_category.length?<p>Nessuna spesa registrata nel mese.</p>:
        <ul>{balance.by_category.map(c=><li key={c.category_id??c.name}>{c.name} · {eur(c.cents)}</li>)}</ul>}</section>,
      exams:<section className={panel}><h2 className="font-semibold">Prossimi esami</h2>{!rows?unavailable(Boolean(school)):
        rows.entries.some(e=>e.source==="exams"&&!e.completed&&e.date>=today)?<ul>{rows.entries.filter(e=>e.source==="exams"&&!e.completed&&e.date>=today).slice(0,5)
          .map(e=><li key={e.key}><Link to="/academic?sezione=exams">{e.date} · {e.title}</Link></li>)}</ul>:<p>Nessun esame in programma.</p>}</section>,
      deadlines:<section className={panel}><h2 className="font-semibold">Attività in scadenza</h2>{!rows?unavailable(Boolean(school)):
        next.some(e=>e.source==="agenda")?<ul>{next.filter(e=>e.source==="agenda").slice(0,5).map(e=><li key={e.key}><Link to="/academic?sezione=agenda">{e.date} · {e.title}</Link></li>)}</ul>:<p>Nessuna attività nei prossimi sette giorni.</p>}</section>,
      goals:options=><LifeWidget kind="goals" options={options}/>,habits:options=><LifeWidget kind="habits" options={options}/>,health:options=><LifeWidget kind="health" options={options}/>,
      training:<TrainingWeekWidget volley={false}/>,volley:<TrainingWeekWidget volley/>,
      ...recordWidgets,
      ...catalogWidgets({today,tasks:rows?.tasks??null,entries:rows?.entries??null,events:personalEvents,projects:portfolio,finance:balance,
        missing:source=>unavailable(Boolean({school,events:eventRows,projects:projectRows,finance}[source]))}),
      expenses:<section className={panel}><h2 className="font-semibold">Uscite del mese</h2>{balance?<p>{month} · {eur(balance.expense_cents)}</p>:unavailable(Boolean(finance))}</section>,
      countdown:<section className={panel}><h2 className="font-semibold">Conto alla rovescia</h2>{!upcoming?unavailable(Boolean(eventRows)):
        nextEvent?<p><Link className={action} to={"/calendar?evento="+nextEvent.id}>{nextEvent.title}</Link> · tra {Math.ceil((Date.parse(nextEvent.starts_at)-now.getTime())/60000)} min</p>:<p>Nessun evento futuro.</p>}</section>,
      tasks: <TodayTasks tasks={tick}/>,
      school: schoolWidget,
      focus: <div className="space-y-2"><DailyFocus key={today} day={today} options={focus} partial={!rows || !!tick.error || !tick.status}/><PlannerWeek today={today}/><Link className="text-accent" to="/life">Apri il piano del giorno</Link> · <Link className="text-accent" to="/life?tab=settimana">Settimana</Link></div>,
      capture: <CaptureCard/>,
      notes: options => <section className={panel}><header className="mb-3 flex flex-wrap justify-between gap-2"><h2 className="font-semibold">Note recenti</h2><Link className={action} to="/knowledge">Apri Second Brain</Link></header>
        {!noteRows ? unavailable(Boolean(notes)) : <><p className="text-sm text-mute">Note salvate: {noteRows.length}</p><ul className="divide-y divide-line">{widgetRows(noteRows,options,4).map(note => <li key={note.id}>
          <Link className="block break-words py-2 hover:text-accent" to={"/knowledge?nota=" + note.id}>{note.title}</Link></li>)}</ul></>}
      </section>,
      history: <ActivityFeed/>,
      timeline: <section className={panel}><h2 className="font-semibold">Timeline di oggi</h2>
        {(!todayEvents || !rows) && unavailable(Boolean(!todayEvents && eventRows || !rows && school))}
        {todayEvents?.length===0 && rows && !todayEntries.length && <p className="text-sm text-mute">Nessun evento o scadenza per oggi.</p>}
        <ol className="daily-timeline">{todayEntries.map(entry=><li key={entry.key} data-state={entry.completed?"done":"upcoming"}>
          <span>Scadenza</span><Link to={"/calendar?giorno="+today+"#"+entry.key}>{entry.title}</Link></li>)}
          {todayEvents?.map(event=>{const start=new Date(event.starts_at);
            const state=event.ends_at && Date.parse(event.ends_at)<=now.getTime()?"done":start>now?"upcoming":event.ends_at?"active":"started";
            return <li key={"event-"+event.id} data-state={state}><time dateTime={event.starts_at}>{displayDay(start,prefs)===today?
              start.toLocaleTimeString("it-IT",getClockOptions(prefs)):"In corso"}</time>
              <Link to={"/calendar?evento="+event.id}>{event.title}{state==="active" && <small> · in corso</small>}</Link></li>;})}</ol>
        <Link className={action} to={"/calendar?giorno="+today}>Apri la giornata</Link>
      </section>,
      chart: options => <DashboardChart options={options} today={today}/>,
      upcoming: options => <section className={panel}><div className="flex justify-between gap-2"><h2 className="font-semibold">Prossimi eventi</h2><Link to="/calendar" className={action}>Calendario</Link></div>
        {!upcoming ? unavailable(Boolean(eventRows)) : !upcoming.length ? <p className="mt-2 text-mute">Nessun appuntamento in programma.</p> :
         <ul className="mt-2 divide-y divide-line">{widgetRows(upcoming,options,5).map(e=><li key={e.id}><Link className="block break-words py-2" to={"/calendar?evento="+e.id}>
         {e.title}<span className="block text-sm text-mute">{new Date(e.starts_at).toLocaleString("it-IT",{...getZoneOptions(prefs),dateStyle:"short",timeStyle:"short"})}</span></Link></li>)}</ul>}</section>,
      projects: options => <section className={panel}><div className="flex justify-between gap-2"><h2 className="font-semibold">Progetti in corso</h2><Link to="/projects" className={action}>Tutti i progetti</Link></div>
        {!ongoing ? unavailable(Boolean(projectRows)) : !ongoing.length ? <p className="mt-2 text-mute">Nessun progetto in pianificazione, attivo o in pausa.</p> :
         <ul className="divide-y divide-line">{widgetRows(ongoing,options,4).map(p=><li key={p.id}><Link className="block break-words py-2" to={"/projects?id="+p.id}>
          {p.title}<span className="block text-sm text-mute">{projectStates[p.status]} · {p.progress}% · Aggiornato il {new Date(p.updated_at).toLocaleDateString("it-IT")}</span>
          {p.milestone && <span className="text-sm">{p.milestone}</span>}</Link></li>)}</ul>}</section>,
      ai: <AssistantWidget/>,
      modules: <section className={panel}><h2 className="font-semibold">Panoramica</h2>
        <Link to="/finance" className="mt-3 block text-accent">Finance</Link>{balance ? <p>Saldo {eur(balance.balance_cents)} · Uscite del mese {eur(balance.expense_cents)}</p> : unavailable(Boolean(finance))}
        <Link to="/academic?sezione=agenda" className="mt-3 block text-accent">Academic</Link>{rows ? <p>{openTasks.length} attività aperte · {overdue} in ritardo</p> : unavailable(Boolean(school))}
      </section>,
      insights: <section className={panel}><h2 className="font-semibold">Attività scolastiche in scadenza oggi</h2>{rows ? <p className="mt-2">{dueToday.length ? `${dueToday.filter(t => t.done || t.status === "done").length} completate su ${dueToday.length} in scadenza` : "Nessuna attività scolastica in scadenza oggi."}</p> : unavailable(Boolean(school))}
        {rows && <WeeklyProgress tasks={rows.tasks} day={today}/>}
        <Link className={action} to="/academic?sezione=agenda">Apri agenda</Link></section>
    }}/>
  </div>;
}
