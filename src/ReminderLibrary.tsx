import {useState} from "react";
import {usePrefs,setPrefs} from "./prefs";
import type {ReminderTemplate} from "./reminderTemplates";
import {btn,field} from "./planner";
type Conditions=Omit<ReminderTemplate,"name">;
export default function ReminderLibrary({conditions,load}:{conditions:Conditions;load:(value:Conditions)=>void}){
  const {reminderTemplates}=usePrefs();
  const [name,setName]=useState("");
  const title=name.trim();
  function save(){
    setPrefs({reminderTemplates:[...reminderTemplates,{name:title,category:conditions.category.trim(),lead_minutes:conditions.lead_minutes}]});
    setName("");
  }
  return <details className="rounded-xl border border-line p-3"><summary className="cursor-pointer font-medium">Libreria delle regole</summary>
    <p className="my-2 text-sm text-mute">Salva varianti del promemoria. Carica una variante nell’editor per esaminarla prima di applicarla al calendario.</p>
    <ul>{reminderTemplates.map(t=><li key={t.name} className="flex flex-wrap items-center gap-2 py-1">
      <strong>{t.name}</strong> · {t.lead_minutes} min · {t.category||"Tutte le categorie"}
      <button className={btn} type="button" onClick={()=>load({category:t.category,lead_minutes:t.lead_minutes})}>Carica {t.name}</button>
    </li>)}</ul><label>Nome nuova variante<input className={field} value={name} maxLength={60} onChange={e=>setName(e.target.value)}/></label>
    {reminderTemplates.some(t=>t.name===title) && <p role="status">Questo nome è già in uso.</p>}
    <button type="button" className={btn} onClick={save} disabled={!title || reminderTemplates.length>=24 || reminderTemplates.some(t=>t.name===title)
      || !Number.isInteger(conditions.lead_minutes) || conditions.lead_minutes<5 || conditions.lead_minutes>1440}>Salva variante</button>
  </details>;
}
