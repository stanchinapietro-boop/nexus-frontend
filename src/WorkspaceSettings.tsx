import {quickActions} from "./quickActions";
import { newProfileId } from "./configuration";
import { useState } from "react";
import type {DashboardLayout} from "./dashboardWidgets";
import { appearance, defaultAppearance, defaultWidgets, starterWidgets, setPrefs, usePrefs, widgetLimit, widgetNames, workspacePatch, type WidgetId, type Workspace } from "./prefs";

const control = "min-h-11 rounded-lg border border-line bg-ink px-3 py-2";
const presets: {name:string; widgets:WidgetId[]; wide:WidgetId[]}[] = [
  {name:"Minimal", widgets:["focus","capture","notes"], wide:["focus"]},
  {name:"Dashboard del prototipo", widgets:["clock","focus","balance","tasks","habits","chart","projects"], wide:[]},
  {name:"Command Center", widgets:starterWidgets, wide:["history"]},
  {name:"Produttività", widgets:["tasks","focus","upcoming","capture","history"], wide:["focus"]},
  {name:"AI Workspace", widgets:["ai","projects","notes","capture"], wide:["ai"]},
  {name:"Finanza", widgets:["modules","capture","upcoming"], wide:["modules"]},
  {name:"Accademico", widgets:["school","insights","focus","notes"], wide:["school"]},
  {name:"Ingegneria", widgets:["projects","notes","upcoming","tasks"], wide:["projects"]},
  {name:"Cinematico", widgets:["chart","upcoming","history"], wide:["chart","upcoming","history"]},
];
export default function WorkspaceSettings({panel="all"}:{panel?:"all"|"presets"|"workspace"}) {
  const prefs = usePrefs();
  const [name, setName] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [presetName,setPresetName] = useState(presets[0].name);
  type PresetLayout=Pick<DashboardLayout,"dashboardOrder"|"dashboardHidden"|"dashboardWide"|"dashboardSizes">;
  const [lastLayout,setLastLayout]=useState<{before:PresetLayout;after:string;workspace:string}|null>(null);
  const preset = presets.find(row=>row.name===presetName)!;
  const active = prefs.profiles.find(row => row.id === prefs.activeProfile)!;
  const label = name.trim();
  const full = prefs.profiles.length >= 24;
  const currentLayout:PresetLayout={dashboardOrder:prefs.dashboardOrder,dashboardHidden:prefs.dashboardHidden,dashboardWide:prefs.dashboardWide,dashboardSizes:prefs.dashboardSizes};
  const nextOrder=[...new Set([...preset.widgets,...prefs.dashboardOrder])];
  function applyPreset(){
    const sizes={...prefs.dashboardSizes};
    for(const id of preset.widgets)delete sizes[id];
    const hidden=nextOrder.filter(id=>!preset.widgets.some(widget=>widget===id));
    const after:PresetLayout={dashboardOrder:nextOrder,dashboardHidden:hidden,dashboardWide:[...preset.wide,...prefs.dashboardWide.filter(id=>hidden.includes(id))],dashboardSizes:sizes};
    setLastLayout({before:currentLayout,after:JSON.stringify(after),workspace:active.id});
    setPrefs(after);
  }
  function activate(next: Workspace, profiles = prefs.profiles) {
    setPrefs(workspacePatch(prefs,next,profiles));
    setName("");
    setConfirm(false);
  }
  function create(duplicate: boolean) {
    if (!label || full) return;
    const next = { id: newProfileId(), name: label, appearance: duplicate ? appearance(prefs) : defaultAppearance };
    activate(next, [...prefs.profiles, next]);
  }
  function remove() {
    const remaining = prefs.profiles.filter(row => row.id !== active.id);
    if (remaining.length) activate(remaining[0], remaining);
  }
  return <div className="space-y-3">
    {panel!=="presets" && <><label className="block">Workspace attivo<select className={control + " block w-full"} value={active.id}
      onChange={e => { const next = prefs.profiles.find(row => row.id === e.target.value); if (next) activate(next); }}>
      {prefs.profiles.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
    <p className="text-sm text-mute">Ogni workspace conserva tema, navigazione, preferiti e layout della dashboard. I record personali sono condivisi.</p>
    <details className="rounded-xl border border-line bg-panel p-4"><summary className="cursor-pointer font-medium">Azioni rapide del workspace</summary>
      <p className="my-2 text-sm text-mute">Le azioni selezionate compaiono nel Command Center e in cima alla palette, nell’ordine di selezione.</p>
      <div className="grid gap-2 sm:grid-cols-2">{quickActions.map(action=><label key={action.id}>
        <input type="checkbox" checked={prefs.quickActions.includes(action.id)} onChange={e=>setPrefs({quickActions:e.target.checked?
          [...prefs.quickActions,action.id]:prefs.quickActions.filter(key=>key!==action.id)})}/> {action.label}
      </label>)}</div>
    </details>
    <label className="block">Nome workspace<input className={control + " block w-full"} maxLength={60} value={name} onChange={e => setName(e.target.value)} /></label>
    <div className="flex flex-wrap gap-2">
      <button className={control} disabled={!label || full} onClick={() => create(false)}>Crea</button>
      <button className={control} disabled={!label || full} onClick={() => create(true)}>Duplica</button>
      <button className={control} disabled={!label} onClick={() => {
        setPrefs({ activeProfile: active.id, profiles: prefs.profiles.map(row => row.id === active.id ? { ...row, name: label } : row) }); setName("");
      }}>Rinomina</button>
      <button className={control} disabled={prefs.profiles.length === 1} onClick={() => setConfirm(true)}>Elimina workspace</button>
    </div>
    </>}
    {panel!=="workspace" && <details open={panel==="presets" || undefined} className="rounded-xl border border-line bg-panel p-4"><summary className="cursor-pointer font-medium">Preset dashboard</summary>
      <label className="mt-3 block">Anteprima preset<select className={control+" ml-2"} value={presetName} onChange={e=>setPresetName(e.target.value)}>
        {presets.map(row=><option key={row.name}>{row.name}</option>)}</select></label>
      <ul aria-label="Anteprima disposizione widget" className="my-3 grid grid-cols-2 gap-2">
        {preset.widgets.map(key=><li key={key} className={"rounded-lg border border-line bg-raised p-2 text-sm "+(preset.wide.includes(key)?"col-span-2":"")}>{widgetNames[key]}</li>)}</ul>
      <button className={control} disabled={nextOrder.length>widgetLimit} onClick={applyPreset}>Applica al workspace attivo</button>{" "}
      {lastLayout?.workspace===active.id && lastLayout.after===JSON.stringify(currentLayout) && <button className={control}
        onClick={()=>{setPrefs(lastLayout.before);setLastLayout(null);}}>Annulla applicazione preset</button>}{" "}
      <button className={control} disabled={full} onClick={()=>{
        const next = {id:newProfileId(), name:label || preset.name, appearance:{...appearance(prefs),
          dashboardOrder:[...preset.widgets,...defaultWidgets.filter(id=>!preset.widgets.includes(id))],
          dashboardHidden:defaultWidgets.filter(id=>!preset.widgets.includes(id)), dashboardWide:[...preset.wide], dashboardSizes:{}}};
        activate(next,[...prefs.profiles,next]);
      }}>Crea workspace da preset</button>
      {full && <p className="text-sm text-mute">Limite di 24 workspace raggiunto.</p>}
    </details>}
    {confirm && <div className="space-y-2"><p>Eliminare la configurazione di {active.name}?</p>
      <button className={control} onClick={remove}>Conferma eliminazione</button>{" "}
      <button className={control} onClick={() => setConfirm(false)}>Annulla</button></div>}
  </div>;
}
