import { useState, useEffect } from "react";
import {Link,useSearchParams} from "react-router-dom";
import { Check, Plus, Trash2 } from "lucide-react";
import { lifeApi, type LifeGoal, type LifeHabit, type LifeRoutine } from "../lifeResources";
import { btn, field, panel } from "../planner";
import StatRing from "../StatRing";
import TrendChart from "../TrendChart";
import "./today.css";
const input="w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-white outline-none focus:border-accent";
type GoalMutation=(fn:()=>Promise<unknown>)=>Promise<boolean>;
const goalCategories:Record<string,string>={personal:"Personale",personale:"Personale",career:"Carriera",carriera:"Carriera",fitness:"Fitness",study:"Studio",studio:"Studio"};
const goalCategory=(value:string)=>goalCategories[value.trim().toLocaleLowerCase("it")]??value.trim();
/** Entro 3 mesi breve, entro un anno medio, oltre lungo. Senza scadenza non si indovina. */
export function horizon(due:string|null){
  if(!due)return "Senza scadenza";
  const days=(Date.parse(due)-Date.now())/86400000;
  return days<=92?"Breve termine":days<=366?"Medio termine":"Lungo termine";
}
function GoalHistory({id}:{id:number}){
  const [rows,setRows]=useState<{day:string;progress:number}[]|null>(null);
  return <details className="td mt-3" onToggle={event=>{if(event.currentTarget.open&&!rows)void lifeApi.goalProgress(id).then(setRows).catch(()=>setRows([]));}}><summary className="cursor-pointer py-2 text-sm text-mute">Storico dell’avanzamento</summary>
    {rows&&(rows.length>1?<TrendChart title="Avanzamento" points={rows.map(row=>({day:row.day,value:row.progress}))} format={value=>Math.round(value)+"%"}/>:<p className="td-note">{rows.length?`Registrato il ${rows[0].progress}%. Il grafico nasce dal secondo aggiornamento, in un giorno diverso.`:"Lo storico parte dal prossimo aggiornamento."}</p>)}</details>;
}
function HabitEditor({habit,run}:{habit:LifeHabit;run:(fn:()=>Promise<unknown>)=>Promise<void>}){
  const [days,setDays]=useState(habit.days);
  return <details><summary className="cursor-pointer py-2 text-xs text-mute">Modifica</summary><form className="grid gap-2" onSubmit={event=>{event.preventDefault();const form=new FormData(event.currentTarget);
    void run(()=>lifeApi.updateHabit(habit.id,{name:String(form.get("name")).trim(),description:habit.description,category:habit.category,kind:habit.kind,target_value:Number(form.get("target")??habit.target_value),unit:String(form.get("unit")??habit.unit),start_date:habit.start_date,days}));}}>
    <label className="text-xs">Nome<input name="name" required maxLength={120} className={input} defaultValue={habit.name}/></label>
    {habit.kind!=="binary"&&<div className="grid grid-cols-2 gap-2"><label className="text-xs">Obiettivo<input name="target" type="number" required min="0.1" step="any" className={input} defaultValue={habit.target_value}/></label><label className="text-xs">Unità<input name="unit" maxLength={30} className={input} defaultValue={habit.unit}/></label></div>}
    <div role="group" aria-label={"Giorni di "+habit.name} className="flex flex-wrap gap-1">{["lun","mar","mer","gio","ven","sab","dom"].map((label,day)=><button type="button" key={day} aria-pressed={days.includes(day)} className="command-filter" onClick={()=>setDays(days.includes(day)?days.filter(x=>x!==day):[...days,day].sort())}>{label}</button>)}</div>
    <button disabled={!days.length} className={btn}>Salva abitudine</button></form></details>;
}
export function Goals({goals,run}:{goals:LifeGoal[];run:GoalMutation}) {
  const [title,setTitle]=useState(""),[type,setType]=useState("completion"),[target,setTarget]=useState(""),[unit,setUnit]=useState("");
  const [category,setCategory]=useState("personal"),[due,setDue]=useState(""),[filter,setFilter]=useState("tutti");
  const [sort,setSort]=useState("scadenza");
  const [params,setParams]=useSearchParams();
  const selectedCategory=params.get("categoria")??"";
  const compact=params.get("vista")==="lista";
  const categories=[...new Set(["Carriera","Fitness","Studio","Personale",...goals.map(g=>goalCategory(g.category)),selectedCategory].filter(Boolean))];
  const [query,setQuery]=useState(""),[span,setSpan]=useState("");
  function chooseCategory(value:string){
    const next=new URLSearchParams(params);
    if(value)next.set("categoria",value);else next.delete("categoria");
    setParams(next,{preventScrollReset:true});
  }
  const visible=goals.filter(g=>(filter==="tutti" || (filter==="raggiunti" ? g.progress===100 : g.progress!==100))
      && (!span || horizon(g.due_date)===span)
      && (!selectedCategory || goalCategory(g.category)===selectedCategory)
      && g.title.toLocaleLowerCase("it").includes(query.trim().toLocaleLowerCase("it")))
    .sort((a,b)=>sort==="scadenza"?(a.due_date??"9999").localeCompare(b.due_date??"9999"):(b.progress??0)-(a.progress??0));
  const selected=params.get("obiettivo");
  if(selected){
    const goal=goals.find(item=>String(item.id)===selected);
    return <section aria-label="Dettaglio obiettivo" className="space-y-3">
      <button className={btn} onClick={()=>{
        const next=new URLSearchParams(params);
        next.delete("obiettivo");
        setParams(next);
      }}>Tutti gli obiettivi</button>
      {goal?<GoalCard key={goal.id} goal={goal} run={run}/>:<p>Obiettivo non disponibile.</p>}
    </section>;
  }
  async function create(e:React.FormEvent) {
    e.preventDefault();
    if(await run(()=>lifeApi.addGoal({title,goal_type:type,target_value:target?Number(target):null,current_value:0,unit,category,due_date:due||null}))){
      setTitle("");setTarget("");setDue("");
    }
  }
  return <div className="space-y-3"><div className="command-tools">
    <div role="group" aria-label="Categoria obiettivi" className="section-pills">
      {["",...categories].map(value=><button type="button" key={value} aria-pressed={selectedCategory===value} onClick={()=>chooseCategory(value)}>{value||"Tutti"}</button>)}
    </div>
    <input type="search" className="min-w-0 max-w-full rounded-lg border border-line bg-panel px-3 py-2" aria-label="Cerca obiettivi" placeholder="Cerca obiettivi…" value={query} onChange={event=>setQuery(event.target.value)}/>
  </div><div className="command-tools">
    <div className="flex flex-wrap gap-2">{["tutti","attivi","raggiunti"].map(key=><button className="command-filter capitalize" type="button" key={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{key}</button>)}</div>
    <label>Orizzonte <select className="rounded bg-panel p-2" value={span} onChange={e=>setSpan(e.target.value)}><option value="">Tutti</option>{["Breve termine","Medio termine","Lungo termine","Senza scadenza"].map(name=><option key={name}>{name}</option>)}</select></label>
    <label>Ordina <select className="rounded bg-panel p-2" value={sort} onChange={e=>setSort(e.target.value)}><option value="scadenza">Scadenza</option><option value="progresso">Progresso</option></select></label>
    <div role="group" aria-label="Visualizzazione obiettivi" className="section-pills">
      {["Griglia","Lista"].map(label=><button type="button" key={label} aria-pressed={compact===(label==="Lista")} onClick={()=>{
        const next=new URLSearchParams(params);if(label==="Lista")next.set("vista","lista");else next.delete("vista");setParams(next,{preventScrollReset:true});
      }}>{label}</button>)}
    </div>
  </div><div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(250px,.7fr)]">
    <div className="min-w-0">{compact?<ul aria-label="Lista obiettivi" className="space-y-2">
      {visible.map(goal=>{
        const detail=new URLSearchParams(params);detail.set("obiettivo",String(goal.id));
        return <li key={goal.id} className="goal-list-row"><Link className="block rounded-xl p-4" to={"?"+detail}>
          <small>{goalCategory(goal.category)}</small><strong className="block break-words">{goal.title}</strong>
          {goal.progress!==null && <><span className="goal-list-percentage"><StatRing value={goal.progress} total={100}/>{goal.progress}%</span>
            <progress aria-label={"Avanzamento di "+goal.title} value={goal.progress} max={100}/></>}
          {goal.due_date && <time dateTime={goal.due_date}>{goal.due_date}</time>}</Link></li>;
      })}</ul>:<div className="grid items-start gap-3" style={{gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,290px),1fr))"}}>
        {visible.map(g=><GoalCard key={g.id} goal={g} run={run}/>)}</div>}
      {!visible.length&&<p className="rounded-xl border border-line bg-panel p-6 text-center text-sm text-mute">Nessun obiettivo in questa vista.</p>}</div>
    <form onSubmit={create} className="h-fit space-y-2 rounded-2xl border border-line bg-panel p-4"><h2 className="font-semibold">Nuovo obiettivo</h2>
      <label className="block">Titolo<input className={input} maxLength={180} required value={title} onChange={e=>setTitle(e.target.value)}/></label>
      <label className="block">Tipo<select className={input} value={type} onChange={e=>setType(e.target.value)}><option value="completion">Da completare</option><option value="numeric">Numerico</option><option value="frequency">Frequenza</option><option value="milestone">Milestone</option></select></label>
      <label className="block">Categoria<input className={input} maxLength={30} value={category} onChange={e=>setCategory(e.target.value)}/></label>
      <label className="block">Scadenza<input type="date" className={input} value={due} onChange={e=>setDue(e.target.value)}/></label>
      {(type==="numeric" || type==="frequency") && <div className="grid grid-cols-2 gap-2"><label>Target<input className={input} type="number" min="0.001" step="any" required value={target} onChange={e=>setTarget(e.target.value)}/></label><label>Unità<input className={input} maxLength={30} value={unit} onChange={e=>setUnit(e.target.value)}/></label></div>}
      <button className="w-full rounded-lg bg-accent py-2 font-medium text-black">Crea obiettivo</button></form>
  </div></div>;
}
function GoalCard({goal,run}:{goal:LifeGoal;run:GoalMutation}){const[value,setValue]=useState(String(goal.current_value));const[milestones,setMilestones]=useState<{id:number;title:string;due_date:string|null;completed:boolean}[]>([]);const[milestoneDue,setMilestoneDue]=useState("");const[milestoneTitle,setMilestoneTitle]=useState("");useEffect(()=>{if(goal.goal_type==="milestone")void lifeApi.milestones(goal.id).then(setMilestones).catch(()=>setMilestones([]))},[goal.id,goal.goal_type]);return <article className="rounded-2xl border border-line bg-panel p-5"><div className="flex justify-between gap-3"><div><h3 className="font-semibold">{goal.title}</h3><p className="mt-1 text-xs text-mute">{horizon(goal.due_date)} · {goalCategory(goal.category)}{goal.due_date && " · "+goal.due_date}</p></div><div className="flex gap-3">{goal.goal_type==="completion"&&<button onClick={()=>void run(()=>lifeApi.completeGoal(goal.id))} className="text-xs text-accent">{goal.progress===100?"Riapri":"Completa"}</button>}<button aria-label="Elimina obiettivo" onClick={()=>void run(()=>lifeApi.deleteGoal(goal.id))} className="text-mute hover:text-red-400"><Trash2 size={15}/></button></div></div>{goal.progress!==null&&<><div className="mt-4 flex justify-between text-xs"><span>{goal.goal_type==="numeric"||goal.goal_type==="frequency"?`${goal.current_value} / ${goal.target_value} ${goal.unit}`:goal.goal_type==="milestone"?`${milestones.filter(m=>m.completed).length} / ${milestones.length} traguardi`:goal.progress===100?"Completato":"Da completare"}</span><span>{goal.progress}%</span></div><div className="mt-2 h-2 rounded-full bg-raised"><div className="h-2 rounded-full bg-accent" style={{width:`${goal.progress}%`}}/></div></>}{(goal.goal_type==="numeric"||goal.goal_type==="frequency")&&<form onSubmit={e=>{e.preventDefault();void run(()=>lifeApi.updateGoal(goal.id,{title:goal.title,goal_type:goal.goal_type,target_value:goal.target_value,current_value:Number(value),unit:goal.unit,category:goal.category,description:goal.description,motivation:goal.motivation,due_date:goal.due_date}))}} className="mt-3 flex gap-2"><input aria-label="Aggiorna progresso" type="number" min="0" className={input} value={value} onChange={e=>setValue(e.target.value)}/><button className="rounded-lg border border-line px-3 text-xs">Aggiorna</button></form>}{goal.goal_type==="milestone"&&<div className="mt-4 space-y-2">{milestones.map(m=><div key={m.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={m.completed} onChange={()=>void run(()=>lifeApi.toggleMilestone(m.id)).then(()=>lifeApi.milestones(goal.id).then(setMilestones))}/><span className={m.completed?"text-mute line-through":""}>{m.title}</span>{m.due_date&&<span className="ml-auto text-xs text-mute">{m.due_date}</span>}<button aria-label="Elimina milestone" onClick={()=>void run(()=>lifeApi.deleteMilestone(m.id)).then(()=>lifeApi.milestones(goal.id).then(setMilestones))} className="text-mute"><Trash2 size={13}/></button></div>)}<form onSubmit={e=>{e.preventDefault();if(!milestoneTitle.trim())return;void run(()=>lifeApi.addMilestone(goal.id,milestoneTitle,milestoneDue||null)).then(ok=>{if(!ok)return;setMilestoneTitle("");setMilestoneDue("");return lifeApi.milestones(goal.id).then(setMilestones)})}} className="flex gap-2"><input className={input} value={milestoneTitle} onChange={e=>setMilestoneTitle(e.target.value)} placeholder="Nuovo traguardo"/><input type="date" aria-label="Scadenza traguardo" className={input} value={milestoneDue} onChange={e=>setMilestoneDue(e.target.value)}/><button aria-label="Aggiungi traguardo" className="rounded-lg border border-line px-3"><Plus size={15}/></button></form></div>}<GoalHistory id={goal.id}/></article>}

export function Habits({habits,run}:{habits:LifeHabit[];run:(fn:()=>Promise<unknown>)=>Promise<void>}){const[name,setName]=useState("");const[kind,setKind]=useState("binary");const[target,setTarget]=useState("1");const[unit,setUnit]=useState("");const[days,setDays]=useState<number[]>([0,1,2,3,4,5,6]);const[values,setValues]=useState<Record<number,string>>({});const create=async(e:React.FormEvent)=>{e.preventDefault();if(!days.length)return;await run(()=>lifeApi.addHabit({name,kind,target_value:Number(target),unit,days}));setName("")};const labels=["L","M","M","G","V","S","D"];return <div className="grid gap-5 xl:grid-cols-[340px_1fr]"><form onSubmit={create} className="h-fit space-y-3 rounded-2xl border border-line bg-panel p-5"><h2 className="font-semibold">Nuova abitudine</h2><input className={input} placeholder="Es. Bere acqua" value={name} onChange={e=>setName(e.target.value)} required/><select className={input} value={kind} onChange={e=>setKind(e.target.value)}><option value="binary">Sì / No</option><option value="numeric">Numerica</option><option value="duration">Durata</option><option value="negative">Da ridurre/evitare</option></select><div className="grid grid-cols-2 gap-2"><input className={input} type="number" min="0.1" step="any" required aria-label="Obiettivo" value={target} onChange={e=>setTarget(e.target.value)}/><input className={input} placeholder="Unità (min, bicchieri…)" value={unit} onChange={e=>setUnit(e.target.value)}/></div><fieldset><legend className="mb-2 text-xs text-mute">Giorni previsti</legend><div className="flex justify-between">{labels.map((label,day)=><label key={day} className="flex flex-col items-center gap-1 text-[10px] text-mute"><input aria-label={`Giorno ${day+1}`} type="checkbox" checked={days.includes(day)} onChange={()=>setDays(current=>current.includes(day)?current.filter(x=>x!==day):[...current,day].sort())}/>{label}</label>)}</div></fieldset><button disabled={!days.length} className="w-full rounded-lg bg-accent py-2 font-medium text-black disabled:opacity-40">Crea abitudine</button></form><div className="space-y-3">{habits.map(h=><article key={h.id} className="flex items-center gap-3 rounded-xl border border-line bg-panel p-4"><button disabled={!h.scheduled_today||h.today_completed} onClick={()=>void run(()=>lifeApi.logHabit(h.id,{value:Number(values[h.id]??h.target_value),completed:true,note:""}))} className={`grid h-9 w-9 place-items-center rounded-full border ${h.today_completed?"border-emerald-500 bg-emerald-500/15 text-emerald-400":"border-line text-mute"}`}><Check size={16}/></button><div className="min-w-0 flex-1"><h3 className="text-sm font-medium">{h.name}</h3><p className="text-xs text-mute">{h.scheduled_today?`${h.today_value}/${h.target_value} ${h.unit}`:"Non prevista oggi"} · streak {h.streak}</p><HabitHistory id={h.id}/><HabitEditor key={h.name+h.days+h.target_value+h.unit} habit={h} run={run}/></div>{h.kind!=="binary"&&<input aria-label={`Valore ${h.name}`} type="number" min="0" className="w-24 rounded border border-line bg-raised px-2 py-1 text-xs" value={values[h.id]??String(h.today_value||"")} onChange={e=>setValues({...values,[h.id]:e.target.value})}/>}<button aria-label="Archivia abitudine" onClick={()=>{if(window.confirm("Archiviare questa abitudine?"))void run(()=>lifeApi.deleteHabit(h.id))}} className="text-mute hover:text-red-400"><Trash2 size={15}/></button></article>)}{habits.length===0&&<p className="rounded-xl border border-line bg-panel p-8 text-center text-sm text-mute">Crea la tua prima abitudine.</p>}</div></div>}

export function Routines({routines,run}:{routines:LifeRoutine[];run:(fn:()=>Promise<unknown>)=>Promise<void>}){
 const [name,setName]=useState("");
 return <div className="space-y-4">
  <form className={panel} onSubmit={e=>{e.preventDefault();void run(async()=>{await lifeApi.addRoutine({name,kind:"custom",days:[0,1,2,3,4,5,6]});setName("");});}}>
   <label>Nome routine<input className={field} maxLength={120} value={name} onChange={e=>setName(e.target.value)} required/></label><button className={btn}>Crea routine</button>
  </form>
  {routines.map(r=><RoutineCard key={r.id} routine={r} run={run}/>)}
 </div>;
}
function RoutineCard({routine:r,run}:{routine:LifeRoutine;run:(fn:()=>Promise<unknown>)=>Promise<void>}){
 const [title,setTitle]=useState(""),[mins,setMins]=useState(0);
 function move(i:number,delta:number){
  const before=r.steps.map(s=>s.id),after=before.slice();
  [after[i],after[i+delta]]=[after[i+delta],after[i]];
  void run(()=>lifeApi.reorderSteps(r.id,before,after));
 }
 return <section className={panel}><h3>{r.name}</h3><p>{r.completed_steps.length}/{r.steps.length} passi oggi</p>
 {r.steps.map((s,i)=><div key={s.id} className="flex flex-wrap items-center gap-2 border-t border-line py-2">
  <label className="min-w-0 flex-1"><input type="checkbox" checked={r.completed_steps.includes(s.id)} onChange={()=>void run(()=>lifeApi.completeRoutineStep(r.id,s.id))}/> {s.title} · {s.duration_minutes} min</label>
  <button className={btn} disabled={i===0} aria-label={"Anticipa "+s.title} onClick={()=>move(i,-1)}>↑</button>
  <button className={btn} disabled={i===r.steps.length-1} aria-label={"Posticipa "+s.title} onClick={()=>move(i,1)}>↓</button>
 </div>)}
 <form className="space-y-2" onSubmit={e=>{e.preventDefault();void run(async()=>{await lifeApi.addRoutineStep(r.id,{title,duration_minutes:mins});setTitle("");setMins(0);});}}>
 <label>Nuovo passo<input className={field} maxLength={140} required value={title} onChange={e=>setTitle(e.target.value)}/></label>
 <label>Durata (minuti)<input className={field} type="number" min="0" max="1440" required value={mins} onChange={e=>setMins(Number(e.target.value))}/></label>
 <button className={btn}>Aggiungi passo</button></form></section>;
}
function HabitHistory({id}:{id:number}){
 const [rows,setRows]=useState<Awaited<ReturnType<typeof lifeApi.habitHistory>>|null>(null),[error,setError]=useState("");
 return <details onToggle={e=>{if(e.currentTarget.open){setError("");lifeApi.habitHistory(id).then(setRows).catch(e=>setError(e.message));}}}><summary className="cursor-pointer py-2">Storico</summary>
 {error?<p role="alert">{error}</p>:rows===null?<p>Caricamento…</p>:rows.length?rows.map(r=><p key={r.day}>{r.day} · {r.value} · {r.completed?"completata":"aperta"}</p>):<p>Nessuna registrazione.</p>}</details>;
}
