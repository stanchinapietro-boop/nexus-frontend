import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {lifeApi,type LifeWorkout} from "./lifeResources";
import {moveDay,panel} from "./planner";
import {displayDay,usePrefs} from "./prefs";

export function isVolleySession(row:LifeWorkout){
  return ["volley","volleyball","pallavolo","beach volley"].includes(row.sport.trim().toLowerCase());
}

export function TrainingWeek({rows,today,volley,link=false}:{rows:LifeWorkout[];today:string;volley:boolean;link?:boolean}){
  const first=moveDay(today,-6),previous=moveDay(today,-13);
  const completed=rows.filter(row=>row.completed && (!volley || isVolleySession(row)));
  const current=completed.filter(row=>row.day>=first && row.day<=today);
  const prior=completed.filter(row=>row.day>=previous && row.day<first);
  const minutes=(list:LifeWorkout[])=>list.reduce((sum,row)=>sum+row.duration_minutes,0);
  const volume=minutes(current),delta=volume-minutes(prior);
  const rated=current.filter(row=>row.intensity!==null);
  return <section className={panel} aria-label={volley?"Settimana Volley":"Settimana di allenamento"}>
    <h2 className="font-semibold">{volley?"Settimana Volley":"Settimana di allenamento"}</h2>
    <p className="text-sm text-mute">{first} – {today}</p>
    <p className="my-2">{current.length} {current.length===1?"sessione completata":"sessioni completate"} · {volume} min</p>
    <p>{delta>0?"+":""}{delta} min rispetto ai 7 giorni precedenti</p>
    {rated.length>0 && <p>Intensità media delle sessioni valutate · {(rated.reduce((sum,row)=>sum+row.intensity!,0)/rated.length).toLocaleString("it-IT",{maximumFractionDigits:1})}/10 ({rated.length})</p>}
    {link && <Link className="mt-2 inline-block text-sm text-accent" to={volley?"/volley":"/health"}>Apri diario allenamenti</Link>}
  </section>;
}

export default function TrainingWeekWidget({volley}:{volley:boolean}){
  const prefs=usePrefs();
  const [rows,setRows]=useState<LifeWorkout[]|null>(null),[error,setError]=useState(""),[attempt,retry]=useState(0);
  useEffect(()=>{
    let active=true;setError("");
    lifeApi.workouts().then(data=>{if(active)setRows(data);}).catch(e=>{if(active)setError(e.message);});
    return ()=>{active=false;};
  },[attempt]);
  if(error)return <p role="alert">{error} <button onClick={()=>retry(n=>n+1)}>Ricarica allenamenti</button></p>;
  if(!rows)return <p role="status">Caricamento allenamenti…</p>;
  return <TrainingWeek rows={rows} today={displayDay(new Date(),prefs)} volley={volley} link/>;
}
