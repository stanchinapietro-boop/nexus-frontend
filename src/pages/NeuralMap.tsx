import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {Waypoints} from "lucide-react";
import ModuleHeader from "../ModuleHeader";
import { req } from "../api";
import { btn, field, panel } from "../planner";

import Constellation, {type GraphNode,type Connection} from "./Constellation";
type Page = { connections: Connection[]; next_before: number | null };

const relations = {
  inbox: ["Conversioni Inbox","Nessuna conversione Inbox collegata."],
  "note-links": ["Collegamenti Second Brain","Nessun collegamento fra note e record in questa pagina."],
  "project-blocks": ["Blocchi di calendario e progetti","Nessun blocco di calendario collegato a un progetto."],
  "task-blocks": ["Eventi e attività scolastiche","Nessun evento collegato a un’attività scolastica."],
  "project-goals": ["Progetti e obiettivi","Nessun progetto collegato a un obiettivo."],
} as const;
export default function NeuralMap() {
  const [term, setTerm] = useState("");
  const [params,setParams]=useSearchParams();
  const requested=params.get("relation")??"";
  const relation=Object.prototype.hasOwnProperty.call(relations,requested)?requested as keyof typeof relations:"inbox";
  const [pagination, setPagination] = useState<{relation:string; cursors:number[]}>({relation,cursors:[]});
  const history=pagination.relation===relation ? pagination.cursors : [];
  function setHistory(cursors:number[]){setPagination({relation,cursors});}
  const before = history[history.length - 1];
  const [page, setPage] = useState<Page | null>(null);
  const [selected, setSelected] = useState<GraphNode | null>(null);
  const [zoom, setZoom] = useState(1);
  const [view, setView] = useState<"edges" | "nodes" | "sphere" | "network" | "tree">("network");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setPage(null); setSelected(null); setError("");
    const params = new URLSearchParams({ q: term.trim(), relation });
    if (before) params.set("before", String(before));
    const timer = window.setTimeout(() => {
      req<Page>("/graph?" + params, { signal: controller.signal }).then(result => {
        if (!controller.signal.aborted) setPage(result);
      }).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    }, 150);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term, before, attempt, relation]);
  const connected = page?.connections.filter(edge => edge.origin.key === selected?.key || edge.destination.key === selected?.key);
  const nodes = new Map<string, GraphNode>();
  for (const edge of page?.connections ?? []) {
    nodes.set(edge.origin.key, edge.origin);
    nodes.set(edge.destination.key, edge.destination);
  }
  const branches=new Map<string,{origin:GraphNode;children:GraphNode[]}>();
  if(view==="tree")for(const {origin,destination} of page?.connections??[]){
    if(!branches.has(origin.key))branches.set(origin.key,{origin,children:[]});
    branches.get(origin.key)!.children.push(destination);
  }
  function node(item: GraphNode) {
    return <button className="min-w-0 flex-1 break-words rounded-xl border border-line bg-raised p-3 text-left"
      aria-pressed={selected?.key === item.key} onClick={() => setSelected(item)}>
      <small className="block text-mute">{item.kind}</small>{item.title}</button>;
  }
  return <section className="mx-auto max-w-[920px] space-y-4">
    <ModuleHeader icon={Waypoints} eyebrow="Connessioni" title="Neural Map"
      description="Esplora i collegamenti fra i tuoi record."
      metrics={[{label:"Nodi nella pagina",value:page?nodes.size:null},{label:"Collegamenti",value:page?.connections.length??null}]}/>
    <div className="grid gap-3 sm:grid-cols-2"><label className="block">Relazione<select className={field} value={relation}
      onChange={e => {const next=new URLSearchParams(params);next.set("relation",e.target.value);setParams(next);setHistory([]);}}>
      {Object.entries(relations).map(([id,[label]])=><option key={id} value={id}>{label}</option>)}
    </select></label>
    <label className="block">Cerca nei titoli<input className={field} maxLength={100} value={term}
      onChange={e => { setTerm(e.target.value); setHistory([]); }}/></label>
    </div>
    {error && <p role="alert">{error} <button className={btn} onClick={() => setAttempt(n => n+1)}>Riprova</button></p>}
    {!error && !page && <p role="status">Caricamento collegamenti…</p>}
    {page && !page.connections.length && <p className="graph-empty">{term ? "Nessun collegamento corrispondente." : relations[relation][1]}</p>}
    {!!page?.connections.length && <>
      <div role="group" aria-label="Vista della mappa" className="settings-nav">
        <button className={btn} aria-pressed={view==="network"} onClick={()=>setView("network")}>Rete</button>
        <button className={btn} aria-pressed={view==="sphere"} onClick={()=>setView("sphere")}>Costellazione</button>
        <button className={btn} aria-pressed={view==="tree"} onClick={()=>setView("tree")}>Albero</button>
        <button className={btn} aria-pressed={view==="edges"} onClick={()=>setView("edges")}>Collegamenti</button>
        <button className={btn} aria-pressed={view==="nodes"} onClick={()=>setView("nodes")}>Per nodo</button>
      </div>
      <div className="flex items-center gap-2"><button className={btn} aria-label="Riduci zoom" disabled={zoom <= 0.75} onClick={() => setZoom(z => z-.25)}>−</button>
        <span>{zoom*100}%</span><button className={btn} aria-label="Aumenta zoom" disabled={zoom >= 2} onClick={() => setZoom(z => z+.25)}>+</button></div>
      {view==="sphere" || view==="network" ? <Constellation key={view} network={view==="network"} setZoom={setZoom} nodes={Array.from(nodes.values())} edges={page.connections} selected={selected} select={setSelected} zoom={zoom}/> :
      view==="tree" ? <section className="space-y-2" aria-label="Albero delle relazioni" style={{fontSize:zoom+"rem"}}>
        {[...branches.values()].map(({origin,children})=><details key={origin.key} className="rounded-xl border border-line bg-panel p-3">
          <summary className="cursor-pointer break-words"><span className="text-accent">{origin.title}</span> · {children.length}</summary>
          <Link className="my-2 inline-block text-accent" to={origin.path}>Apri {origin.title}</Link>
          <ul className="ml-3 space-y-1 border-l border-line pl-3">{children.map(child=><li key={child.key} className="flex">{node(child)}</li>)}</ul>
        </details>)}
      </section> :
      <div tabIndex={0} aria-label="Mappa dei collegamenti" className="max-h-96 overflow-auto rounded-xl border border-line bg-panel p-3">
        <ul className="space-y-3" style={{width: (zoom*100)+"%", minWidth: (20*zoom)+"rem", fontSize: zoom+"rem"}}>
          {view==="nodes" ? Array.from(nodes.values(), item => <li key={item.key} className="flex">{node(item)}</li>) : page.connections.map(({origin,destination}) => <li key={origin.key+destination.key} className="flex items-center gap-2">
            {node(origin)}<span aria-label={relation === "inbox" ? "Convertito in" : "Collegato a"} className="text-accent">→</span>{node(destination)}
          </li>)}
        </ul>
      </div>}</>}
    {selected && <aside className={panel}><h2 className="font-semibold">{selected.title}</h2>
      <Link className="text-accent" to={selected.path}>Apri in {selected.kind}</Link>
      <p>{connected?.length === 1 ? "1 collegamento" : (connected?.length ?? 0) + " collegamenti"} in questa pagina</p>
      <ul>{connected?.map(({origin,destination}) => {
        const outgoing = origin.key===selected.key;
        const neighbor = outgoing ? destination : origin;
        return <li key={origin.key+destination.key}><button className="py-2 text-left hover:text-accent"
          aria-label={"Esplora "+neighbor.kind+" "+neighbor.title} onClick={()=>setSelected(neighbor)}>
          <span aria-hidden="true">{outgoing ? "→" : "←"} </span>{neighbor.title} · {neighbor.kind}
        </button></li>;
      })}</ul></aside>}
    <div className="flex gap-2">{history.length > 0 && <button className={btn} onClick={() => setHistory(history.slice(0,-1))}>Precedenti</button>}
      {page?.next_before && <button className={btn} onClick={() => setHistory([...history,page.next_before!])}>Altri collegamenti</button>}</div>
  </section>;
}
