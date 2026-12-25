import {useCallback,useEffect,useState} from "react";
import {Clock3,History} from "lucide-react";
import {failure,rulesApi,type Rule,type Run} from "./life";
import {zone} from "./daily";

const letters=["L","M","M","G","V","S","D"],names=["lunedì","martedì","mercoledì","giovedì","venerdì","sabato","domenica"];
const outcome:Record<Run["status"],string>={running:"in corso",sent:"inviata",empty:"niente da segnalare",failed:"non riuscita",no_device:"solo nell’app: nessun dispositivo collegato"};
function Row({rule,busy,save}:{rule:Rule;busy:boolean;save:(rule:Rule)=>void}){
  return <li className="td-rule"><label className="td-switch"><input type="checkbox" checked={rule.enabled} disabled={busy} onChange={event=>save({...rule,enabled:event.target.checked})}/><span><b>{rule.title}</b><small>{rule.description}</small></span></label>
    {rule.enabled&&<div>{rule.kind==="events"?<label>Anticipo<select value={rule.lead} disabled={busy} onChange={event=>save({...rule,lead:Number(event.target.value)})}>{[5,10,15,30,60,120,1440].map(value=><option key={value} value={value}>{value<60?value+" minuti":value===1440?"1 giorno":value/60+(value===60?" ora":" ore")}</option>)}</select></label>:<>
      <label>Orario<input type="time" className="td-field" key={rule.at} defaultValue={rule.at} disabled={busy} onBlur={event=>{if(event.target.value&&event.target.value!==rule.at)save({...rule,at:event.target.value});}}/></label>
      {rule.kind==="deadlines"&&<label>Anticipo<select value={rule.lead} disabled={busy} onChange={event=>save({...rule,lead:Number(event.target.value)})}>{[1,2,3,5,7,14,30].map(value=><option key={value} value={value}>{value===1?"1 giorno":value+" giorni"}</option>)}</select></label>}
      {rule.kind==="morning"&&<label>Formato<select value={rule.brief?"1":""} disabled={busy} onChange={event=>save({...rule,brief:!!event.target.value})}><option value="">Completo</option><option value="1">Breve</option></select></label>}
      <div className="td-days" role="group" aria-label={"Giorni: "+rule.title}>{letters.map((letter,day)=><button key={day} type="button" aria-label={names[day]} aria-pressed={rule.days.includes(day)} disabled={busy||(rule.days.length===1&&rule.days[0]===day)} onClick={()=>save({...rule,days:rule.days.includes(day)?rule.days.filter(value=>value!==day):[...rule.days,day].sort()})}>{letter}</button>)}</div></>}</div>}</li>;
}
export default function Schedules(){
  const [data,setData]=useState<Awaited<ReturnType<typeof rulesApi.read>>|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const load=useCallback(()=>rulesApi.read().then(setData).catch(reason=>setError(failure(reason))),[]);
  useEffect(()=>{void load();},[load]);
  async function save(rule:Rule){setBusy(true);setError("");try{const next=await rulesApi.save(rule);setData(old=>old&&{...old,rules:old.rules.map(row=>row.kind===next.kind?next:row)});}catch(reason){setError(failure(reason));}finally{setBusy(false);}}
  if(!data)return error?<p role="alert" className="td-alert">{error}</p>:null;
  return <><section className="td-card td-stage" aria-label="Avvisi programmati"><header><i aria-hidden="true"><Clock3 size={14}/></i><h2>Avvisi programmati</h2></header>
      <p className="td-note">Li invia il server all’ora scelta, anche con iPhone bloccato e app chiusa. Fuso orario: {data.timezone||zone()}.</p>
      {!data.scheduled&&<p className="td-alert">L’orologio del server non è ancora collegato: gli avvisi partiranno solo dopo la configurazione.</p>}{error&&<p role="alert" className="td-alert">{error}</p>}
      <ul>{data.rules.map(rule=><Row key={rule.kind} rule={rule} busy={busy} save={save}/>)}</ul></section>
    {!!data.runs.length&&<section className="td-card" aria-label="Registro invii"><header><i aria-hidden="true"><History size={14}/></i><h2>Ultimi invii</h2></header><ul className="td-list">{data.runs.slice(0,8).map(run=><li key={run.id}><span>{run.title}<small>{new Date(run.started_at).toLocaleString("it-IT",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})} · {outcome[run.status]}{run.attempts>1&&` · ${run.attempts} tentativi`}</small></span></li>)}</ul></section>}</>;
}
