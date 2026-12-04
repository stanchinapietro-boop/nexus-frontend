import {useEffect, useState} from "react";
import {req} from "./api";
import {btn, field, panel} from "./planner";
import {useDraftHistory} from "./useDraftHistory";

const actions={note:"Crea nota",project:"Crea progetto",task:"Crea attività scolastica"} as const;
type Rule={enabled:boolean; tag:string; action:keyof typeof actions; version:number};

export default function InboxRuleEditor(){
  const [saved,setSaved]=useState<Rule|null>(null);
  const [busy,setBusy]=useState(false),[unavailable,setUnavailable]=useState(false);
  const [attempt,retry]=useState(0),[error,setError]=useState("");
  const history=useDraftHistory<Rule>();
  const {value:draft,reset}=history;
  useEffect(()=>{
    const controller=new AbortController();
    setError("");setUnavailable(false);setSaved(null);reset(null);
    req<Rule|null>("/automations/inbox",{signal:controller.signal}).then(rule=>{
      if(!controller.signal.aborted){setUnavailable(rule===null);setSaved(rule);reset(rule);}
    }).catch(err=>{if(!controller.signal.aborted)setError(err.message);});
    return ()=>controller.abort();
  },[attempt,reset]);
  async function save(){
    if(!draft || busy)return;
    setBusy(true);setError("");
    try{
      const rule=await req<Rule>("/automations/inbox",{method:"PUT",body:JSON.stringify(draft)});
      setSaved(rule);reset(rule);
    }catch(err){setError((err as Error).message);}
    finally{setBusy(false);}
  }
  const dirty=draft && saved && (draft.enabled!==saved.enabled || draft.tag.trim()!==saved.tag || draft.action!==saved.action);
  return <section className={panel} aria-labelledby="inbox-rule-title">
    <h2 className="font-semibold" id="inbox-rule-title">Smistamento Inbox</h2>
    <p className="my-2 text-sm text-mute">Applica il tag a una nuova voce Inbox. La regola crea il record collegato e segna la voce come completata. Le voci con una destinazione esplicita seguono la scelta originale.</p>
    {error && <p role="alert">{error} <button type="button" className={btn} onClick={()=>retry(n=>n+1)}>Ricarica regola Inbox</button></p>}
    {unavailable && <p>Smistamento automatico indisponibile in questo archivio.</p>}
    {!error && !draft && !unavailable && <p role="status">Caricamento regola Inbox…</p>}
    {draft && <form onSubmit={e=>{e.preventDefault();void save();}}>
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        <label>Tag della nuova voce<input className={field} required={draft.enabled} maxLength={48} pattern="[^,]+" value={draft.tag}
          onChange={e=>history.edit({...draft,tag:e.target.value})}/></label>
        <label>Azione Inbox<select className={field} value={draft.action}
          onChange={e=>history.edit({...draft,action:e.target.value as Rule["action"]})}>
          {Object.entries(actions).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        {draft.action==="task" && <p className="sm:col-span-2 text-sm text-mute">Academic accetta titoli fino a 160 caratteri e testi fino a 1.000. Le voci più lunghe restano da elaborare in Inbox.</p>}
        <label className="sm:col-span-2"><input type="checkbox" checked={draft.enabled} onChange={e=>history.edit({...draft,enabled:e.target.checked})}/> Attiva smistamento Inbox</label>
        <div className="sm:col-span-2 flex flex-wrap gap-2">
          <button className={btn} disabled={!dirty || (draft.enabled && !draft.tag.trim()) || draft.tag.includes(",")}>Salva regola Inbox</button>
          <button className={btn} type="button" disabled={!history.canUndo} onClick={history.undo}>Annulla modifica Inbox</button>
          <button className={btn} type="button" disabled={!history.canRedo} onClick={history.redo}>Ripeti modifica Inbox</button>
        </div>
      </fieldset>
      <p className="mt-2 text-sm" role="status">{busy?"Salvataggio…":dirty?"Modifiche da salvare":saved?.enabled?"Smistamento attivo":"Smistamento disattivato"}</p>
    </form>}
  </section>;
}
