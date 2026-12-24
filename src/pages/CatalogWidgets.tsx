import type {ReactNode} from "react";
import {Link} from "react-router-dom";
import {eur,type StudyTask,type Summary} from "../api";
import type {LifeEvent,Project} from "../coreRecords";
import {displayDay,usePrefs,type WidgetId} from "../prefs";
import {quickActions} from "../quickActions";
import type {SchoolEntry} from "../schoolAgenda";
import StatRing from "../StatRing";
import {widgetRows,type WidgetOptions} from "../widgetOptions";
import DashboardChart from "./DashboardChart";

const panel="rounded-xl border border-line bg-panel p-4 sm:p-5";
const link="text-sm font-medium text-accent underline-offset-4 hover:underline";
type Row={id:number|string;title:string;detail:string;to:string;progress?:number};

function Card({title,to,label,children}:{title:string;to:string;label:string;children:ReactNode}) {
  return <section className={panel}><header className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
    <h2 className="font-semibold">{title}</h2><Link className={link} to={to}>{label}</Link></header>{children}</section>;
}

function Rows({rows,options,empty}:{rows:Row[];options:WidgetOptions;empty:string}) {
  const shown=widgetRows(rows,options,5);
  if(!rows.length)return <p className="text-sm text-mute">{empty}</p>;
  if(!shown.length)return <p className="text-sm text-mute">Nessun risultato per il filtro.</p>;
  return <><ul className="divide-y divide-line">{shown.map(row=><li key={row.id} className="py-2">
    <Link className="block break-words hover:text-accent" to={row.to}>{row.title}</Link>
    <small className="text-mute">{row.detail}</small>
    {row.progress!==undefined && <progress className="block h-1.5 w-full accent-accent" aria-label={"Avanzamento "+row.title} value={row.progress} max={100}/>}
  </li>)}</ul>{rows.length>shown.length && <p className="text-xs text-mute">{shown.length} di {rows.length}</p>}</>;
}

export function isOpen(task:StudyTask) {
  return !task.done && task.status!=="done" && task.status!=="cancelled";
}
const byDue=(a:StudyTask,b:StudyTask)=>(a.due_date??"9999").localeCompare(b.due_date??"9999")||a.id-b.id;
function taskRow(task:StudyTask):Row {
  return {id:task.id,title:task.title,to:"/academic?sezione=agenda",
    detail:[task.due_date??"Senza scadenza",task.course_name].filter(Boolean).join(" · ")};
}
export function filterTasks(tasks:StudyTask[],filter:WidgetOptions["taskFilter"],today:string) {
  return tasks.filter(task=>filter==="urgent"?task.urgent:filter==="important"?task.important:
    filter==="today"?task.due_date===today:filter==="high"?task.priority==="high":true);
}

function Matrix({tasks}:{tasks:StudyTask[]}) {
  const areas=[["Agisci",true,true],["Pianifica",true,false],["Delega o riduci",false,true],["Rimanda",false,false]] as const;
  return <div className="grid grid-cols-2 gap-2">{areas.map(([name,important,urgent])=>{
    const rows=tasks.filter(task=>task.important===important && task.urgent===urgent);
    return <div key={name} className="min-w-0 rounded-lg border border-line bg-raised p-2">
      <h3 className="text-sm">{name} · {rows.length}</h3>
      <ul className="text-xs text-mute">{rows.slice(0,3).map(task=><li key={task.id} className="truncate" title={task.title}>{task.title}</li>)}</ul>
    </div>;
  })}</div>;
}

function MonthCalendar({today,events,entries}:{today:string;events:LifeEvent[]|null;entries:SchoolEntry[]|null}) {
  const prefs=usePrefs();
  const [year,month]=today.split("-").map(Number);
  const length=new Date(year,month,0).getDate(), offset=(new Date(year,month-1,1).getDay()+6)%7;
  const marks=new Map<string,number>();
  for(const day of [...(events??[]).map(e=>displayDay(new Date(e.starts_at),prefs)),...(entries??[]).map(e=>e.date)])
    marks.set(day,(marks.get(day)??0)+1);
  return <div className="grid grid-cols-7 gap-1 text-center text-sm">
    {["L","M","M","G","V","S","D"].map((name,i)=><small key={i} aria-hidden="true" className="text-mute">{name}</small>)}
    {Array.from({length},(_,i)=>{
      const day=today.slice(0,8)+String(i+1).padStart(2,"0"), count=marks.get(day)??0;
      return <Link key={day} to={"/calendar?giorno="+day} style={i===0?{gridColumnStart:offset+1}:undefined}
        aria-current={day===today?"date":undefined} aria-label={day+" · "+count+(count===1?" voce":" voci")}
        className={"rounded-md py-1 hover:bg-raised "+(day===today?"border border-accent text-accent":"")}>
        {i+1}<span aria-hidden="true" className={"mx-auto block h-1 w-1 rounded-full "+(count?"bg-accent":"")}/></Link>;
    })}
  </div>;
}

type Source={
  today:string; tasks:StudyTask[]|null; entries:SchoolEntry[]|null; events:LifeEvent[]|null;
  projects:Project[]|null; finance:Summary|null;
  missing:(source:"school"|"events"|"projects"|"finance")=>ReactNode;
};
type Body=(options:WidgetOptions)=>ReactNode;

export function catalogWidgets({today,tasks,entries,events,projects,finance,missing}:Source) {
  const agenda="/academic?sezione=agenda";
  const open=tasks?.filter(isOpen).sort(byDue);
  const school=(title:string,empty:string,pick:(rows:StudyTask[],options:WidgetOptions)=>StudyTask[]):Body=>options=>
    <Card title={title} to={agenda} label="Apri agenda">{open?<Rows rows={pick(open,options).map(taskRow)} options={options} empty={empty}/>:missing("school")}</Card>;
  const tests=(title:string,type:string,empty:string):Body=>options=><Card title={title} to="/academic?sezione=exams" label="Apri verifiche">
    {entries?<Rows options={options} empty={empty} rows={entries.filter(e=>e.type===type && !e.completed && e.date>=today)
      .map(e=>({id:e.key,title:e.title,detail:[e.date,e.course].filter(Boolean).join(" · "),to:"/academic?sezione="+e.source}))}/>:missing("school")}</Card>;
  const active=projects?.filter(p=>["planning","active","paused"].includes(p.status));
  const portfolio=(title:string,empty:string,pick:(rows:Project[])=>Project[],detail:(p:Project)=>string,bar=false):Body=>options=>
    <Card title={title} to="/projects" label="Tutti i progetti">{active?<Rows options={options} empty={empty} rows={pick(active)
      .map(p=>({id:p.id,title:p.title,detail:detail(p),to:"/projects?id="+p.id,progress:bar?p.progress:undefined}))}/>:missing("projects")}</Card>;
  const counted=tasks?.filter(t=>t.status!=="cancelled"), done=counted?.filter(t=>!isOpen(t));
  return {
    accounts:options=><Card title="Saldo per conto" to="/finance/conti" label="Apri conti">{finance?<Rows options={options} empty="Nessun conto registrato."
      rows={finance.accounts.map(a=>({id:a.id,title:a.name,detail:eur(a.balance_cents),to:"/finance/conti"}))}/>:missing("finance")}</Card>,
    cashflow:options=><DashboardChart options={options} today={today} finance/>,
    written:tests("Prossime verifiche","Verifica","Nessuna verifica in programma."),
    oral:tests("Prossime interrogazioni","Interrogazione","Nessuna interrogazione in programma."),
    homework:school("Compiti aperti","Nessun compito aperto.",rows=>rows.filter(t=>t.kind==="homework")),
    pending:school("Prossime attività","Nessuna attività per questa selezione.",(rows,options)=>filterTasks(rows,options.taskFilter,today)),
    overdue:school("Attività in ritardo","Nessuna attività in ritardo.",rows=>rows.filter(t=>t.due_date!==null && t.due_date<today)),
    completed:options=><Card title="Attività completate" to={agenda} label="Apri agenda">{done?<Rows options={options} empty="Nessuna attività completata."
      rows={done.slice().sort((a,b)=>(b.due_date??"").localeCompare(a.due_date??"")||b.id-a.id).map(taskRow)}/>:missing("school")}</Card>,
    matrix:()=><Card title="Matrice di Eisenhower" to="/life?tab=matrice" label="Apri matrice">{open?<Matrix tasks={open}/>:missing("school")}</Card>,
    score:()=><Card title="Percentuale di completamento" to={agenda} label="Apri agenda">{!counted||!done?missing("school"):!counted.length?
      <p className="text-sm text-mute">Nessuna attività scolastica registrata.</p>:<div className="flex items-center gap-3"><div className="w-16 shrink-0"><StatRing value={done.length} total={counted.length}/></div>
        <p><strong className="text-2xl">{Math.round(100*done.length/counted.length)}%</strong><small className="block text-mute">{done.length} di {counted.length} attività</small></p></div>}</Card>,
    milestones:portfolio("Milestone dei progetti","Nessuna milestone nei progetti in corso.",rows=>rows.filter(p=>p.milestone.trim()),p=>p.milestone),
    projectdates:portfolio("Scadenze dei progetti","Nessun progetto in corso con una scadenza.",
      rows=>rows.filter(p=>p.target_date).sort((a,b)=>a.target_date!.localeCompare(b.target_date!)),
      p=>p.target_date!+(p.target_date!<today?" · in ritardo":"")),
    progress:portfolio("Avanzamento progetti","Nessun progetto in corso.",rows=>rows.slice().sort((a,b)=>b.progress-a.progress),p=>p.progress+"%",true),
    quick:()=><QuickLinks/>,
    calendar:()=><Card title="Calendario del mese" to="/calendar" label="Apri calendario">
      {!events && missing("events")}{!entries && missing("school")}<MonthCalendar today={today} events={events} entries={entries}/></Card>,
  } satisfies Partial<Record<WidgetId,Body>>;
}

function QuickLinks() {
  const prefs=usePrefs();
  const chosen=prefs.quickActions.length?quickActions.filter(row=>prefs.quickActions.includes(row.id)):
    quickActions.filter(row=>["new-task","new-event","new-note","new-transaction"].includes(row.id));
  return <Card title="Azioni rapide" to="/settings" label="Scegli azioni"><div className="grid gap-2 sm:grid-cols-2">{chosen.map(row=>
    <Link key={row.id} to={row.path} className="rounded-lg border border-line bg-raised px-3 py-2 text-sm hover:border-accent">{row.label}</Link>)}</div></Card>;
}
