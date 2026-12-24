import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {lifeApi} from "../lifeResources";
import {displayDay,getZoneOptions,usePrefs,widgetNames} from "../prefs";
import {academic,eur,fin2,fin3,req} from "../api";
import {inboxApi,kindLabels,onInboxChange} from "../inboxApi";
import {isVolleySession} from "../TrainingWeek";
import {skills,type Total} from "./VolleyMetrics";
import {notifications} from "../notifications";
import {recordNames} from "../pageLayouts";
import {widgetRows,type WidgetOptions} from "../widgetOptions";

type Kind="goals"|"habits"|"health"|keyof typeof recordNames;
type Row={id:number|string;label:string;detail:string;to?:string;progress?:number};
type Reminder={event_id:number;starts_at:string;checked_at:string;status:string;attempts:number};
const weekdays=["Lun","Mar","Mer","Gio","Ven"];
const source:Record<Kind,{path:string;empty:string;read:(today:string,zone:string)=>Promise<Row[]>}>={
  averages:{path:"/academic?sezione=grades",empty:"Registra un voto per calcolare la media.",read:async()=>
    (await academic.gradeSummary()).filter(c=>c.weighted_average!=null)
      .map(c=>({id:c.course_id,label:c.course_name,detail:c.weighted_average!.toLocaleString("it-IT")+" · media ponderata su "+c.count}))},
  lessons:{path:"/academic?sezione=timetable",empty:"Nessuna lezione nell’orario.",read:async()=>
    (await academic.lessons()).map(l=>({id:l.id,label:l.course_name,detail:[weekdays[l.weekday],l.start_time+"–"+l.end_time,l.room].filter(Boolean).join(" · ")}))},
  budgets:{path:"/finance/budget",empty:"Nessun budget per categoria.",read:async today=>
    (await fin2.budgets(today.slice(0,7))).map(b=>({id:b.id,label:b.category_name,detail:eur(b.spent_cents)+" / "+eur(b.limit_cents),
      progress:b.limit_cents>0?100*b.spent_cents/b.limit_cents:undefined}))},
  recurring:{path:"/finance/ricorrenti",empty:"Nessuna ricorrenza attiva.",read:async()=>
    (await fin3.recurring()).filter(r=>r.active).sort((a,b)=>a.next_day.localeCompare(b.next_day))
      .map(r=>({id:r.id,label:r.note||r.category_name||r.account_name,detail:r.next_day+" · "+eur((r.type==="income"?1:-1)*r.amount_cents)}))},
  inbox:{path:"/inbox",empty:"Inbox in ordine. Aggiungi un’idea dalla raccolta rapida.",read:async()=>
    (await inboxApi.list()).filter(r=>r.status==="new"||r.status==="processing")
      .map(r=>({id:r.id,label:r.title,detail:[kindLabels[r.kind],r.due_date].filter(Boolean).join(" · "),to:"/inbox?id="+r.id}))},
  nextvolley:{path:"/volley",empty:"Nessun allenamento di pallavolo in programma.",read:async today=>
    (await lifeApi.workouts()).filter(w=>!w.completed && w.day>=today && isVolleySession(w))
      .sort((a,b)=>a.day.localeCompare(b.day)||a.id-b.id)
      .map(w=>({id:w.id,label:w.name,detail:[w.day,w.place].filter(Boolean).join(" · "),to:"/volley?allenamento="+w.id}))},
  recentvolley:{path:"/volley",empty:"Nessuna sessione di pallavolo completata.",read:async()=>
    (await lifeApi.workouts()).filter(w=>w.completed && isVolleySession(w))
      .sort((a,b)=>b.day.localeCompare(a.day)||b.id-a.id)
      .map(w=>({id:w.id,label:w.name,detail:w.day+" · "+w.duration_minutes+" min",to:"/volley?allenamento="+w.id}))},
  volleyskills:{path:"/volley",empty:"Nessun tentativo registrato negli ultimi 30 giorni.",read:async today=>{
    const supported=await req<{metrics:boolean}>("/life/volley/capabilities");
    if(!supported.metrics)throw new Error("Metriche Volley non abilitate su questo server.");
    const totals=await req<(Total&{current:boolean})[]>("/life/volley/analysis?days=30&end="+today);
    return totals.filter(t=>t.current&&t.attempts>0).map(t=>({
      id:t.skill,label:skills[t.skill]??t.skill,progress:100*t.successful/t.attempts,
      detail:t.successful+"/"+t.attempts+" · "+(t.successful/t.attempts).toLocaleString("it-IT",{style:"percent",maximumFractionDigits:1})+" · 30 giorni",
    }));
  }},
  runs:{path:"/automations?vista=registro",empty:"Nessun promemoria elaborato.",read:async(_,zone)=>{
    const data=await req<{available:boolean;runs:Reminder[]}>("/automations");
    if(!data.available)throw new Error("Promemoria automatici non disponibili.");
    return data.runs.map(r=>({id:r.event_id+"-"+r.starts_at,label:(r.status==="sent"?"Notifica creata":"Invio fallito")+" · Evento "+r.event_id,
      detail:new Date(r.checked_at).toLocaleString("it-IT",{timeZone:zone})+" · Tentativi "+r.attempts,to:"/calendar?evento="+r.event_id}));
  }},
  courses:{path:"/academic?sezione=courses",empty:"Nessuna materia registrata.",read:async()=>(await academic.courses())
    .map(c=>({id:c.id,label:c.name,detail:c.teacher}))},
  grades:{path:"/academic?sezione=grades",empty:"Nessun voto registrato.",read:async()=>(await academic.grades())
    .sort((a,b)=>b.day.localeCompare(a.day)||b.id-a.id).map(g=>({id:g.id,label:g.course_name,detail:g.value.toLocaleString("it-IT")+" · "+g.day}))},
  study:{path:"/academic?sezione=study",empty:"Nessuna sessione di studio.",read:async(_,zone)=>(await academic.studySessions())
    .sort((a,b)=>Date.parse(b.started_at)-Date.parse(a.started_at)).map(s=>({id:s.id,label:s.course_name||"Studio",detail:Math.floor(s.elapsed_seconds/60)+" min · "+new Date(s.started_at).toLocaleDateString("it-IT",{timeZone:zone})}))},
  savings:{path:"/finance/obiettivi",empty:"Nessun obiettivo di risparmio.",read:async()=>(await fin3.goals())
    .map(g=>({id:g.id,label:g.name,detail:eur(g.saved_cents)+" / "+eur(g.target_cents)}))},
  notices:{path:"/notifications",empty:"Nessuna notifica recente.",read:async()=>(await notifications.list(new URLSearchParams({limit:"50"})))
    .map(n=>({id:n.id,label:n.title,detail:n.message}))},
  goals:{path:"/goals",empty:"Nessun obiettivo attivo.",read:async()=>(await lifeApi.goals()).filter(g=>g.active)
    .map(g=>({id:g.id,label:g.title,detail:g.progress===null?g.category:g.progress+"%",to:"/goals?obiettivo="+g.id}))},
  habits:{path:"/life?tab=abitudini",empty:"Nessuna abitudine prevista oggi.",read:async()=>(await lifeApi.habits()).filter(h=>h.active && h.scheduled_today)
    .map(h=>({id:h.id,label:h.name,detail:h.today_completed?"Completata":"Da completare"}))},
  health:{path:"/health",empty:"Nessun allenamento completato.",read:async()=>(await lifeApi.workouts()).filter(w=>w.completed)
    .sort((a,b)=>b.day.localeCompare(a.day)||b.id-a.id).map(w=>({id:w.id,label:w.name,detail:w.day+" · "+w.duration_minutes+" min",to:"/health?allenamento="+w.id}))},
};

// Coalesce simultaneous copies only. Never cache resolved records across sessions.
const inflight=new Map<string,Promise<Row[]>>();
function readRows(kind:Kind,today:string,zone:string){
  const key=[kind,today,zone].join("|");
  const pending=inflight.get(key);
  if(pending)return pending;
  const request=source[kind].read(today,zone).finally(()=>{if(inflight.get(key)===request)inflight.delete(key);});
  inflight.set(key,request);
  return request;
}

export default function LifeWidget({kind,options}:{kind:Kind;options?:WidgetOptions}){
  const prefs=usePrefs();
  const today=displayDay(new Date(),prefs),zone=getZoneOptions(prefs).timeZone||Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [rows,setRows]=useState<Row[]|null>(null),[error,setError]=useState(""),[attempt,retry]=useState(0);
  useEffect(()=>{
    if(kind==="inbox")return onInboxChange(()=>{inflight.delete([kind,today,zone].join("|"));retry(n=>n+1);});
  },[kind,today,zone]);
  useEffect(()=>{
    let live=true;setRows(null);setError("");
    readRows(kind,today,zone).then(r=>{if(live)setRows(r);}).catch((reason:Error)=>{if(live)setError(reason.message||"Dati indisponibili.");});
    return ()=>{live=false;};
  },[kind,attempt,today,zone]);
  const selected=rows && widgetRows(rows.map(r=>({...r,title:r.label})),options??{},kind==="habits"?rows.length:5);
  return <section className="rounded-xl border border-line bg-panel p-4"><h2 className="font-semibold">{widgetNames[kind]}</h2>
    {error?<p role="alert">{error} <button className="text-accent" onClick={()=>retry(n=>n+1)}>Riprova</button></p>:!rows?<p role="status">Caricamento…</p>:
      !rows.length?<p className="text-mute">{source[kind].empty}</p>:!selected?.length?<p>Nessun risultato per il filtro.</p>:<ul>{selected.map(r=><li className="break-words py-1" key={r.id}>
        {r.to?<Link className="hover:text-accent" to={r.to}>{r.label}</Link>:r.label} <small className="text-mute">{r.detail}</small>
        {r.progress!=null&&<progress className="block h-1.5 w-full accent-accent" aria-label={r.label} value={Math.min(100,r.progress)} max={100}/>}
      </li>)}</ul>}
    <Link className="mt-2 inline-block text-sm text-accent" to={source[kind].path}>Apri modulo</Link></section>;
}
