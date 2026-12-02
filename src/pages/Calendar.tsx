import PersonalEvents from "./PersonalEvents";
import CalendarWeek from "./CalendarWeek";
import ModuleHeader from "../ModuleHeader";
import {CalendarDays} from "lucide-react";
import {calendarSearch} from "../calendarNavigation";
import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {events, type LifeEvent} from "../coreRecords";
import { localDay, loadSchoolAgenda, type SchoolEntry } from "../schoolAgenda";



function monthKey(date: Date) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
}

export default function Calendar() {
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();
  const requested = params.get("giorno");
  const candidate=requested && /^\d{4}-\d{2}-\d{2}$/.test(requested)?new Date(requested+"T12:00:00"):null;
  const month=candidate && localDay(candidate)===requested?candidate:new Date();
  const daySelected=localDay(month);
  const [personal,setPersonal]=useState<LifeEvent[]|null>(null);
  const [personalError,setPersonalError]=useState(false);
  const [eventAttempt,retryEvents]=useState(0);
  const [createTools,setCreateTools]=useState<HTMLDivElement|null>(null);
  const view=params.get("vista")==="agenda"?"Agenda":params.get("vista")==="settimana"?"Settimana":"Mese";
  const sources=params.get("fonti");
  const showSchool=sources!=="personali" && sources!=="nessuna";
  const showPersonal=sources!=="scuola" && sources!=="nessuna";
  function changeDisplay(key:string,value:string){
    const next=new URLSearchParams(params);
    if(value)next.set(key,value);else next.delete(key);
    setParams(next,{replace:true});
  }
  function changeSources(school:boolean,personal:boolean){
    changeDisplay("fonti",school && personal?"":school?"scuola":personal?"personali":"nessuna");
  }
  useEffect(()=>{
    let active=true;
    setPersonalError(false);
    events.list().then(rows=>{if(active)setPersonal(rows);}).catch(()=>{if(active)setPersonalError(true);});
    return ()=>{active=false;};
  },[eventAttempt]);
  const [entries, setEntries] = useState<SchoolEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    loadSchoolAgenda().then(rows => { if (active) setEntries(rows); }).catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  const key = monthKey(month);
  useEffect(() => {
    if (hash && !loading) document.getElementById(hash.slice(1))?.scrollIntoView?.({ block: "center" });
  }, [hash, loading, key]);
  const days = new Map<string, SchoolEntry[]>();
  for (const entry of entries) {
    if (!entry.date.startsWith(key + "-")) continue;
    const group = days.get(entry.date) ?? [];
    group.push(entry);
    days.set(entry.date, group);
  }
  const selectMonth = (value: Date) => {
    setParams(calendarSearch(params,{giorno:localDay(value)}), {replace:true});
  };
  const shift = (offset: number) => selectMonth(view==="Settimana"
    ? new Date(month.getFullYear(),month.getMonth(),month.getDate()+offset*7,12)
    : new Date(month.getFullYear(), month.getMonth() + offset, 1,12));
  const start=view==="Settimana" ? new Date(month) : new Date(month.getFullYear(),month.getMonth(),1,12);
  start.setDate(start.getDate()-(start.getDay()+6)%7);
  const count=view==="Settimana" ? 7 : 7*Math.ceil(((new Date(month.getFullYear(),month.getMonth(),1).getDay()+6)%7+new Date(month.getFullYear(),month.getMonth()+1,0).getDate())/7);
  const visibleDays=Array.from({length:count},(_,index)=>new Date(start.getFullYear(),start.getMonth(),start.getDate()+index,12));
  const agenda=[
    ...(showSchool?entries:[]).map(e=>({start:e.date,end:e.date,stamp:"",title:e.title,to:"/academic?sezione="+e.source,key:e.key,source:"Scuola"})),
    ...(showPersonal?personal??[]:[]).map(e=>{
      const start=new Date(e.starts_at);
      const end=e.ends_at?new Date(e.ends_at):start;
      // An event ending at midnight occupies the previous day. An instant still has a date.
      const last=new Date(Math.max(start.getTime(),end.getTime()-1));
      return {start:localDay(start),end:localDay(last),stamp:start.toISOString(),title:e.title,
        to:"/calendar?"+calendarSearch(params,view==="Agenda"?{evento:String(e.id),giorno:daySelected}:{evento:String(e.id)}),key:"event-"+e.id,source:"Personali"};
    }),
  ].sort((a,b)=>a.start.localeCompare(b.start)||a.stamp.localeCompare(b.stamp)||a.title.localeCompare(b.title,"it"));
  const daily=agenda.filter(e=>e.start<=daySelected && e.end>=daySelected);
  const upcoming=agenda.filter(e=>e.end>=daySelected);
  const [limit,setLimit]=useState(25);
  useEffect(()=>setLimit(25),[daySelected,sources,view]);
  const pending=(showSchool && loading)||(showPersonal && !personal && !personalError);
  const incomplete=(showSchool && error)||(showPersonal && personalError);
  const button = "rounded-lg border border-line px-3 py-2 hover:bg-raised";
  return <section className="mx-auto max-w-[920px] space-y-4">
    <ModuleHeader icon={CalendarDays} eyebrow="Eventi e scadenze" title="Calendario"
      description="Il tuo mese e la tua settimana, in un solo posto."
      metrics={[{label:"Voci del mese",value:pending||incomplete?null:agenda.filter(e=>e.start<=localDay(new Date(month.getFullYear(),month.getMonth()+1,0)) && e.end>=key+"-01").length},
        {label:"Calendari visibili",value:Number(showSchool)+Number(showPersonal)}]}/>
    <div className="calendar-toolbar"><div className="calendar-pills" role="group" aria-label="Vista calendario">
      {(["Mese","Settimana","Agenda"] as const).map(v=><button key={v} aria-pressed={view===v} onClick={()=>changeDisplay("vista",v==="Mese"?"":v.toLowerCase())}>{v}</button>)}</div>
    <div className="flex flex-wrap items-center gap-2">
      <button className={button} onClick={() => shift(-1)} aria-label={view==="Settimana"?"Settimana precedente":"Mese precedente"}>←</button>
      <button className={button} onClick={() => selectMonth(new Date())}>Oggi</button>
      <button className={button} onClick={() => shift(1)} aria-label={view==="Settimana"?"Settimana successiva":"Mese successivo"}>→</button>
    </div></div>
    {personalError && <p role="alert">Eventi personali indisponibili. <button className={button} onClick={()=>retryEvents(n=>n+1)}>Riprova</button></p>}
    <div className="calendar-workbench">
    {view==="Agenda" ? <section className="calendar-surface calendar-agenda bg-panel" aria-label="Agenda cronologica">
      <header><h2>Agenda</h2><time dateTime={daySelected}>Dal {month.toLocaleDateString("it-IT")}</time></header>
      {pending && <p role="status">Caricamento agenda…</p>}
      {incomplete && <p role="status">I dati di uno dei calendari sono indisponibili.</p>}
      {!pending && !incomplete && !upcoming.length && <p>{showSchool||showPersonal?"Nessun impegno da questa data.":"Seleziona un calendario."}</p>}
      <ol>{upcoming.slice(0,limit).map(e=><li key={e.key} data-source={e.source}>
        <time dateTime={e.start}>{new Date(e.start+"T12:00:00").toLocaleDateString("it-IT",{day:"numeric",month:"short",year:"numeric"})}</time>
        <Link to={e.to}>{e.title}<small>{e.source}</small></Link>
        <span>{e.start<daySelected?"In corso":e.stamp?new Date(e.stamp).toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"}):"Tutto il giorno"}</span>
      </li>)}</ol>
      {upcoming.length>limit && <button className={button} onClick={()=>setLimit(n=>n+25)}>Mostra altri eventi</button>}
    </section> : <section className="calendar-surface bg-panel" aria-label="Griglia calendario">
      <h2 className="calendar-period-title">{view==="Settimana"?"Settimana del "+start.toLocaleDateString("it-IT",{day:"numeric",month:"long"}):month.toLocaleDateString("it-IT",{month:"long",year:"numeric"})}</h2>
      {view==="Mese" && <div className="calendar-grid">{["Lun","Mar","Mer","Gio","Ven","Sab","Dom"].map(d=><small key={d}>{d}</small>)}
        {visibleDays.map(date=>{const day=localDay(date), records=agenda.filter(e=>e.start<=day && e.end>=day);
          return <button key={day} aria-label={day+" · "+records.length+" voci"} aria-pressed={day===daySelected}
            data-outside={!day.startsWith(key)} onClick={()=>selectMonth(date)}><time dateTime={day}>{date.getDate()}</time>
            {records.slice(0,2).map(e=><span key={e.key} className="calendar-entry">{e.title}</span>)}{records.length>2&&<small>+{records.length-2}</small>}</button>;})}</div>}
      {view==="Settimana" && <CalendarWeek days={visibleDays} events={showPersonal?personal??[]:[]} school={showSchool?entries:[]}
        params={params} selected={daySelected} onSelect={selectMonth}/>}
      <div className="calendar-day"><h2>{month.toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"})}</h2>
        {pending ? <p role="status">Caricamento agenda…</p> : !daily.length && <p className="text-mute">{incomplete?"Dati del giorno incompleti.":"Nessuna voce in agenda."}</p>}
        {daily.map(e=><Link className="block text-accent" key={e.key} to={e.to}>{e.title}</Link>)}</div>
    </section>}
    <aside className="calendar-sidebar"><fieldset className="calendar-source-panel bg-panel"><legend>Calendari</legend>
      <label><input type="checkbox" checked={showPersonal} onChange={e=>changeSources(showSchool,e.target.checked)}/> Personali</label>
      <label><input type="checkbox" checked={showSchool} onChange={e=>changeSources(e.target.checked,showPersonal)}/> Scuola</label>
    </fieldset><div ref={setCreateTools} className="calendar-create-slot"/>
      {view!=="Agenda" && <section className="calendar-source-panel bg-panel"><h2>Prossimi eventi</h2>
        {pending && <p role="status">Caricamento…</p>}
        {!pending && !upcoming.length && <p>{incomplete?"Dati incompleti.":"Nessun impegno da questa data."}</p>}
        <ul>{upcoming.slice(0,5).map(e=><li key={e.key}><time dateTime={e.start}>{new Date(e.start+"T12:00:00").toLocaleDateString("it-IT",{day:"numeric",month:"short"})}</time>
          <Link to={e.to}>{e.title}</Link></li>)}</ul>
      </section>}
    </aside></div>
    <PersonalEvents month={key} rows={personal} setRows={setPersonal} loadFailed={personalError} showRegister={view!=="Agenda"}
      createTools={createTools} selectedDay={daySelected}/>
    {(view!=="Agenda" || error || hash) && <><h2 className="text-xl font-semibold">Scadenze scolastiche</h2>
    {loading ? <p role="status">Caricamento…</p> : error ? <p role="alert">Impossibile caricare il calendario. <button className="underline" onClick={() => setAttempt(n => n + 1)}>Riprova</button></p>
      : !days.size ? <p className="text-mute">Nessuna scadenza scolastica in questo mese.</p>
      : Array.from(days, ([date, rows]) => <section key={date} className="rounded-xl border border-line bg-panel p-4">
        <h3 className="mb-2 font-semibold capitalize">{new Date(date + "T12:00:00").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" })}</h3>
        <ul className="divide-y divide-line">{rows.map(row => <li id={row.key} key={row.key} className={"rounded py-2 " + (hash === "#" + row.key ? "bg-raised px-2" : "")}>
          <Link to={"/academic?sezione=" + row.source} className="break-words hover:text-accent">{row.title}</Link><div className="text-sm text-mute">{[row.type, row.course].filter(Boolean).join(" · ")}</div>
        </li>)}</ul>
      </section>)}
    <Link to="/academic" className="inline-block text-accent">Apri Academic</Link></>}
  </section>;
}
