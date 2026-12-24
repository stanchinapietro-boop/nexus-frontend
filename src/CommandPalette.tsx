import {addWidget} from "./dashboardWidgets";
import {gridPatch,readGrid,useGridSlot} from "./gridSlots";
import {settingsSections} from "./settingsSections";
import {quickActions} from "./quickActions";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Clock3, Search, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useRecordSearch } from "./useRecordSearch";
import { NAV } from "./nav";
import { allWidgets, widgetNames, setPrefs, usePrefs, workspacePatch, profilePatch, type Prefs } from "./prefs";
import {themes, type ThemeId} from "./themes";
import { openQuickCapture } from "./QuickCapture";

const categories=["Tutti","Pagine","Azioni","Widget","Workspace","Profili","Temi","Impostazioni","Record"] as const;
type Category=typeof categories[number];
type Command = { category:Category; id: string; label: string; path?: string; hint?: string; patch?:Partial<Prefs> };
const commands: Command[] = [
  { category:"Azioni", id: "capture", label: "Acquisizione rapida", hint: "Ctrl/⌘ Alt I" },
  ...quickActions.map(action=>({...action,category:"Azioni" as const})),
  ...Object.entries(settingsSections).map(([id,section])=>({id:"settings-"+id, label:"Impostazioni · "+section.label, path:"/settings?sezione="+id,category:"Impostazioni" as const})),
  ...NAV.map(item => ({ category:"Pagine" as const,id: item.path, label: "Apri " + item.label, path: item.path, hint: item.ready ? undefined : "In programma" })),
];
const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("it");

export default function CommandPalette({ onDismiss }: { onDismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [category,setCategory]=useState<Category>("Tutti");
  const inputRef=useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState(0);
  const prefs=usePrefs();
  const slot=useGridSlot(useLocation().pathname==="/dashboard");
  const layout=readGrid(prefs,slot);
  const {recentCommands}=prefs;
  const navigate = useNavigate();
  const clean = query.trim();
  const { response, error } = useRecordSearch(category==="Tutti" || category==="Record" ? clean : "");
  const personalized:Command[]=[
    ...allWidgets.flatMap(id=>{
      const added=addWidget(layout,id);
      const patch=added && (slot==="command"?added:gridPatch(prefs,slot,{...layout,...added}));
      return patch?[{category:"Widget" as const,id:"widget-"+id,label:"Aggiungi alla dashboard "+widgetNames[id],patch}]:[];
    }),
    ...prefs.interfaceProfiles.filter(p=>prefs.profiles.some(w=>w.id===p.workspaceId)).map(p=>({category:"Profili" as const,id:"profile-"+p.id,label:"Attiva profilo "+p.name,patch:profilePatch(prefs,p)})),
    ...prefs.profiles.filter(w=>w.id!==prefs.activeProfile).map(w=>({category:"Workspace" as const,id:"ws-"+w.id,label:"Passa al workspace "+w.name,patch:workspacePatch(prefs,w)})),
    ...(Object.keys(themes) as ThemeId[]).map(theme=>({category:"Temi" as const,id:"theme-"+theme,label:"Applica tema "+themes[theme][0],patch:{theme,accent:themes[theme][1],colors:{}}})),
    ...prefs.savedThemes.map(t=>({category:"Temi" as const,id:"saved-"+t.name,label:"Applica tema personale "+t.name,patch:{theme:t.theme,accent:t.accent,colors:t.colors}})),
  ];
  const available = [...commands.map(cmd=>prefs.navigation[cmd.id]?.label ? {...cmd,label:"Apri "+prefs.navigation[cmd.id].label,hint:cmd.label} : cmd),...personalized]
    .filter(cmd=>category==="Tutti" || cmd.category===category)
    .filter(cmd => normalize(cmd.label+" "+(cmd.hint??"")).includes(normalize(clean)));
  const priority = [...new Set([...prefs.quickActions,...recentCommands])];
  const recent = clean ? [] : priority.flatMap(id => available.filter(cmd => cmd.id === id));
  const results: Command[] = [...recent, ...available.filter(cmd => !recent.includes(cmd))];
  const searchRecords=category==="Tutti" || category==="Record";
  for (const hit of (searchRecords?response?.results.slice(0,12):[])??[]) {
    results.push({ category:"Record",id: "record-" + hit.group + "-" + hit.id, label: hit.title, hint: hit.group, path: hit.to });
  }
  if (searchRecords && clean) results.push({ category:"Record",id: "global-search", label: "Cerca «" + clean + "» in NEXUS", path: "/search?q=" + encodeURIComponent(clean) });
  const index = Math.min(selected, results.length - 1);

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => { document.getElementById("cmd-" + index)?.scrollIntoView?.({ block: "nearest" }); }, [index]);
  function run(cmd: Command) {
    if (cmd.id !== "global-search" && !cmd.id.startsWith("record-")) setPrefs({ ...cmd.patch,recentCommands: [cmd.id, ...recentCommands.filter(id => id !== cmd.id)].slice(0, 5) });
    dialog.current?.close();
    onDismiss();
    if (cmd.id === "capture") openQuickCapture();
    else if (cmd.path) navigate(cmd.path);
  }
  return <dialog ref={dialog} aria-labelledby="palette-title" onCancel={onDismiss}
    onClick={event => { if (event.target === dialog.current) onDismiss(); }}
    className="m-auto w-[min(92vw,38rem)] max-w-none overflow-visible rounded-2xl border border-line bg-panel p-0 text-[rgb(var(--nexus-text))] shadow-2xl backdrop:bg-black/70">
    <div className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3"><h2 id="palette-title" className="font-semibold">Comandi rapidi</h2>
        <button type="button" aria-label="Chiudi comandi rapidi" onClick={onDismiss} className="grid h-10 w-10 place-items-center rounded-lg text-mute hover:bg-raised"><X size={18}/></button></div>
      <label className="flex items-center gap-2 rounded-lg border border-line bg-ink px-3 focus-within:border-accent"><Search size={18} className="shrink-0 text-mute" />
        <input ref={inputRef} autoFocus maxLength={100} role="combobox" aria-label="Cerca un comando o un contenuto" aria-expanded="true" aria-controls="palette-list"
          aria-autocomplete="list" aria-activedescendant={index>=0?"cmd-"+index:undefined} placeholder="Cerca un comando o un contenuto…"
          className="min-w-0 flex-1 bg-transparent py-3 outline-none" value={query}
          onChange={e => { setQuery(e.target.value); setSelected(0); }}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing || !results.length) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setSelected((index + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
            } else if (e.key === "Enter" && results[index]) { e.preventDefault(); run(results[index]); }
          }} /></label>
      <div role="group" aria-label="Categorie comandi" className="palette-categories mt-3">{categories.map(item=>
        <button key={item} type="button" aria-pressed={item===category} onClick={()=>{
          setCategory(item);setSelected(0);inputRef.current?.focus();
        }}>{item}</button>)}</div>
      {!results.length && <p role="status" className="mt-2 text-sm text-mute">{category==="Record" && !clean?"Scrivi un titolo per cercare nei tuoi record.":"Nessun comando corrispondente."}</p>}
      {searchRecords && (error || !!response?.unavailable.length) && <p role="status" className="text-sm text-mute">Ricerca parziale: alcune fonti non sono disponibili.</p>}
      <ul id="palette-list" role="listbox" aria-label="Comandi" className="mt-2 max-h-[min(42dvh,24rem)] overflow-y-auto">
        {results.map((cmd, i) => <li role="option" aria-selected={i === index} id={"cmd-" + i} key={cmd.id}
          onMouseEnter={() => setSelected(i)} onMouseDown={e => e.preventDefault()} onClick={() => run(cmd)}
          className={"flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm " + (i === index ? "bg-accent/15 text-accent" : "text-mute")}>
          {recent.includes(cmd) ? <Clock3 aria-label="Recente" size={15}/> : <ArrowRight aria-hidden="true" size={15}/>}
          <span className="min-w-0 flex-1 break-words">{cmd.label}</span>
          {cmd.hint && <small>{cmd.hint}</small>}
        </li>)}
      </ul>
    </div>
  </dialog>;
}
