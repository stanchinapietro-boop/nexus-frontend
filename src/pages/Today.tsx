import {useCallback,useEffect,useMemo,useRef,useState,type ReactNode} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {ArrowRight,BedDouble,BellRing,Brain,CalendarDays,Check,Droplet,Flame,Footprints,Lightbulb,ListChecks,Minus,PenLine,Plus,Repeat,Smile,Star,X,type LucideIcon} from "lucide-react";
import {academic,tt} from "../api";
import {dailyApi,refreshSubscription,type AgendaItem,type Day,type DayHabit,type Log,type Thought} from "../daily";
import {inDays,insightsApi,type HomeInsights} from "../life";
import {read,write,type DayPlan} from "../planner";
import {localDay} from "../schoolAgenda";
import {useTasks} from "./TodayTasks";
import HealthSummary from "../HealthSummary";
import {Count} from "../motion";
import YearView from "./YearView";
import "./today.css";

const dayLetters=["L","M","M","G","V","S","D"];
const moods=["Pessimo","Giù","Così così","Bene","Ottimo"],energies=["A terra","Bassa","Normale","Alta","Al massimo"];
const at=(day:string)=>new Date(day+"T12:00:00");
const pickable=/^(school|tt|event|workout|exam|goal|habit)-/;
const completable=(item:AgendaItem)=>["task","workout","ticktick"].includes(item.kind);
const message=(error:unknown)=>error instanceof Error?error.message:"Operazione non riuscita";

export function Card({icon:Icon,title,note,className="",children}:{icon:LucideIcon;title:string;note?:ReactNode;className?:string;children:ReactNode}){
  return <section className={"td-card "+className} aria-label={title}>
    <header><i aria-hidden="true"><Icon size={14}/></i><h2>{title}</h2>{note&&<small>{note}</small>}</header>{children}</section>;
}
function Ring({value,label,children}:{value:number;label:string;children:ReactNode}){
  const length=2*Math.PI*42;
  return <div className="td-ring" role="img" aria-label={label}><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42"/>
    <circle cx="50" cy="50" r="42" className="fill" strokeDasharray={length} strokeDashoffset={length*(1-Math.min(1,value))}/></svg><span aria-hidden="true">{children}</span></div>;
}
function Tick({done,busy,label,onClick}:{done:boolean;busy?:boolean;label:string;onClick:()=>void}){
  return <button type="button" className="td-tick" role="checkbox" aria-checked={done} aria-label={label} disabled={busy} onClick={onClick}><span>{done&&<Check size={13} strokeWidth={3.5}/>}</span></button>;
}

function describe(row:Thought,today:string){
  if(row.kind==="habit")return "Abitudine · "+(row.days.length===7?"ogni giorno":row.days.map(day=>["lun","mar","mer","gio","ven","sab","dom"][day]).join(" "))+(row.time?" · "+row.time:"");
  const day=row.day?(row.day===today?"oggi":at(row.day).toLocaleDateString("it-IT",{weekday:"short",day:"numeric",month:"short"})):"";
  return row.kind==="event"?`Impegno · ${day} · ${row.time}${row.end?"–"+row.end:""}`:"Da fare"+(day?" · "+day:" · senza data");
}
function ClearHead({day,onSaved,run}:{day:string;onSaved:()=>void;run:Run}){
  const [text,setText]=useState(()=>localStorage.getItem("nexus.head-draft")??""),[rows,setRows]=useState<Thought[]|null>(null);
  const [busy,setBusy]=useState(false),[status,setStatus]=useState("");
  useEffect(()=>{try{localStorage.setItem("nexus.head-draft",text);}catch{/* Bozza opzionale. */}},[text]);
  async function act(work:()=>Promise<void>){setBusy(true);setStatus("");try{await run(work);}catch(error){setStatus(message(error));}finally{setBusy(false);}}
  return <Card icon={Brain} title="Svuota la testa" note="un pensiero per riga" className="td-head">
    {rows?<><ul className="td-thoughts">{rows.map((row,index)=><li key={index}><span><b>{row.title}</b><small>{describe(row,day)}</small></span>
        <button type="button" aria-label={"Scarta "+row.title} onClick={()=>{const next=rows.filter((_,i)=>i!==index);setRows(next.length?next:null);}}><X size={16}/></button></li>)}</ul>
      <div className="td-actions"><button type="button" className="td-ghost" disabled={busy} onClick={()=>setRows(null)}>Correggi</button>
        <button type="button" className="td-go" disabled={busy} onClick={()=>act(async()=>{const {saved}=await dailyApi.saveThoughts(rows,day);setRows(null);setText("");setStatus(saved===1?"1 pensiero al suo posto.":saved+" pensieri al loro posto.");onSaved();})}>Salva tutto <Check size={15}/></button></div></>
    :<><textarea rows={4} maxLength={4000} aria-label="Pensieri, uno per riga" value={text} onChange={event=>setText(event.target.value)}
        placeholder={"dentista mar 16:00\npalestra ogni lun mer ven alle 7\ncomprare i fiori"}/>
      <div className="td-actions"><button type="button" className="td-go" disabled={busy||!text.trim()} onClick={()=>act(async()=>{const found=await dailyApi.sort(text,day);setRows(found.length?found:null);})}>Metti in ordine <ArrowRight size={15}/></button></div></>}
    {status&&<p role="status" className="td-note">{status}</p>}
  </Card>;
}

type Run=<T>(work:()=>Promise<T>)=>Promise<T>;
export default function Today(){
  const [params,setParams]=useSearchParams();
  const yearly=params.get("vista")==="anno";
  const [day,setDay]=useState(()=>localDay(new Date()));
  const [insights,setInsights]=useState<HomeInsights|null>(null);
  const [data,setData]=useState<Day|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState("");
  const [line,setLine]=useState(""),[adding,setAdding]=useState("");
  const tick=useTasks(),current=useRef(day);
  current.current=day;
  // Le scritture partono una alla volta: ognuna usa la revisione restituita dalla precedente.
  const chain=useRef<Promise<unknown>>(Promise.resolve());
  const run=useCallback<Run>(work=>{const next=chain.current.then(work,work);chain.current=next.catch(()=>{});return next;},[]);
  const load=useCallback(async(target:string)=>{
    try{const fresh=await dailyApi.day(target);if(current.current===target){setData(fresh);setLine(fresh.log.line);setError("");localStorage.setItem("nexus.day-copy",JSON.stringify(fresh));}}
    catch(reason){if(current.current===target)setError(message(reason));}
  },[]);
  useEffect(()=>{if(!data)return;let live=true;insightsApi.home(day).then(rows=>{if(live)setInsights(rows);}).catch(()=>{});return()=>{live=false;};},[day,data?.items,data?.list,data?.priorities]);
  useEffect(()=>{void load(day);void refreshSubscription(day);(navigator as {clearAppBadge?:()=>Promise<void>}).clearAppBadge?.().catch(()=>{});},[day,load]);
  useEffect(()=>{
    // L'app resta aperta sull'iPhone: al risveglio deve mostrare il giorno nuovo.
    const wake=()=>{if(document.hidden)return;const now=localDay(new Date());if(now!==current.current)setDay(now);};
    document.addEventListener("visibilitychange",wake);const timer=setInterval(wake,60000);
    return()=>{document.removeEventListener("visibilitychange",wake);clearInterval(timer);};
  },[]);

  const items=useMemo<AgendaItem[]>(()=>{
    if(!data)return [];
    const known=new Set(data.items.map(item=>item.title.toLocaleLowerCase("it")));
    const outside=(tick.data?.tasks??[]).filter(task=>task.due_date&&task.due_date<=day&&!known.has(task.title.toLocaleLowerCase("it")))
      .map(task=>({key:`tt-${task.project_id}-${task.id}`,kind:"ticktick" as const,title:task.title,to:"/tasks",time:null,end:null,done:false,late:task.overdue,detail:task.project_name}));
    return [...data.items,...outside];
  },[data,tick.data,day]);

  async function act(key:string,work:()=>Promise<unknown>,reload=true){
    setBusy(key);setError("");
    try{await run(work);if(reload)await load(day);}catch(reason){setError(message(reason));await load(day);}finally{setBusy("");}
  }
  function complete(item:AgendaItem){
    if(item.kind==="ticktick"){
      const task=tick.data?.tasks.find(row=>item.key===`tt-${row.project_id}-${row.id}`);
      if(task)void act(item.key,async()=>{await tt.complete(task.project_id,task.id);await tick.load();});
    }else if(item.kind==="workout")void act(item.key,()=>dailyApi.workout(item.key.slice(8)));
    else void act(item.key,()=>academic.toggleTask(Number(item.key.slice(7))));
  }
  function track(change:Partial<Omit<Log,"day">>){
    setData(old=>old&&{...old,log:{...old.log,...change},week:old.week.map(row=>row.day===day?{...row,...change}:row)});
    setError("");
    run(()=>dailyApi.patch(day,change)).catch(async reason=>{await load(day);setError(message(reason));});
  }
  function prioritize(keys:string[]){
    void act("top",async()=>{const plan=await read<DayPlan>("days/"+day);await write("days/"+day,"PUT",{...plan,priorities:keys});});
  }

  const tabs=<nav className="td-tabs" aria-label="Vista"><button type="button" aria-pressed={!yearly} onClick={()=>setParams({})}>Oggi</button>
    <Link to="/calendar?vista=settimana">Settimana</Link><button type="button" aria-pressed={yearly} onClick={()=>setParams({vista:"anno"})}>{day.slice(0,4)}</button>
    <Link to="/morning" className="td-bell" aria-label="Notifiche del mattino"><BellRing size={16}/></Link></nav>;
  if(yearly)return <div className="td">{tabs}<YearView year={Number(day.slice(0,4))} today={day} run={run}/></div>;
  if(!data)return <div className="td">{tabs}{error?<p role="alert">{error} <button type="button" className="td-ghost" onClick={()=>load(day)}>Riprova</button></p>:<div className="td-skeleton" role="status"><span>Preparo la tua giornata…</span><i/><i/><i/><i/></div>}</div>;

  const WATER_GOAL=insights?.targets.water??8,MOVE_GOAL=insights?.targets.move_minutes??30;
  const {log,habits}=data,date=at(day),hour=new Date().getHours();
  const goals=[...items.filter(completable),...habits],finished=goals.filter(item=>item.done).length,share=goals.length?finished/goals.length:0;
  const options=[...items.filter(item=>!item.done).map(({key,title})=>({key,title})),...data.list,...habits.map(row=>({key:"habit-"+row.id,title:row.title}))]
    .filter(item=>pickable.test(item.key)&&!data.priorities.includes(item.key));
  const everything:{key:string;title:string;done:boolean;item?:AgendaItem;habit?:DayHabit;open?:boolean}[]=[
    ...items.map(item=>({key:item.key,title:item.title,done:item.done,item})),...habits.map(habit=>({key:"habit-"+habit.id,title:habit.title,done:habit.done,habit})),
    ...data.list.map(row=>({...row,done:false,open:true}))];
  const slept=data.week.filter(row=>row.sleep_minutes!==null),average=slept.length?slept.reduce((sum,row)=>sum+(row.sleep_minutes??0),0)/slept.length/60:null;
  const hours=(minutes:number)=>(minutes/60).toLocaleString("it-IT",{maximumFractionDigits:1});
  const left=Math.round((new Date(date.getFullYear()+1,0,1,12).getTime()-date.getTime())/86400000);
  const doneInYear=1-left/((new Date(date.getFullYear()+1,0,1).getTime()-new Date(date.getFullYear(),0,1).getTime())/86400000);
  const sleep=(delta:number)=>track({sleep_minutes:Math.min(1440,Math.max(0,(log.sleep_minutes??(delta>0?420:480))+delta))});
  const streaks=habits.filter(row=>row.streak>1).sort((a,b)=>b.streak-a.streak).slice(0,3);

  return <div className="td">{tabs}
    {error&&<p role="alert" className="td-alert">{error}</p>}
    <div className="td-grid">
      <section className="td-card td-hero" aria-label="Oggi">
        <div><h1><span>{date.toLocaleDateString("it-IT",{month:"short"}).replace(".","")}</span> <em>{date.getDate()}</em></h1>
          <p><b>{hour<13?"Buongiorno":hour<18?"Buon pomeriggio":"Buonasera"}.</b> {date.toLocaleDateString("it-IT",{weekday:"long"})}, {goals.length?`${finished} di ${goals.length} fatte`:"giornata libera"}</p></div>
        <Ring value={share} label={Math.round(share*100)+"% della giornata completato"}><b><Count value={Math.round(share*100)}/><small>%</small></b><small>oggi</small></Ring>
        <footer><span>{left} {left===1?"giorno":"giorni"} al {date.getFullYear()+1}</span><div className="td-bar"><i style={{width:doneInYear*100+"%"}}/></div></footer>
      </section>
      <ClearHead day={day} run={run} onSaved={()=>void load(day)}/>
      <Card icon={Star} title="Top 3" note={`${data.priorities.filter(key=>everything.find(row=>row.key===key)?.done).length}/${data.priorities.length||3}`} className="td-top">
        <ul className="td-list">{data.priorities.map((key,index)=>{const row=everything.find(entry=>entry.key===key);const ready=row&&(row.habit||row.open||(row.item&&completable(row.item)));
          return <li key={key} data-done={row?.done||undefined}>{ready?<Tick done={row.done} busy={busy===key} label={row.title} onClick={()=>row.habit?act(key,()=>dailyApi.habit(row.habit!,day)):row.item?complete(row.item):act(key,()=>academic.toggleTask(Number(key.slice(7))))}/>:<span className="td-dot">{index+1}</span>}
            <span>{row?.title??"Completata o spostata"}</span><button type="button" className="td-x" disabled={busy==="top"} aria-label={"Togli dalle priorità: "+(row?.title??index+1)} onClick={()=>prioritize(data.priorities.filter(item=>item!==key))}><X size={15}/></button></li>;})}</ul>
        {data.priorities.length<3&&(options.length?<select aria-label="Aggiungi una priorità" disabled={busy==="top"} value="" onChange={event=>prioritize([...data.priorities,event.target.value])}><option value="">+ Scegli una priorità</option>{options.map(row=><option key={row.key} value={row.key}>{row.title}</option>)}</select>:!data.priorities.length&&<p className="td-note">Scrivi qualcosa in “Svuota la testa”, poi scegli le tre cose che contano.</p>)}
      </Card>
      <Card icon={CalendarDays} title="Il piano di oggi" note={items.length?`${items.filter(item=>item.done).length} di ${items.filter(completable).length}`:""} className="td-plan">
        <ul className="td-list">{items.map(item=><li key={item.key} data-done={item.done||undefined}><time>{item.time??(item.late?"ieri+":"—")}</time>
          <Link to={item.to}>{item.title}{(item.late||item.detail||item.end)&&<small>{[item.late?"In ritardo":"",item.end?"fino alle "+item.end:"",item.detail].filter(Boolean).join(" · ")}</small>}</Link>
          {completable(item)?<Tick done={item.done} busy={busy===item.key} label={"Completa "+item.title} onClick={()=>complete(item)}/>:<span className="td-dot" aria-hidden="true"/>}</li>)}</ul>
        {!items.length&&<p className="td-note">Nessun impegno oggi.</p>}
        <form onSubmit={event=>{event.preventDefault();const text=adding.trim();if(!text)return;void act("add",async()=>{const rows=await dailyApi.sort(text,day);await dailyApi.saveThoughts(rows.map(row=>row.kind==="task"&&!row.day?{...row,day}:row),day);setAdding("");});}}>
          <input value={adding} maxLength={160} aria-label="Aggiungi a oggi" placeholder="Aggiungi a oggi: pranzo con Sara 13:00" onChange={event=>setAdding(event.target.value)}/><button aria-label="Aggiungi" disabled={!adding.trim()||busy==="add"}><Plus size={17}/></button></form>
      </Card>
      {insights&&(insights.focus.length>0||insights.suggestions.length>0||insights.deadlines.length>0)&&<Card icon={Lightbulb} title="Da dove partire" className="td-advice">
        {insights.suggestions.map(row=><p key={row.text} className="td-alert"><Link to={row.to}>{row.text}</Link></p>)}
        <ul className="td-list">{insights.focus.slice(0,3).map(row=><li key={row.key}><span>{row.title}<small>{row.reasons.slice(0,3).join(" · ")}</small></span>{!data.priorities.includes(row.key)&&data.priorities.length<3&&<button type="button" className="td-x" disabled={busy==="top"} aria-label={"Metti tra le priorità: "+row.title} onClick={()=>prioritize([...data.priorities,row.key])}><Star size={16}/></button>}</li>)}
          {insights.deadlines.filter(row=>!insights.focus.slice(0,3).some(task=>task.title===row.title&&task.due===row.due)).slice(0,4).map(row=><li key={row.kind+row.title+row.due}><Link to={row.to}>{row.title}<small>{row.kind}</small></Link><span className="td-chip" data-near={row.days<=3||undefined}>{inDays(row.days)}</span></li>)}</ul>
        <p className="td-note">Ordine calcolato da scadenze, priorità, durata e dipendenze.</p></Card>}
      <HealthSummary log={log} goal={insights?.targets.steps??8000}/>
      <Card icon={Droplet} title="Acqua" className="td-water"><div className="td-count"><div className="td-glass" aria-hidden="true"><i style={{height:Math.min(100,log.water/WATER_GOAL*100)+"%"}}/></div>
        <p><b>{log.water}</b>/{WATER_GOAL}<small>bicchieri</small></p></div>
        <div className="td-step"><button type="button" aria-label="Togli un bicchiere" disabled={!log.water} onClick={()=>track({water:log.water-1})}><Minus size={17}/></button><button type="button" className="plus" aria-label="Aggiungi un bicchiere" disabled={log.water>=30} onClick={()=>track({water:log.water+1})}><Plus size={17}/></button></div></Card>
      <Card icon={Footprints} title="Movimento" className="td-move"><Ring value={log.move_minutes/MOVE_GOAL} label={log.move_minutes+" minuti di movimento"}><b>{log.move_minutes}</b><small>min</small></Ring>
        <div className="td-step"><button type="button" aria-label="Togli 5 minuti" disabled={!log.move_minutes} onClick={()=>track({move_minutes:Math.max(0,log.move_minutes-5)})}><Minus size={17}/></button><button type="button" className="plus" aria-label="Aggiungi 10 minuti" disabled={log.move_minutes>1430} onClick={()=>track({move_minutes:log.move_minutes+10})}>+10</button></div></Card>
      <Card icon={BedDouble} title="Sonno" note={average!==null?`media ${average.toLocaleString("it-IT",{maximumFractionDigits:1})} h`:""} className="td-sleep">
        <div className="td-row"><p className="td-big"><b>{log.sleep_minutes===null?"–":hours(log.sleep_minutes)}</b> h</p><div className="td-step"><button type="button" aria-label="Mezz’ora di sonno in meno" onClick={()=>sleep(-30)}><Minus size={17}/></button><button type="button" className="plus" aria-label="Mezz’ora di sonno in più" onClick={()=>sleep(30)}><Plus size={17}/></button></div></div>
        <ol className="td-bars">{data.week.map(row=><li key={row.day} aria-label={at(row.day).toLocaleDateString("it-IT",{weekday:"long"})+": "+(row.sleep_minutes===null?"non registrato":hours(row.sleep_minutes)+" ore")}><i data-now={row.day===day||undefined} style={{height:Math.max(4,Math.min(100,(row.sleep_minutes??0)/600*100))+"%"}}/><span aria-hidden="true">{dayLetters[(at(row.day).getDay()+6)%7]}</span></li>)}</ol></Card>
      <Card icon={Repeat} title="Abitudini" note={habits.length?`${habits.filter(row=>row.done).length}/${habits.length} oggi`:""} className="td-habits">
        <ul className="td-list">{habits.map(row=><li key={row.id} data-done={row.done||undefined}><Tick done={row.done} busy={busy==="habit-"+row.id} label={row.title} onClick={()=>act("habit-"+row.id,()=>dailyApi.habit(row,day))}/>
          <span>{row.title}{row.time&&<small>alle {row.time}</small>}</span><span className="td-dots" aria-hidden="true">{row.week.map((done,index)=><i key={index} data-on={done||undefined}/>)}</span><small>{row.streak} g</small></li>)}</ul>
        {!habits.length&&<p className="td-note">Prova a scrivere “leggere ogni sera alle 22” in “Svuota la testa”.</p>}</Card>
      <Card icon={Smile} title="Come stai" className="td-check">{([["mood","Umore",moods],["energy","Energia",energies]] as const).map(([key,label,names])=><div key={key} role="group" aria-label={label}><p>{label}<small>{log[key]?names[log[key]!-1]:""}</small></p>
        <div className="td-levels">{names.map((name,index)=><button key={name} type="button" aria-label={label+": "+name} aria-pressed={log[key]===index+1} onClick={()=>track({[key]:log[key]===index+1?null:index+1})}><i style={{height:6+index*5}}/></button>)}</div></div>)}</Card>
      <Card icon={ListChecks} title="La lista" note={data.list.length?data.list.length+(data.list.length===1?" aperta":" aperte"):""} className="td-open"><ul className="td-list">{data.list.slice(0,8).map(row=><li key={row.key}><Tick done={false} busy={busy===row.key} label={"Completa "+row.title} onClick={()=>act(row.key,()=>academic.toggleTask(Number(row.key.slice(7))))}/><span>{row.title}</span></li>)}</ul>
        {!data.list.length&&<p className="td-note">Nessuna cosa in sospeso senza data.</p>}</Card>
      {!!streaks.length&&<Card icon={Flame} title="Serie" className="td-streaks"><ul>{streaks.map(row=>{const next=[7,14,30,60,100,365].find(mark=>mark>row.streak)??row.streak;return <li key={row.id}><b>{row.streak}</b><span>{row.title}<small>prossimo traguardo: {next}</small><div className="td-bar"><i style={{width:row.streak/next*100+"%"}}/></div></span></li>;})}</ul></Card>}
      <Card icon={PenLine} title="Una riga al giorno" className="td-line"><textarea rows={2} maxLength={280} aria-label="Una riga su oggi" placeholder="Cosa vale la pena ricordare di oggi?" value={line} onChange={event=>setLine(event.target.value)} onBlur={()=>{if(line.trim()!==log.line)track({line:line.trim()});}}/>
        {data.lines.map(row=><p key={row.day} className="td-note"><b>{at(row.day).toLocaleDateString("it-IT",{day:"numeric",month:"short"})}</b> {row.line}</p>)}</Card>
    </div>
  </div>;
}
