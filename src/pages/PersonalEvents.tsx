import {localDay,req} from "../api";
import {calendarInterval,calendarSearch} from "../calendarNavigation";
import {createPortal} from "react-dom";
import { useEffect, useRef, useState, type Dispatch, type SetStateAction, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import EventReferences from "./EventReferences";
import { events, type LifeEvent } from "../coreRecords";
const frequencies={daily:"Giornaliera",weekly:"Settimanale",monthly:"Mensile"} as const;
type Frequency=keyof typeof frequencies;
type SeriesInfo={frequency:Frequency;position:number;occurrences:number;timezone:string};
type Capabilities={available:boolean;edit?:boolean;until?:boolean};
type Snapshot={revision:string;event:LifeEvent;timezone:string;following:number;total:number};
type Scope="single"|"following"|"all";
const blank = {title:"", start:"", end:"", location:"", description:"", category:"personal"};
const field = "mt-1 block w-full rounded-lg border border-line bg-ink p-2";
const button = "rounded-lg border border-line px-3 py-2 text-sm hover:bg-raised";
function localInput(stamp: string) {
  const d = new Date(stamp);
  return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function parseLocal(value:string, original?:string|null) {
  // An unchanged minute may contain seconds or the second occurrence of the autumn hour.
  if(original && localInput(original)===value)return original;
  const stamp=new Date(value).toISOString();
  if(localInput(stamp)!==value)throw new Error("Orario locale non valido. Verifica il cambio dell’ora.");
  return stamp;
}
type Props={month:string; rows:LifeEvent[]|null; setRows:Dispatch<SetStateAction<LifeEvent[]|null>>; loadFailed:boolean;
  showRegister:boolean; createTools:HTMLDivElement|null; selectedDay:string};
export default function PersonalEvents({ month, rows, setRows, loadFailed, showRegister, createTools, selectedDay }:Props) {
  const [params,setParams] = useSearchParams();
  const id = params.get("evento");
  function returnToCalendar(){setParams(calendarSearch(params,{giorno:params.get("giorno")||localDay()}));}
  const [draft,setDraft] = useState<typeof blank | null>(null);
  const [editing,setEditing] = useState<number | null>(null);
  const [capabilities,setCapabilities]=useState<Capabilities|null>(null);
  const available=capabilities?.available;
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
  const [scope,setScope]=useState<Scope>("single");
  const [capabilityError,setCapabilityError]=useState(false),[attempt,retry]=useState(0);
  const [frequency,setFrequency]=useState<Frequency|"">("");
  const [occurrences,setOccurrences]=useState(4);
  const [endByDate,setEndByDate]=useState(false);
  const [until,setUntil]=useState("");
  const [info,setInfo]=useState<SeriesInfo|null>(null);
  const request=useRef<{body:string;id:string}|null>(null);
  const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  useEffect(()=>{
    const controller=new AbortController();
    setCapabilityError(false);
    req<Capabilities>("/life/event-series/capabilities?details=true",{signal:controller.signal}).then(v=>{
      if(!controller.signal.aborted)setCapabilities(v);
    }).catch(()=>{if(!controller.signal.aborted)setCapabilityError(true);});
    return ()=>controller.abort();
  },[attempt]);
  useEffect(()=>{
    const controller=new AbortController();
    setInfo(null);
    if(available && id)req<SeriesInfo|null>("/life/event-series/occurrences/"+encodeURIComponent(id),{signal:controller.signal})
      .then(value=>{if(!controller.signal.aborted)setInfo(value);}).catch(()=>{if(!controller.signal.aborted)setError("Informazioni sulla serie indisponibili.");});
    return ()=>controller.abort();
  },[id,available]);
  function newDraft(){
    setSnapshot(null);setScope("single");setEndByDate(false);setUntil("");setError("");
    setEditing(null);setDraft({...blank,start:selectedDay+"T09:00"});setFrequency("");setOccurrences(4);request.current=null;
  }
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  async function edit(row:LifeEvent){
    if(busy)return;
    setBusy(true);setError("");
    try {
      const current=capabilities?.edit
        ? await req<Snapshot|null>("/life/event-series/occurrences/"+row.id+"/edit")
        : null;
      const r=current?.event??row;
      setSnapshot(current);setScope("single");setEditing(r.id);
      setDraft({title:r.title,start:localInput(r.starts_at),end:r.ends_at?localInput(r.ends_at):"",
        location:r.location,description:r.description,category:r.category});
    } catch {setError("Impossibile rileggere l’evento. Riprova la modifica.");}
    finally {setBusy(false);}
  }
  useEffect(()=>{
    if(params.has("nuovo")) { newDraft(); setParams(calendarSearch(params,{giorno:selectedDay}), {replace:true}); }
  },[params,setParams]);
  useEffect(() => {
    const selected = rows?.find(row => String(row.id) === id);
    if (selected && !params.has("giorno")) setParams(calendarSearch(params,{evento:String(selected.id),giorno:localInput(selected.starts_at).slice(0,10)}), {replace:true});
  }, [rows,id,params,setParams]);
  async function save(e: FormEvent) {
    e.preventDefault(); if (!draft || busy) return;
    if(!draft.title.trim()){setError("Inserisci un titolo.");return;}
    setBusy(true);setError("");
    try {
      const original=snapshot?.event??rows?.find(r=>r.id===editing);
      const event={title:draft.title,category:draft.category,location:draft.location,description:draft.description,
        starts_at:parseLocal(draft.start,original?.starts_at),ends_at:draft.end?parseLocal(draft.end,original?.ends_at):null};
      if(event.ends_at && Date.parse(event.ends_at)<Date.parse(event.starts_at))throw new Error("La fine precede l’inizio.");
      let stored:LifeEvent[];
      if(editing===null && frequency){
        const payload={event,frequency,...(endByDate?{until}:{occurrences}),timezone};
        const body=JSON.stringify(payload);
        if(request.current?.body!==body)request.current={body,id:crypto.randomUUID()};
        stored=await req<LifeEvent[]>("/life/event-series",{method:"POST",body:JSON.stringify({...payload,id:request.current.id})});
      } else if(editing!==null && snapshot){
        stored=await req<LifeEvent[]>("/life/event-series/occurrences/"+editing,
          {method:"PUT",body:JSON.stringify({revision:snapshot.revision,scope,event})});
      } else stored=[await events.save(editing,event)];
      const ids=new Set(stored.map(row=>row.id));
      setRows(old=>[...(old??[]).filter(r=>!ids.has(r.id)),...stored].sort((a,b)=>a.starts_at.localeCompare(b.starts_at)));
      const selected=stored.find(r=>r.id===editing)??stored[0];
      setDraft(null);setSnapshot(null);
      setParams(calendarSearch(params,selected?{evento:String(selected.id),giorno:localInput(selected.starts_at).slice(0,10)}:{giorno:draft.start.slice(0,10)}));
    } catch(reason) {
      const detail=reason instanceof Error?reason.message:"Salvataggio non riuscito.";
      setError(detail+" I campi sono ancora disponibili.");
    } finally {setBusy(false);}
  }
  async function remove(row: LifeEvent) {
    if (busy || !window.confirm("Eliminare l’evento «"+row.title+"»?")) return;
    setBusy(true);setError("");
    try {await events.remove(row.id);setRows(old=>(old??[]).filter(r=>r.id!==row.id));returnToCalendar();}
    catch {setError("Eliminazione non riuscita.");} finally {setBusy(false);}
  }
  const visible=rows?.filter(row=>{
    if(id)return String(row.id)===id;
    const {start,end}=calendarInterval(row);
    return start.slice(0,7)<=month && end.slice(0,7)>=month;
  });
  const createButton=!draft && createTools && createPortal(
    <button disabled={busy} className="calendar-create-button" onClick={newDraft}>Nuovo evento</button>,createTools);
  if(!draft && !id && !showRegister && !error)return createButton;
  return <section className="space-y-3 rounded-xl border border-line bg-panel p-4"><header className="flex flex-wrap items-center justify-between gap-2">
    <h2 className="text-xl font-semibold">Eventi personali</h2>{createButton}</header>
    {error && <p role="alert">{error}</p>}
    {draft ? <form onSubmit={save}><fieldset disabled={busy} className="min-w-0 space-y-2">
      {snapshot && <div className="rounded-lg border border-line p-3">
        <label className="block">Applica modifiche a<select className={field} value={scope} onChange={e=>setScope(e.target.value as Scope)}>
          <option value="single">Solo questo evento</option>
          {snapshot.following>1 && <option value="following">Questo e i successivi ({snapshot.following})</option>}
          {snapshot.total>1 && <option value="all">Intera serie ({snapshot.total})</option>}
        </select></label>
        {scope!=="single" && <p className="mt-2 text-sm text-mute">Verranno applicate solo le modifiche a questi campi.
          Gli orari si spostano dello stesso intervallo nel fuso {snapshot.timezone}. Gli eventi eliminati restano esclusi.</p>}
      </div>}
      <label className="block">Titolo<input required autoFocus maxLength={180} value={draft.title} className={field} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
      <label className="block">Inizio<input type="datetime-local" required value={draft.start} className={field} onChange={e=>setDraft({...draft,start:e.target.value})}/></label>
      <label className="block">Fine<input type="datetime-local" value={draft.end} className={field} onChange={e=>setDraft({...draft,end:e.target.value})}/></label>
      {editing===null && available===false && <p className="text-sm text-mute">Ricorrenze non ancora disponibili su questo archivio. Puoi salvare un evento singolo.</p>}
      {editing===null && capabilityError && <p role="alert">Verifica ricorrenze indisponibile. <button type="button" className={button} onClick={()=>retry(n=>n+1)}>Riprova verifica</button></p>}
      {editing===null && available && <>
        <label className="block">Ripetizione<select aria-label="Ripetizione" className={field} value={frequency} onChange={e=>setFrequency(e.target.value as Frequency|"")}>
          <option value="">Nessuna</option>{Object.entries(frequencies).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
        {frequency && <>
          {capabilities?.until && <label className="block">Fine ripetizione<select className={field} value={endByDate?"date":"count"} onChange={e=>setEndByDate(e.target.value==="date")}>
            <option value="count">Dopo un numero di eventi</option>
            <option value="date">Entro una data</option>
          </select></label>}
          {endByDate?<label className="block">Fino al giorno incluso<input className={field} type="date" min={draft.start.slice(0,10)} required value={until}
            onChange={e=>setUntil(e.target.value)}/></label>:<label className="block">Numero di eventi<input className={field} type="number" min={2} max={104} required value={occurrences||""}
            onChange={e=>setOccurrences(Number(e.target.value))}/></label>}
          <p className="text-sm text-mute">Da 2 a 104 eventi, incluso il primo. Ora locale · {timezone}.
            {frequency==="monthly" && " Nei mesi più brevi si usa l’ultimo giorno del mese."}</p></>}
      </>}
      <label className="block">Categoria<input required maxLength={30} className={field} value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}/></label>
      <label className="block">Luogo<input maxLength={180} value={draft.location} className={field} onChange={e=>setDraft({...draft,location:e.target.value})}/></label>
      <label className="block">Descrizione<textarea maxLength={4000} value={draft.description} className={field} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
      <div className="flex flex-wrap gap-2"><button className={button}>{busy?"Salvataggio…":scope==="single"?"Salva evento":"Aggiorna "+(scope==="all"?snapshot?.total:snapshot?.following)+" eventi"}</button>
        <button className={button} type="button" onClick={()=>{setDraft(null);setError("");}}>Annulla</button></div>
    </fieldset></form> : (id || showRegister) && <>
      {id && <button className="text-sm text-accent" onClick={returnToCalendar}>{params.get("vista")==="agenda"?"Torna all’agenda":"Tutti gli eventi del mese"}</button>}
      {!rows && !error && !loadFailed && <p role="status">Caricamento…</p>}{visible?.length===0 && <p className="text-mute">{id?"Evento non disponibile.":"Nessun evento personale in questo mese."}</p>}
      {visible?.map(r=><article key={r.id} className="space-y-2 border-t border-line py-2"><h3 className="break-words font-semibold"><button className="text-left hover:text-accent" onClick={()=>setParams(calendarSearch(params,{evento:String(r.id)}))}>{r.title}</button></h3>
        <p className="text-sm text-mute">{new Date(r.starts_at).toLocaleString("it-IT")}{r.ends_at && " – "+new Date(r.ends_at).toLocaleString("it-IT")}{r.location && " · "+r.location}</p>
        {id && info && <p className="text-sm text-accent">Serie {frequencies[info.frequency].toLowerCase()} · evento {info.position} di {info.occurrences} · {info.timezone}</p>}
        {r.description && <p className="whitespace-pre-wrap break-words">{r.description}</p>}<div className="flex gap-2">
          <button disabled={busy || (!capabilities && !capabilityError)} className={button} onClick={()=>void edit(r)}>Modifica evento</button>
          <button disabled={busy} className={button} onClick={()=>void remove(r)}>Elimina evento</button></div>{id && <EventReferences key={r.id} id={r.id}/>}</article>)}</>}
  </section>;
}
