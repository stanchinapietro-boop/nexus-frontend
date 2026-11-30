import {useEffect, useState} from "react";
import {Link} from "react-router-dom";
import {req} from "../api";
import type {LifeEvent} from "../coreRecords";

type Page = {events: LifeEvent[]; has_more: boolean};
const date = new Intl.DateTimeFormat("it-IT", {dateStyle:"medium", timeStyle:"short"});

export default function ProjectAgenda({projectId}:{projectId:number}) {
  const [anchor] = useState(()=>new Date().toISOString());
  const [period,setPeriod] = useState<"upcoming"|"history">("upcoming");
  const [offset,setOffset] = useState(0);
  const [page,setPage] = useState<Page|null>(null);
  const [failed,setFailed] = useState(false);
  const [attempt,setAttempt] = useState(0);
  useEffect(()=>{
    const controller = new AbortController();
    setPage(null);
    setFailed(false);
    const query = new URLSearchParams({period, anchor, offset:String(offset)});
    req<Page>(`/planner/projects/${projectId}/agenda?${query}`, {signal:controller.signal})
      .then(result=>{if(!controller.signal.aborted)setPage(result);})
      .catch(()=>{if(!controller.signal.aborted)setFailed(true);});
    return ()=>controller.abort();
  },[projectId,period,anchor,offset,attempt]);

  return <section className="project-agenda" aria-label="Agenda del progetto">
    <header><h3>Agenda del progetto</h3>
      <div className="project-views" role="group" aria-label="Periodo degli eventi">
        {(["upcoming","history"] as const).map(value=><button key={value} aria-pressed={value===period}
          onClick={()=>{setPeriod(value);setOffset(0);}}>{value==="upcoming"?"In programma":"Storico"}</button>)}
      </div>
    </header>
    {failed ? <p role="alert">Caricamento degli eventi non riuscito. <button onClick={()=>setAttempt(n=>n+1)}>Riprova</button></p>
      : !page ? <p role="status">Caricamento eventi…</p>
      : page.events.length===0 ? <p>{period==="history"?"Nessun evento passato collegato.":"Nessun evento in programma collegato."}</p>
      : <ol>{page.events.map(event=><li key={event.id}><Link to={`/calendar?evento=${event.id}`}>{event.title}</Link>
        <time dateTime={event.starts_at}>{date.format(new Date(event.starts_at))}</time></li>)}</ol>}
    {(offset>0 || page?.has_more) && <nav aria-label="Pagine degli eventi">
      <button disabled={offset===0 || !page} onClick={()=>setOffset(n=>n-12)}>Precedenti</button>
      <button disabled={!page?.has_more} onClick={()=>setOffset(n=>n+12)}>Successivi</button>
    </nav>}
  </section>;
}
