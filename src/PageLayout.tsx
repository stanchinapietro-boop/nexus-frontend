import {useEffect,useRef,useState,type ReactNode} from "react";
import {useDraftHistory} from "./useDraftHistory";
import {createPortal} from "react-dom";
import {useLocation} from "react-router-dom";
import {SlidersHorizontal} from "lucide-react";
import {usePrefs,setPrefs} from "./prefs";
import {defaultSections,sectionNames,recordKinds,type Section,type SectionId} from "./pageLayouts";
import {NAV} from "./nav";
import LifeWidget from "./pages/LifeWidget";
import ActivityFeed from "./pages/ActivityFeed";
import TrainingWeekWidget from "./TrainingWeek";
import AssistantWidget from "./AssistantWidget";

const control="rounded-lg border border-line px-3 py-2 text-sm hover:bg-raised disabled:opacity-40";
function Editor({path,children,toolbar}:{path:string;children:ReactNode;toolbar:HTMLElement|null}){
  const prefs=usePrefs();
  const saved=prefs.pageLayouts[path]??prefs.pageLayouts["/"+path.split("/")[1]]??defaultSections;
  const history=useDraftHistory<Section[]>();
  const {value:draft,edit:setDraft}=history;
  const [baseline,setBaseline]=useState("");
  const [drag,setDrag]=useState<SectionId|null>(null);
  const panel=useRef<HTMLElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const open=draft!==null;
  useEffect(()=>{if(open)panel.current?.focus();},[open]);
  function close(){history.reset(null);trigger.current?.focus();}
  const current=draft??saved;
  const conflict=draft!==null && baseline!==JSON.stringify(saved);
  function move(id:SectionId,target:SectionId){
    if(!draft||id===target)return;
    const next=draft.slice(), from=next.findIndex(r=>r.id===id), to=next.findIndex(r=>r.id===target);
    next.splice(to,0,...next.splice(from,1));setDraft(next);
  }
  function toggle(id:SectionId,key:"wide"|"visible"){
    setDraft(current.map(row=>row.id===id ? {...row,[key]:!row[key]} : row));
  }
  return <div className="module-page space-y-3">
    {toolbar && createPortal(<button ref={trigger} type="button" className="shell-action" aria-expanded={open}
      aria-controls={open?"nexus-page-editor":undefined} aria-label={open?"Chiudi editor pagina":"Personalizza pagina"}
      title={open?"Chiudi editor pagina":"Personalizza pagina"}
      onClick={()=>{if(open)close();else{setBaseline(JSON.stringify(saved));history.reset(saved);}}}>
      <SlidersHorizontal size={16} aria-hidden="true"/></button>,toolbar)}
    {draft && <section id="nexus-page-editor" ref={panel} tabIndex={-1} className="rounded-xl border border-line bg-panel p-3" aria-label="Layout della pagina">
      <ul className="divide-y divide-line">{draft.map((row,i)=><li key={row.id} className="flex flex-wrap items-center gap-2 py-2"
        onDragOver={e=>{if(drag)e.preventDefault();}} onDrop={e=>{e.preventDefault();if(drag)move(drag,row.id);setDrag(null);}}>
        <span draggable className="cursor-grab p-1 text-mute" title={"Trascina "+sectionNames[row.id]}
          onDragStart={e=>{e.dataTransfer.setData("text/plain",row.id);setDrag(row.id);}} onDragEnd={()=>setDrag(null)}>⠿</span>
        <label className="mr-auto"><input type="checkbox" checked={row.visible} onChange={()=>toggle(row.id,"visible")}/> {sectionNames[row.id]}</label>
        <button className={control} aria-label={"Intera larghezza "+sectionNames[row.id]} aria-pressed={row.wide} onClick={()=>toggle(row.id,"wide")}>{row.wide?"Intera larghezza":"Mezza larghezza"}</button>
        <button className={control} disabled={!i} aria-label={"Alza "+sectionNames[row.id]} onClick={()=>move(row.id,draft[i-1].id)}>↑</button>
        <button className={control} disabled={i+1===draft.length} aria-label={"Abbassa "+sectionNames[row.id]} onClick={()=>move(row.id,draft[i+1].id)}>↓</button>
      </li>)}</ul>
      <div className="my-2 flex flex-wrap gap-2">{(["goals","habits","health","training","volley",...recordKinds] as const).map(kind=>{
        const exists=draft.some(r=>r.id===kind);
        return <button key={kind} type="button" className={control} onClick={()=>setDraft(exists?draft.filter(r=>r.id!==kind):[...draft,{id:kind,visible:true,wide:false}])}>
          {(exists?"Rimuovi ":"Aggiungi ")+sectionNames[kind]}</button>;})}</div>
      <div className="mt-2 flex flex-wrap gap-2"><button className={control} disabled={conflict} onClick={()=>{
        setPrefs({pageLayouts:{...prefs.pageLayouts,[path]:draft}});close();
      }}>Applica layout pagina</button><button className={control} onClick={close}>Annulla layout pagina</button>
      <button className={control} disabled={!history.canUndo} onClick={history.undo}>Annulla ultimo passo</button>
      <button className={control} disabled={!history.canRedo} onClick={history.redo}>Ripeti ultimo passo</button>
      <button className={control} onClick={()=>setDraft(defaultSections)}>Ripristina layout pagina</button></div>
      {conflict && <p role="alert">Il layout della pagina è cambiato. Riapri l’editor per aggiornare la bozza.</p>}
    </section>}
    <div className={"grid min-w-0 gap-4 md:grid-cols-2 "+(draft?"rounded-xl border border-dashed border-line p-2":"")}>
      {current.map(row=><div key={row.id} hidden={!row.visible} data-page-section={row.id} className={"min-w-0 "+(row.wide?"md:col-span-2":"")}>
        {row.id==="module"?children:row.visible && (row.id==="history"?<ActivityFeed/>:row.id==="assistant"?<AssistantWidget/>:row.id==="training" || row.id==="volley"?<TrainingWeekWidget volley={row.id==="volley"}/>:<LifeWidget kind={row.id}/>)}
      </div>)}
    </div>
  </div>;
}
export default function PageLayout({children,toolbar}:{children:ReactNode;toolbar:HTMLElement|null}){
  const {pathname,search}=useLocation(), {activeProfile}=usePrefs();
  const path="/"+pathname.split("/")[1];
  if(path==="/" || path==="/dashboard" || path==="/today" || !NAV.some(item=>item.path===path))return <>{children}</>;
  const params=new URLSearchParams(search);
  let section=pathname.split("/")[2] || (path==="/academic"?params.get("sezione"):path==="/life"?params.get("tab"):null);
  if(path==="/health" && ["storico","schede"].includes(params.get("vista")??""))section=params.get("vista");
  if(path==="/projects"){
    const view=params.get("vista");
    section=params.has("id")?"dettaglio":view==="elenco" || view==="kanban"?view:"panoramica";
  }
  const scoped=section && /^[a-z0-9-]{1,32}$/.test(section)?path+"/"+section:path;
  return <Editor key={scoped+activeProfile} path={scoped} toolbar={toolbar}>{children}</Editor>;
}
