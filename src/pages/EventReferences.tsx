import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { academic } from "../api";
import { projects } from "../coreRecords";
import { btn, field, read, write } from "../planner";

type References = {project_id:number|null;source_key:string|null};
type Choice = {id:number;title:string};

export default function EventReferences({id}:{id:number}) {
  const [saved,setSaved] = useState<References|null>(null);
  const [draft,setDraft] = useState<References|null>(null);
  const [choices,setChoices] = useState<{projects:Choice[];tasks:Choice[]} | null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [attempt,retry] = useState(0);
  const path = "events/"+id+"/references";
  useEffect(()=>{
    let active=true;
    setError("");setSaved(null);setDraft(null);setChoices(null);
    Promise.all([read<References>(path),projects.list(),academic.tasks()]).then(([refs,projects,tasks])=>{
      if(active){setSaved(refs);setDraft(refs);setChoices({projects,tasks});}
    }).catch(()=>{if(active)setError("Impossibile leggere i collegamenti.");});
    return ()=>{active=false;};
  },[path,attempt]);
  async function save(event:FormEvent) {
    event.preventDefault();
    if(!draft || !saved || busy)return;
    setBusy(true);setError("");
    try {
      const next=await write<References>(path,"PUT",{expected:saved,references:draft});
      setSaved(next);setDraft(next);
    } catch(e) {setError((e as Error).message || "Salvataggio non riuscito.");}
    finally {setBusy(false);}
  }
  const currentTask = choices?.tasks.find(t=>"school-"+t.id===saved?.source_key);
  const currentProject = choices?.projects.find(p=>p.id===saved?.project_id);
  return <section className="space-y-3 border-t border-line pt-3"><h3 className="font-semibold">Collegamenti evento</h3>
    {error && <p role="alert">{error} <button className={btn} onClick={()=>retry(n=>n+1)}>Ricarica collegamenti</button></p>}
    {!draft || !choices ? !error && <p role="status">Caricamento collegamenti…</p> :
      <form onSubmit={save}><fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        <label>Progetto collegato<select className={field} value={draft.project_id??""} onChange={e=>setDraft({...draft,project_id:e.target.value?Number(e.target.value):null})}>
          <option value="">Nessuno</option>{choices.projects.map(p=><option value={p.id} key={p.id}>{p.title}</option>)}</select></label>
        <label>Attività collegata<select className={field} value={draft.source_key??""} onChange={e=>setDraft({...draft,source_key:e.target.value||null})}>
          <option value="">Nessuna</option>{saved?.source_key && !currentTask && <option value={saved.source_key}>Riferimento Planner · {saved.source_key}</option>}
          {choices.tasks.map(t=><option value={"school-"+t.id} key={t.id}>{t.title}</option>)}</select></label>
        <button className={btn} disabled={draft.project_id===saved?.project_id && draft.source_key===saved?.source_key}>Salva collegamenti</button>
      </fieldset></form>}
    {currentProject && <Link className="block text-accent" to={"/projects?id="+currentProject.id}>{currentProject.title}</Link>}
    {currentTask && <Link className="block text-accent" to={"/academic?sezione=activities&attivita="+currentTask.id}>{currentTask.title}</Link>}
  </section>;
}
