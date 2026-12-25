import {useEffect,useState,type FormEvent} from "react";
import {Link} from "react-router-dom";
import {BedDouble,Droplet,Footprints,HeartPulse,ListChecks,Repeat,Scale,Smile,Target} from "lucide-react";
import {Card} from "./Today";
import TrendChart,{type Point} from "../TrendChart";
import {dailyApi,type Log} from "../daily";
import {failure,insightsApi,type Summary,type Targets,type TrendDay,type Trends as Data} from "../life";
import {localDay} from "../schoolAgenda";

const number=(value:number,digits=1)=>value.toLocaleString("it-IT",{maximumFractionDigits:digits,useGrouping:"always"} as Intl.NumberFormatOptions);
const hours=(value:number)=>number(value/60)+" h",minutes=(value:number)=>number(value,0)+" min",kilos=(value:number)=>number(value/1000)+" kg";
const distance=(value:number)=>number(value/1000)+" km",beats=(value:number)=>number(value,0)+" bpm";
const qualities=["Pessima","Scarsa","Discreta","Buona","Ottima"];
function Change({now,before,format,small}:{now:number|null;before:number|null;format:(value:number)=>string;small:number}){
  if(now===null)return <small>servono almeno 3 giorni registrati</small>;
  if(before===null)return <small>nessun confronto col periodo prima</small>;
  const delta=now-before;
  return <small>{Math.abs(delta)<small?"come il periodo prima":`${delta>0?"+":"−"}${format(Math.abs(delta))} sul periodo prima`}</small>;
}
function Range({days,onChange}:{days:number;onChange:(days:number)=>void}){
  return <div className="td-tabs" role="group" aria-label="Periodo">{([[7,"7 g"],[30,"30 g"],[90,"3 mesi"],[365,"Anno"]] as const).map(([value,label])=><button key={value} type="button" aria-pressed={days===value} onClick={()=>onChange(value)}>{label}</button>)}</div>;
}
function useTrends(){
  const [days,setDays]=useState(30),[data,setData]=useState<Data|null>(null),[error,setError]=useState(""),[attempt,setAttempt]=useState(0),today=localDay(new Date());
  useEffect(()=>{let live=true;setError("");insightsApi.trends(today,days).then(rows=>{if(live)setData(rows);}).catch(reason=>{if(live)setError(failure(reason));});return()=>{live=false;};},[today,days,attempt]);
  return {days,setDays,data,error,today,reload:()=>setAttempt(n=>n+1)};
}
const pick=(data:Data,name:keyof TrendDay&keyof Log|"workout_minutes"|"tasks"):Point[]=>data.series.map(row=>({day:row.day,value:row[name] as number|null}));
const compare=(data:Data,name:keyof Summary,format:(value:number)=>string,small:number)=><Change now={data.current[name]} before={data.previous[name]} format={format} small={small}/>;

function Today({day,row,onSaved}:{day:string;row:TrendDay;onSaved:()=>void}){
  const [error,setError]=useState(""),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false);
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError("");setSaved(false);
    const form=new FormData(event.currentTarget),value=(name:string)=>{const text=String(form.get(name)??"").replace(",",".").trim();return text===""?null:Number(text);};
    const sleep=value("sleep"),weight=value("weight"),km=value("km"),next:Record<string,number|null>={sleep_minutes:sleep===null?null:Math.round(sleep*60),sleep_quality:value("quality"),steps:value("steps"),distance_meters:km===null?null:Math.round(km*1000),flights:value("flights"),heart_rate:value("heart"),weight_grams:weight===null?null:Math.round(weight*1000)};
    // Solo i campi cambiati: ciò che arriva da Apple Salute resta segnato come importato.
    const change=Object.fromEntries(Object.entries(next).filter(([name,entry])=>entry!==row[name as keyof TrendDay]));
    try{if(Object.keys(change).length)await dailyApi.patch(day,change as Partial<Log>);setSaved(true);onSaved();}catch(reason){setError(failure(reason));}finally{setBusy(false);}
  }
  const from=(name:string)=>row.imported.includes(name)?<small> · da Apple Salute</small>:null;
  return <form className="td-form" onSubmit={save}><label>Ore di sonno{from("sleep_minutes")}<input name="sleep" type="number" inputMode="decimal" min="0" max="24" step="any" defaultValue={row.sleep_minutes===null?"":Math.round(row.sleep_minutes/6)/10}/></label>
    <label>Qualità del sonno<select name="quality" defaultValue={row.sleep_quality??""}><option value="">Non indicata</option>{qualities.map((name,index)=><option key={name} value={index+1}>{name}</option>)}</select></label>
    <label>Passi{from("steps")}<input name="steps" type="number" inputMode="numeric" min="0" max="200000" defaultValue={row.steps??""}/></label>
    <label>Distanza in km{from("distance_meters")}<input name="km" type="number" inputMode="decimal" min="0" max="300" step="any" defaultValue={row.distance_meters===null?"":row.distance_meters/1000}/></label>
    <label>Piani di scale{from("flights")}<input name="flights" type="number" inputMode="numeric" min="0" max="2000" defaultValue={row.flights??""}/></label>
    <label>Battito medio{from("heart_rate")}<input name="heart" type="number" inputMode="numeric" min="20" max="250" defaultValue={row.heart_rate??""}/></label>
    <label>Peso in kg{from("weight_grams")}<input name="weight" type="number" inputMode="decimal" min="20" max="400" step="any" defaultValue={row.weight_grams===null?"":row.weight_grams/1000}/></label>
    <div className="td-actions"><button className="td-go" disabled={busy}>Salva misure</button></div>{saved&&<p role="status" className="td-note">Misure salvate.</p>}{error&&<p role="alert" className="td-alert">{error}</p>}</form>;
}
function Goals({targets,onSaved}:{targets:Targets;onSaved:()=>void}){
  const [error,setError]=useState("");
  return <form className="td-form" onSubmit={async event=>{event.preventDefault();setError("");const form=new FormData(event.currentTarget),value=(name:string)=>Number(form.get(name));
    try{await insightsApi.saveTargets({water:value("water"),move_minutes:value("move"),sleep_minutes:Math.round(value("sleep")*60),steps:value("steps")});onSaved();}catch(reason){setError(failure(reason));}}}>
    <label>Bicchieri d’acqua<input name="water" type="number" required min="1" max="30" defaultValue={targets.water}/></label><label>Ore di sonno<input name="sleep" type="number" required min="1" max="24" step="0.25" defaultValue={targets.sleep_minutes/60}/></label>
    <label>Minuti di movimento<input name="move" type="number" required min="1" max="1440" defaultValue={targets.move_minutes}/></label><label>Passi<input name="steps" type="number" required min="100" max="200000" defaultValue={targets.steps}/></label>
    <div className="td-actions"><button className="td-go">Salva obiettivi</button></div>{error&&<p role="alert" className="td-alert">{error}</p>}</form>;
}
export function Wellbeing(){
  const {days,setDays,data,error,today,reload}=useTrends();
  if(error)return <p role="alert" className="td-alert">{error} <button type="button" className="td-ghost" onClick={reload}>Riprova</button></p>;
  if(!data)return <p role="status">Carico il benessere…</p>;
  const now=data.series[data.series.length-1],{current,targets}=data;
  return <div className="td"><Range days={days} onChange={setDays}/><div className="td-grid td-halves">
    <Card icon={BedDouble} title="Sonno" note={compare(data,"sleep_minutes",minutes,10)}><p className="td-big"><b>{current.sleep_minutes===null?"–":hours(current.sleep_minutes)}</b> <small>in media{current.sleep_quality!==null&&`, qualità ${number(current.sleep_quality)} su 5`}</small></p><TrendChart title="Durata" points={pick(data,"sleep_minutes")} format={hours} goal={targets.sleep_minutes}/><TrendChart title="Qualità" points={pick(data,"sleep_quality")} format={value=>number(value)+" su 5"}/></Card>
    <Card icon={Footprints} title="Attività fisica" note={compare(data,"move_minutes",minutes,3)}><p className="td-big"><b>{current.move_minutes===null?"–":minutes(current.move_minutes)}</b> <small>in media · {current.workouts} giorni di allenamento</small></p><TrendChart title="Movimento" points={pick(data,"move_minutes")} format={minutes} goal={targets.move_minutes}/><TrendChart title="Passi" points={pick(data,"steps")} format={value=>number(value,0)} goal={targets.steps}/><TrendChart title="Distanza" points={pick(data,"distance_meters")} format={distance}/><TrendChart title="Piani di scale" points={pick(data,"flights")} format={value=>number(value,0)}/><TrendChart title="Allenamenti" points={pick(data,"workout_minutes")} format={minutes} total/></Card>
    <Card icon={Droplet} title="Acqua" note={compare(data,"water",value=>number(value)+" bicchieri",.3)}><p className="td-big"><b>{current.water===null?"–":number(current.water)}</b> <small>bicchieri nei giorni registrati</small></p><TrendChart title="Bicchieri" points={pick(data,"water")} format={value=>number(value)} goal={targets.water}/></Card>
    <Card icon={HeartPulse} title="Battito" note={compare(data,"heart_rate",beats,2)}><p className="td-big"><b>{current.heart_rate===null?"–":number(current.heart_rate,0)}</b> <small>bpm in media{current.heart_min!==null&&current.heart_max!==null&&`, da ${number(current.heart_min,0)} a ${number(current.heart_max,0)}`}</small></p><TrendChart title="Battito medio" points={pick(data,"heart_rate")} format={beats} line/></Card>
    <Card icon={Scale} title="Peso" note={compare(data,"weight_grams",kilos,100)}><p className="td-big"><b>{current.weight_grams===null?"–":kilos(current.weight_grams)}</b> <small>in media</small></p><TrendChart title="Peso" points={pick(data,"weight_grams")} format={kilos} line/></Card>
    <Card icon={Smile} title="Umore ed energia"><TrendChart title="Umore" points={pick(data,"mood")} format={value=>number(value)+" su 5"}/><TrendChart title="Energia" points={pick(data,"energy")} format={value=>number(value)+" su 5"}/></Card>
    <Card icon={Footprints} title="Misure di oggi"><Today key={today+JSON.stringify(now.imported)} day={today} row={now} onSaved={reload}/></Card>
    <Card icon={Target} title="I tuoi obiettivi"><Goals targets={targets} onSaved={reload}/></Card>
  </div><p className="td-note">Le medie usano solo i giorni registrati e compaiono da 3 giorni in su. I valori importati arrivano da Apple Salute, gli altri li scrivi tu. <Link className="text-accent" to="/morning#salute">Collega Apple Salute</Link></p></div>;
}
export default function Productivity(){
  const {days,setDays,data,error,reload}=useTrends();
  return <section className="td" aria-label="Andamento personale"><Range days={days} onChange={setDays}/>
    {error?<p role="alert" className="td-alert">{error} <button type="button" className="td-ghost" onClick={reload}>Riprova</button></p>:!data?<p role="status">Carico l’andamento…</p>:<div className="td-grid td-halves">
      <Card icon={ListChecks} title="Attività completate"><p className="td-big"><b>{data.current.tasks}</b> <small>nel periodo · {data.previous.tasks} in quello prima</small></p><TrendChart title="Completate" points={pick(data,"tasks")} format={value=>number(value,0)} total/><p className="td-note">Il conteggio parte da quando NEXUS registra l’ora di completamento.</p></Card>
      <Card icon={Repeat} title="Costanza delle abitudini">{data.habits.length?<ul className="td-rates">{data.habits.map(row=><li key={row.id}><span>{row.name}<small>{row.done} su {row.planned} previste</small></span><b>{row.rate===null?"–":row.rate+"%"}</b><div className="td-bar"><i style={{width:(row.rate??0)+"%"}}/></div></li>)}</ul>:<p className="td-note">Nessuna abitudine attiva. <Link className="text-accent" to="/life?tab=abitudini">Creane una</Link></p>}</Card>
      <Card icon={BedDouble} title="Sonno" note={compare(data,"sleep_minutes",minutes,10)}><TrendChart title="Durata" points={pick(data,"sleep_minutes")} format={hours} goal={data.targets.sleep_minutes}/></Card>
      <Card icon={Droplet} title="Acqua" note={compare(data,"water",value=>number(value)+" bicchieri",.3)}><TrendChart title="Bicchieri" points={pick(data,"water")} format={value=>number(value)} goal={data.targets.water}/></Card>
    </div>}</section>;
}
