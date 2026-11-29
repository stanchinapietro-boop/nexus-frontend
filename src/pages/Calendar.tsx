import PersonalEvents from "./PersonalEvents";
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
  const [month, setMonth] = useState(() => new Date());
  useEffect(() => {
    if (requested && /^\d{4}-\d{2}-\d{2}$/.test(requested)) {
      const day = new Date(requested + "T12:00:00");
      if (Number.isFinite(day.getTime())) setMonth(day);
    }
  }, [requested]);
  const [personal,setPersonal]=useState<LifeEvent[]|null>(null);
  const [personalError,setPersonalError]=useState(false);
  const [eventAttempt,retryEvents]=useState(0);
  const [view,setView]=useState<"Mese"|"Settimana"|"Agenda">("Mese");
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
    setMonth(value);
    if (params.size || hash) setParams({}, { replace: true });
  };
  const shift = (offset: number) => selectMonth(view==="Settimana"
    ? new Date(month.getFullYear(),month.getMonth(),month.getDate()+offset*7,12)
    : new Date(month.getFullYear(), month.getMonth() + offset, 1,12));
  const start=view==="Settimana" ? new Date(month) : new Date(month.getFullYear(),month.getMonth(),1,12);
  start.setDate(start.getDate()-(start.getDay()+6)%7);
  const count=view==="Settimana" ? 7 : 7*Math.ceil(((new Date(month.getFullYear(),month.getMonth(),1).getDay()+6)%7+new Date(month.getFullYear(),month.getMonth()+1,0).getDate())/7);
  const visibleDays=Array.from({length:count},(_,index)=>new Date(start.getFullYear(),start.getMonth(),start.getDate()+index,12));
  const agenda=[
    ...entries.map(e=>({start:e.date,end:e.date,title:e.title,to:"/academic?sezione="+e.source,key:e.key})),
    ...(personal??[]).map(e=>({start:localDay(new Date(e.starts_at)),end:localDay(new Date(e.ends_at||e.starts_at)),title:e.title,to:"/calendar?evento="+e.id,key:"event-"+e.id})),
  ];
  const daySelected=localDay(month);
  const daily=agenda.filter(e=>e.start<=daySelected && e.end>=daySelected);
  const button = "rounded-lg border border-line px-3 py-2 hover:bg-raised";
  return <section className="mx-auto max-w-[920px] space-y-4">
    <header className="nexus-report-header"><span className="command-date">Eventi e scadenze</span><h1>Calendario</h1></header>
    <div className="command-segments calendar-views" role="group" aria-label="Vista calendario">
      {(["Mese","Settimana","Agenda"] as const).map(v=><button key={v} aria-pressed={view===v} onClick={()=>setView(v)}>{v}</button>)}</div>
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="mr-auto text-xl capitalize">{month.toLocaleDateString("it-IT", { month: "long", year: "numeric" })}</h2>
      <button className={button} onClick={() => shift(-1)} aria-label={view==="Settimana"?"Settimana precedente":"Mese precedente"}>←</button>
      <button className={button} onClick={() => selectMonth(new Date())}>Oggi</button>
      <button className={button} onClick={() => shift(1)} aria-label={view==="Settimana"?"Settimana successiva":"Mese successivo"}>→</button>
    </div>
    {personalError && <p role="alert">Eventi personali indisponibili. <button className={button} onClick={()=>retryEvents(n=>n+1)}>Riprova</button></p>}
    {view!=="Agenda" && <section className="calendar-surface bg-panel" aria-label="Griglia calendario">
      <div className="calendar-grid">{["Lun","Mar","Mer","Gio","Ven","Sab","Dom"].map(d=><small key={d}>{d}</small>)}
        {visibleDays.map(date=>{const day=localDay(date), records=agenda.filter(e=>e.start<=day && e.end>=day);
          return <button key={day} aria-label={day+" · "+records.length+" voci"} aria-pressed={day===daySelected}
            data-outside={!day.startsWith(key)} onClick={()=>selectMonth(date)}><time dateTime={day}>{date.getDate()}</time>
            {records.slice(0,2).map(e=><span key={e.key} className="calendar-entry">{e.title}</span>)}{records.length>2&&<small>+{records.length-2}</small>}</button>;})}</div>
      <div className="calendar-day"><h2>{month.toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"})}</h2>
        {loading || !personal && !personalError ? <p role="status">Caricamento agenda…</p> : !daily.length && <p className="text-mute">{error||personalError?"Dati del giorno incompleti.":"Nessuna voce in agenda."}</p>}
        {daily.map(e=><Link className="block text-accent" key={e.key} to={e.to}>{e.title}</Link>)}</div>
    </section>}
    <PersonalEvents month={key} rows={personal} setRows={setPersonal} loadFailed={personalError}/>
    <h2 className="text-xl font-semibold">Scadenze scolastiche</h2>
    {loading ? <p role="status">Caricamento…</p> : error ? <p role="alert">Impossibile caricare il calendario. <button className="underline" onClick={() => setAttempt(n => n + 1)}>Riprova</button></p>
      : !days.size ? <p className="text-mute">Nessuna scadenza scolastica in questo mese.</p>
      : Array.from(days, ([date, rows]) => <section key={date} className="rounded-xl border border-line bg-panel p-4">
        <h3 className="mb-2 font-semibold capitalize">{new Date(date + "T12:00:00").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" })}</h3>
        <ul className="divide-y divide-line">{rows.map(row => <li id={row.key} key={row.key} className={"rounded py-2 " + (hash === "#" + row.key ? "bg-raised px-2" : "")}>
          <Link to={"/academic?sezione=" + row.source} className="break-words hover:text-accent">{row.title}</Link><div className="text-sm text-mute">{[row.type, row.course].filter(Boolean).join(" · ")}</div>
        </li>)}</ul>
      </section>)}
    <Link to="/academic" className="inline-block text-accent">Apri Academic</Link>
  </section>;
}
