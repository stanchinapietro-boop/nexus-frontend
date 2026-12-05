import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {lifeApi} from "../lifeResources";
import {widgetNames} from "../prefs";
import {academic,eur,fin3} from "../api";
import {notifications} from "../notifications";
import {recordNames} from "../pageLayouts";
import {widgetRows,type WidgetOptions} from "../widgetOptions";

type Kind="goals"|"habits"|"health"|keyof typeof recordNames;
type Row={id:number;label:string;detail:string};
const source:Record<Kind,{path:string;empty:string;read:()=>Promise<Row[]>}>={
  courses:{path:"/academic?sezione=courses",empty:"Nessuna materia registrata.",read:async()=>(await academic.courses())
    .map(c=>({id:c.id,label:c.name,detail:c.teacher}))},
  grades:{path:"/academic?sezione=grades",empty:"Nessun voto registrato.",read:async()=>(await academic.grades())
    .sort((a,b)=>b.day.localeCompare(a.day)||b.id-a.id).map(g=>({id:g.id,label:g.course_name,detail:g.value.toLocaleString("it-IT")+" · "+g.day}))},
  study:{path:"/academic?sezione=study",empty:"Nessuna sessione di studio.",read:async()=>(await academic.studySessions())
    .sort((a,b)=>Date.parse(b.started_at)-Date.parse(a.started_at)).map(s=>({id:s.id,label:s.course_name||"Studio",detail:Math.floor(s.elapsed_seconds/60)+" min · "+new Date(s.started_at).toLocaleDateString("it-IT")}))},
  savings:{path:"/finance/obiettivi",empty:"Nessun obiettivo di risparmio.",read:async()=>(await fin3.goals())
    .map(g=>({id:g.id,label:g.name,detail:eur(g.saved_cents)+" / "+eur(g.target_cents)}))},
  notices:{path:"/notifications",empty:"Nessuna notifica recente.",read:async()=>(await notifications.list(new URLSearchParams({limit:"50"})))
    .map(n=>({id:n.id,label:n.title,detail:n.message}))},
  goals:{path:"/goals",empty:"Nessun obiettivo attivo.",read:async()=>(await lifeApi.goals()).filter(g=>g.active).slice(0,5)
    .map(g=>({id:g.id,label:g.title,detail:g.progress===null?g.category:g.progress+"%"}))},
  habits:{path:"/life?tab=abitudini",empty:"Nessuna abitudine prevista oggi.",read:async()=>(await lifeApi.habits()).filter(h=>h.active && h.scheduled_today)
    .map(h=>({id:h.id,label:h.name,detail:h.today_completed?"Completata":"Da completare"}))},
  health:{path:"/health",empty:"Nessun allenamento completato.",read:async()=>(await lifeApi.workouts()).filter(w=>w.completed)
    .sort((a,b)=>b.day.localeCompare(a.day)||b.id-a.id).slice(0,5).map(w=>({id:w.id,label:w.name,detail:w.day+" · "+w.duration_minutes+" min"}))},
};
export default function LifeWidget({kind,options}:{kind:Kind;options?:WidgetOptions}){
  const [rows,setRows]=useState<Row[]|null>(null),[error,setError]=useState(false),[attempt,retry]=useState(0);
  useEffect(()=>{
    let live=true;setRows(null);setError(false);
    source[kind].read().then(r=>{if(live)setRows(r);}).catch(()=>{if(live)setError(true);});
    return ()=>{live=false;};
  },[kind,attempt]);
  const selected=rows && (kind in recordNames?widgetRows(rows.map(r=>({...r,title:r.label})),options??{},5):rows);
  return <section className="rounded-xl border border-line bg-panel p-4"><h2 className="font-semibold">{widgetNames[kind]}</h2>
    {error?<button onClick={()=>retry(n=>n+1)}>Dati indisponibili · Riprova</button>:!rows?<p role="status">Caricamento…</p>:
      !rows.length?<p className="text-mute">{source[kind].empty}</p>:!selected?.length?<p>Nessun risultato per il filtro.</p>:<ul>{selected.map(r=><li className="py-1" key={r.id}>{r.label} <small className="text-mute">{r.detail}</small></li>)}</ul>}
    <Link className="mt-2 inline-block text-sm text-accent" to={source[kind].path}>Apri modulo</Link></section>;
}
