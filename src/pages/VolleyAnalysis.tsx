import {useEffect,useState} from "react";
import {req} from "../api";
import {field,panel,btn} from "../planner";
import {skills,type Total} from "./VolleyMetrics";

type Point=Total & {sessions:number;current:boolean};
export default function VolleyAnalysis({end,revision}:{end:string;revision:number}){
  const [days,setDays]=useState(30),[retry,setRetry]=useState(0);
  const [rows,setRows]=useState<Point[]|null>(null),[error,setError]=useState("");
  useEffect(()=>{
    const ctrl=new AbortController();setRows(null);setError("");
    req<Point[]>("/life/volley/analysis?"+new URLSearchParams({end,days:String(days)}),{signal:ctrl.signal})
      .then(data=>{if(!ctrl.signal.aborted)setRows(data)}).catch(err=>{if(!ctrl.signal.aborted)setError(err.message)});
    return ()=>ctrl.abort();
  },[end,days,revision,retry]);
  return <section className={panel}><header className="flex flex-wrap items-center justify-between gap-2">
    <h2 className="font-semibold">Rendimento per fondamentale</h2><label>Periodo<select className={field} value={days} onChange={e=>setDays(Number(e.target.value))}>
      {[7,30,90].map(d=><option key={d} value={d}>{d} giorni</option>)}</select></label></header>
    <p className="my-2 text-sm text-mute">Riuscite sui tentativi registrati, fino al {end}. La variazione è in punti percentuali rispetto ai {days} giorni precedenti.</p>
    {error?<p role="alert">{error} <button className={btn} onClick={()=>setRetry(n=>n+1)}>Riprova</button></p>:rows===null?<p role="status">Caricamento metriche…</p>:!rows.length?<p>Nessuna serie nei due periodi.</p>:
      <ul className="volley-skill-cards">{Object.entries(skills).map(([key,title])=>{
        const now=rows.find(r=>r.skill===key && r.current),previous=rows.find(r=>r.skill===key && !r.current);
        if(!now&&!previous)return null;
        const rate=now?100*now.successful/now.attempts:null;
        const delta=rate!==null&&previous?rate-100*previous.successful/previous.attempts:null;
        return <li key={key}><strong>{title}</strong>
          {rate!==null && <progress aria-label={title+" · percentuale di riuscite"} value={rate} max={100}/>}
          <p>{now&&rate!==null?`${now.successful}/${now.attempts} · ${rate.toFixed(1)}% · sessioni: ${now.sessions}`:"Nessuna serie nel periodo corrente."}</p>
          <small>{previous?`Periodo precedente: ${previous.successful}/${previous.attempts}`:"Nessuna serie nel periodo precedente."}
            {delta!==null && ` · Variazione: ${delta>0?"+":""}${delta.toFixed(1)} punti`}</small></li>;
      })}</ul>}
  </section>;
}
