import { Children, isValidElement, useState, type ReactNode } from "react";
import { setPrefs, usePrefs } from "./prefs";
import type { CardPlacement } from "./cardLayouts";

type Slot={id:string;title:string;children:ReactNode;wide?:boolean;filtered?:boolean};
export function ModuleCard({children}:Slot){return <>{children}</>}
const button="rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-40";
export function ModuleCards({group,children}:{group:string;children:ReactNode}){
  const prefs=usePrefs();
  const slots=Children.toArray(children).flatMap(node=>isValidElement<Slot>(node)&&node.type===ModuleCard?[node.props]:[]);
  const defaults=slots.map(s=>({id:s.id,visible:true,wide:s.wide??false}));
  const saved=prefs.cardLayouts[group]??[];
  const rows=[...saved.filter(r=>slots.some(s=>s.id===r.id)),...defaults.filter(r=>!saved.some(s=>s.id===r.id))];
  const [draft,setDraft]=useState<CardPlacement[]|null>(null);
  const [baseline,setBaseline]=useState("");
  const conflict=!!draft && baseline!==JSON.stringify([prefs.activeProfile,saved]);
  function change(id:string,patch:Partial<CardPlacement>){
    setDraft((draft??rows).map(row=>row.id===id?{...row,...patch}:row));
  }
  function move(index:number,target:number){
    const next=[...(draft??rows)];next.splice(target,0,...next.splice(index,1));setDraft(next);
  }
  return <div className="space-y-3">
    <button type="button" aria-expanded={!!draft} className={button} onClick={()=>{setBaseline(JSON.stringify([prefs.activeProfile,saved]));setDraft(draft?null:rows);}}>Organizza schede</button>
    {draft && <fieldset className="space-y-2 rounded-xl border border-line p-3"><legend>Schede del modulo</legend>
      {draft.map((r,i)=><div key={r.id} className="flex flex-wrap items-center gap-2">
        <label className="mr-auto"><input type="checkbox" checked={r.visible} onChange={()=>change(r.id,{visible:!r.visible})}/> {slots.find(s=>s.id===r.id)?.title}</label>
        <button type="button" className={button} aria-pressed={r.wide} onClick={()=>change(r.id,{wide:!r.wide})}>Intera larghezza</button>
        <button type="button" aria-label={"Alza "+r.id} className={button} disabled={!i} onClick={()=>move(i,i-1)}>↑</button>
        <button type="button" aria-label={"Abbassa "+r.id} className={button} disabled={i+1===draft.length} onClick={()=>move(i,i+1)}>↓</button>
      </div>)}
      <div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={conflict} onClick={()=>{setPrefs({cardLayouts:{...prefs.cardLayouts,[group]:draft}});setDraft(null);}}>Salva schede</button>
      <button type="button" className={button} onClick={()=>setDraft(null)}>Annulla</button><button type="button" className={button} onClick={()=>setDraft(defaults)}>Ripristina schede</button></div>
      {conflict && <p role="alert">Il layout è cambiato su un altro dispositivo. Riapri l’editor.</p>}
    </fieldset>}
    <div className="grid gap-4 md:grid-cols-2">{(draft??rows).map(r=>{
      const slot=slots.find(s=>s.id===r.id);
      if(!slot)return null;
      return <div key={r.id} data-module-card={r.id} hidden={!r.visible||slot.filtered} className={"min-w-0 "+(r.wide?"md:col-span-2":"")}>{slot.children}</div>;
    })}</div>
  </div>;
}
