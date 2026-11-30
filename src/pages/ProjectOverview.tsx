import {useEffect, useState, type FormEvent} from "react";
import {Link} from "react-router-dom";
import {localDay, req} from "../api";
import {projectStates, type Project, type ProjectFields} from "../coreRecords";

const groups = {
  active: {title:"Attivi", statuses:["active","planning"]},
  paused: {title:"In pausa", statuses:["paused"]},
  completed: {title:"Completati", statuses:["completed","archived"]},
  idea: {title:"Idee", statuses:["idea"]},
};
type Group = keyof typeof groups;
type Props = {
  projects: Project[];
  busy: boolean;
  onCreate: (fields:ProjectFields)=>Promise<void>;
  onExpand: (fields:ProjectFields)=>void;
};

export default function ProjectOverview({projects,busy,onCreate,onExpand}:Props) {
  const [group,setGroup]=useState<Group>("active");
  const [recent,setRecent]=useState(false);
  const [search,setSearch]=useState("");
  const [title,setTitle]=useState("");
  const [deadline,setDeadline]=useState("");
  const [milestone,setMilestone]=useState("");
  const [status,setStatus]=useState<Project["status"]>("active");
  const [taskCount,setTaskCount]=useState<number|null>(null);
  const [failed,setFailed]=useState(false);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setFailed(false);
    req<{count:number}>("/planner/projects/linked-task-count",{signal:controller.signal})
      .then(result=>{if(!controller.signal.aborted)setTaskCount(result.count);})
      .catch(()=>{if(!controller.signal.aborted)setFailed(true);});
    return ()=>controller.abort();
  },[attempt]);
  const today=new Date();
  const lastWeek=new Date(today);
  lastWeek.setDate(today.getDate()-7);
  const nextWeek=new Date(today);
  nextWeek.setDate(today.getDate()+7);
  const open=projects.filter(p=>p.status!=="completed" && p.status!=="archived");
  const due=open.filter(p=>p.target_date && p.target_date>=localDay(today) && p.target_date<=localDay(nextWeek));
  const visible=projects.filter(p=>groups[group].statuses.includes(p.status)
    && (!recent || new Date(p.updated_at)>=lastWeek)
    && p.title.toLocaleLowerCase("it").includes(search.trim().toLocaleLowerCase("it")));
  const steps=open.filter(p=>p.milestone).sort((a,b)=>(a.target_date??"9999").localeCompare(b.target_date??"9999"));
  const fields:ProjectFields={title:title.trim(),target_date:deadline||null,status,milestone:milestone.trim(),description:"",progress:0};
  function create(e:FormEvent){
    e.preventDefault();
    if(fields.title && !busy)void onCreate(fields);
  }
  return <div className="project-overview">
    <div className="project-groups" role="group" aria-label="Gruppo di progetti">
      {(Object.keys(groups) as Group[]).map(key=><button key={key} aria-pressed={key===group}
        onClick={()=>setGroup(key)}>{groups[key].title}</button>)}
    </div>
    <div className="project-period" role="group" aria-label="Attività recente dei progetti">
      <button aria-pressed={!recent} onClick={()=>setRecent(false)}>Tutti</button>
      <button aria-pressed={recent} title="Aggiornati negli ultimi sette giorni" onClick={()=>setRecent(true)}>Recenti</button>
    </div>
    <dl className="project-metrics">
      <div><dt>Attivi</dt><dd>{projects.filter(p=>p.status==="active").length}</dd><small>Progetti aperti</small></div>
      <div><dt>Task collegati</dt><dd>{taskCount??"—"}</dd>{failed?<button onClick={()=>setAttempt(n=>n+1)}>Riprova conteggio</button>:<small>Attività scolastiche</small>}</div>
      <div><dt>In scadenza</dt><dd>{due.length}</dd><small>Entro 7 giorni</small></div>
    </dl>
    <div className="project-columns">
      <div>
        <form className="project-panel" onSubmit={create} aria-label="Nuovo progetto">
          <h2>Nuovo progetto</h2>
          <fieldset disabled={busy}>
            <input aria-label="Nome del progetto" placeholder="Nome" required maxLength={200} value={title} onChange={e=>setTitle(e.target.value)}/>
            <input aria-label="Scadenza del progetto" type="date" value={deadline} onChange={e=>setDeadline(e.target.value)}/>
            <select aria-label="Stato iniziale" value={status} onChange={e=>setStatus(e.target.value as Project["status"])}>
              {Object.entries(projectStates).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
            <input aria-label="Prima milestone" placeholder="Prossima milestone" maxLength={200} value={milestone} onChange={e=>setMilestone(e.target.value)}/>
            <button type="button" className="project-more" onClick={()=>onExpand(fields)}>Altri campi</button>
            <button type="submit" className="project-create">+ Crea progetto</button>
          </fieldset>
        </form>
        <section className="project-panel"><h2>Prossimi passi</h2>
          {steps.length?<ul>{steps.map(p=><li key={p.id}><Link to={"/projects?id="+p.id}>{p.milestone}</Link><small>{p.title}</small></li>)}</ul>:<p>Nessuna milestone in programma.</p>}
        </section>
      </div>
      <section className="project-panel"><header><h2>{group==="active"?"Progetti in corso":groups[group].title}</h2>
        <input type="search" aria-label="Cerca progetti" placeholder="Cerca…" value={search} onChange={e=>setSearch(e.target.value)}/></header>
        {visible.length?<ul>{visible.map(p=><li key={p.id}><Link to={"/projects?id="+p.id}>{p.title}</Link><small>{projectStates[p.status]} · {p.progress}%</small></li>)}</ul>:
          <p>{projects.length?"Nessun progetto corrispondente.":"Nessun progetto ancora."}</p>}
      </section>
    </div>
  </div>;
}
