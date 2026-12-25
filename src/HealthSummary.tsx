import {useEffect,useState,type CSSProperties} from "react";
import {Link} from "react-router-dom";
import {Activity,Footprints,Heart,Route,TrendingUp} from "lucide-react";
import {dailyApi,type Log} from "./daily";
import {insightsApi} from "./life";
import {Count} from "./motion";
import "./pages/today.css";

const fields=["steps","distance_meters","flights","heart_rate"] as const;
/** Passi, km, piani e battito di oggi. Il cuore pulsa al ritmo misurato. */
export default function HealthSummary({log,goal}:{log:Log;goal:number}){
  const {steps,distance_meters:meters,flights,heart_rate:heart}=log,known=fields.some(name=>log[name]!==null),imported=fields.some(name=>log.imported.includes(name));
  return <section className="td-card td-body" aria-label="Attività di oggi"><header><i aria-hidden="true"><Activity size={14}/></i><h2>Attività</h2>{imported&&<small>da Apple Salute</small>}</header>
    {known?<>
      <div className="td-steps"><p><Footprints size={18} aria-hidden="true"/><b>{steps===null?"–":<Count value={steps}/>}</b><small>passi su {goal.toLocaleString("it-IT",{useGrouping:"always"} as Intl.NumberFormatOptions)}</small></p><div className="td-bar"><i style={{width:Math.min(100,(steps??0)/goal*100)+"%"}}/></div></div>
      <ul className="td-vitals">
        <li><Route size={16} aria-hidden="true"/><b>{meters===null?"–":<Count value={meters/1000} digits={1}/>}</b><small>km</small></li>
        <li><TrendingUp size={16} aria-hidden="true"/><b>{flights===null?"–":<Count value={flights}/>}</b><small>{flights===1?"piano salito":"piani saliti"}</small></li>
        <li><Heart size={16} aria-hidden="true" className={heart?"td-heart":undefined} style={heart?{"--beat":60/heart+"s"} as CSSProperties:undefined}/><b>{heart===null?"–":<Count value={heart}/>}</b><small>{heart!==null&&log.heart_min!==null&&log.heart_max!==null?<>bpm · <span>{log.heart_min}–{log.heart_max}</span></>:"bpm in media"}</small></li>
      </ul></>
    :<><p className="td-note">Passi, km, scale e battito possono arrivare da Apple Salute, senza scriverli a mano.</p><div className="td-actions"><Link to="/morning#salute" className="td-ghost">Collega Apple Salute</Link></div></>}
  </section>;
}
export function HealthToday({day}:{day:string}){
  const [log,setLog]=useState<Log|null>(null),[goal,setGoal]=useState(8000);
  useEffect(()=>{let live=true;
    dailyApi.day(day).then(row=>{if(live)setLog(row.log);}).catch(()=>{});
    insightsApi.home(day).then(row=>{if(live)setGoal(row.targets.steps);}).catch(()=>{});
    return()=>{live=false;};},[day]);
  return log&&<div className="td"><HealthSummary log={log} goal={goal}/></div>;
}
