import { useEffect, useState, type FormEvent } from "react";
import { Link,useSearchParams } from "react-router-dom";
import {lifeApi} from "../lifeResources";
import {events, projects} from "../coreRecords";
import { academic, api, type Note } from "../api";
import Documents from "./Documents";

type Draft = { id?: number; title: string; content: string };
const field = "mt-1 w-full rounded-lg border border-line bg-ink px-3 py-2 text-base";
const button = "rounded-lg border border-line px-3 py-2 hover:bg-raised";

function tags(text:string) {
  return [...new Set(Array.from(text.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu),m=>m[1].toLocaleLowerCase("it")))];
}
const recordTypes = {
  nota: {label:"Nota", path:"/knowledge?nota="},
  progetto: {label:"Progetto", path:"/projects?id="},
  attivita: {label:"Attività", path:"/academic?sezione=activities&attivita="},
  evento: {label:"Evento", path:"/calendar?evento="},
  obiettivo: {label:"Obiettivo", path:"/goals?obiettivo="},
};
const reference=/\[\[(nota|progetto|attivita|evento|obiettivo):([1-9][0-9]{0,8})\]\]/g;
function linkedContent(content:string,names:Map<number,string>) {
  const nodes=[];let last=0;
  for(const match of content.matchAll(reference)){
    const [token,kind,id]=match;
    const type=recordTypes[kind as keyof typeof recordTypes];
    const label=kind==="nota" ? names.get(Number(id)) : undefined;
    nodes.push(content.slice(last,match.index),<Link className="text-accent underline" key={match.index} to={type.path+id}>
      {label ?? type.label+" "+id}</Link>);
    last=match.index!+token.length;
  }
  return [...nodes,content.slice(last)];
}
export default function Knowledge() {
  const [params] = useSearchParams();
  const files = params.get("vista") === "documenti";
  return <div className="mx-auto max-w-3xl space-y-4"><nav aria-label="Sezioni Second Brain" className="module-section-nav"><div className="section-segments">
    <Link to="/knowledge" aria-current={files ? undefined : "true"}>Note</Link><Link to="/knowledge?vista=documenti" aria-current={files ? "true" : undefined}>Documenti</Link></div></nav>
    {files ? <><h1 className="text-3xl font-semibold">Documenti</h1><Documents/></> : <Notes/>}</div>;
}
function Notes() {
  const [params, setParams] = useSearchParams();
  const selectedId = params.get("nota");
  const [notes, setNotes] = useState<Note[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [tag,setTag]=useState("");
  const [destinations,setDestinations]=useState<{token:string;title:string}[]|null>(null);
  const [pickerBusy,setPickerBusy]=useState(false);
  const [pickerFailed,setPickerFailed]=useState(false);
  async function loadDestinations(){
    setPickerBusy(true);
    setError("");
    const sources = {progetto:projects.list(), attivita:academic.tasks(), evento:events.list(), obiettivo:lifeApi.goals()};
    const keys = Object.keys(sources) as (keyof typeof sources)[];
    const results = await Promise.allSettled(keys.map(key=>sources[key]));
    const missing:string[]=[];
    const choices=results.flatMap((result,index)=>{
      const key=keys[index], label=recordTypes[key].label;
      if(result.status==="rejected"){missing.push(label);return [];}
      return result.value.map(row=>({token:key+":"+row.id,title:label+" · "+row.title}));
    });
    setDestinations(choices);
    setPickerFailed(missing.length>0);
    if(missing.length)setError("Fonti dei collegamenti indisponibili · "+missing.join(", "));
    setPickerBusy(false);
  }
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api.listNotes().then(rows => { if (active) setNotes(rows); })
      .catch(() => { if (active) setError("Impossibile caricare le note."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    if (params.get("nuova") === "1") {
      setDraft({ title: "", content: "" });
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft || busy || !draft.title.trim()) return;
    setBusy(true);
    setError("");
    try {
      const title = draft.title.trim();
      const saved = draft.id === undefined
        ? await api.createNote(title, draft.content)
        : await api.updateNote(draft.id, title, draft.content);
      setNotes(rows => draft.id === undefined ? [saved, ...rows] : rows.map(row => row.id === saved.id ? saved : row));
      setQuery("");setTag("");
      setParams({}, { replace: true });
      setDraft(null);
    } catch { setError("Salvataggio non riuscito. Il testo è ancora nel modulo."); }
    finally { setBusy(false); }
  }

  async function remove(note: Note) {
    if (busy || !window.confirm('Eliminare la nota «' + note.title + '»?')) return;
    setBusy(true);
    setError("");
    try {
      await api.deleteNote(note.id);
      setNotes(rows => rows.filter(row => row.id !== note.id));
      if (selectedId) setParams({}, { replace: true });
    } catch { setError("Eliminazione non riuscita. Riprova."); }
    finally { setBusy(false); }
  }

  const names=new Map(notes.map(n=>[n.id,n.title]));
  const allTags=Array.from(new Set(notes.flatMap(n=>tags(n.content)))).sort();
  const term = query.trim().toLocaleLowerCase("it");
  const visible = notes.filter(note => (!selectedId || selectedId === String(note.id)) && (!tag || selectedId || tags(note.content).includes(tag)) && (note.title + " " + note.content).toLocaleLowerCase("it").includes(term));
  return <section className="mx-auto max-w-3xl space-y-5">
    <header className="nexus-report-header flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold">Second Brain</h1>
      {!draft && !loading && <button className={button} disabled={busy} onClick={() => setDraft({ title: "", content: "" })}>Nuova nota</button>}
    </header>
    <Link to="/map?relation=note-links" className="inline-block text-sm text-accent">Grafo delle note</Link>
    {error && <p role="alert" className="text-red-400">{error} {!draft && <button className="underline" onClick={() => setAttempt(n => n + 1)}>Ricarica</button>}</p>}
    {draft ? <form onSubmit={save} className="space-y-4 rounded-xl border border-line bg-panel p-4">
      <label className="block">Titolo<input autoFocus required maxLength={200} className={field} value={draft.title} disabled={busy}
        onChange={e => setDraft({ ...draft, title: e.target.value })} /></label>
      <label className="block">Testo<textarea rows={8} className={field} value={draft.content} disabled={busy}
        onChange={e => setDraft({ ...draft, content: e.target.value })} /></label>
      <p className="text-sm text-mute">Usa #tag nel testo per organizzare le note.</p>
      <label className="block">Inserisci collegamento<select aria-label="Inserisci collegamento" className={field} value="" disabled={busy} onChange={e=>{if(e.target.value)setDraft({...draft,content:draft.content+" [["+e.target.value+"]]"})}}>
        <option value="">Seleziona un record</option>{notes.filter(n=>n.id!==draft.id).map(n=><option key={n.id} value={"nota:"+n.id}>{n.title}</option>)}
        {destinations?.map(d=><option key={d.token} value={d.token}>{d.title}</option>)}</select></label>
      {(destinations===null || pickerFailed) && <button type="button" className={button} disabled={pickerBusy} onClick={()=>void loadDestinations()}>{pickerFailed?"Riprova caricamento record":"Carica record collegabili"}</button>}
      <div className="flex gap-3"><button disabled={busy || !draft.title.trim()} className="rounded-lg bg-accent px-4 py-2 font-medium text-black disabled:opacity-50">Salva</button>
        <button type="button" className={button} disabled={busy} onClick={() => { setDraft(null); setError(""); }}>Annulla</button></div>
    </form> : loading ? <p role="status">Caricamento…</p> : <>
      {selectedId && <button className={button} onClick={() => { setParams({}); setQuery(""); }}>Tutte le note</button>}
      <label className="block">Cerca nelle note<input type="search" className={field} value={query} onChange={e => setQuery(e.target.value)} /></label>
      {!selectedId && allTags.length>0 && <label className="block">Tag<select aria-label="Tag" className={field} value={tag} onChange={e=>setTag(e.target.value)}><option value="">Tutti i tag</option>
        {allTags.map(t=><option key={t}>{t}</option>)}</select></label>}
      {!visible.length && !error && <p className="text-mute">{selectedId && !notes.some(n => String(n.id) === selectedId) ? "Questa nota non è disponibile." : notes.length ? "Nessuna nota corrisponde alla ricerca." : "Non hai ancora salvato note."}</p>}
      {visible.map(note => <article key={note.id} className="space-y-3 rounded-xl border border-line bg-panel p-4">
        <h2 className="break-words text-lg font-semibold"><Link to={"/knowledge?nota="+note.id}>{note.title}</Link></h2>
        <p className="whitespace-pre-wrap break-words">{linkedContent(note.content,names)}</p>
        <div className="flex gap-3"><button disabled={busy} className={button} onClick={() => { setError(""); setDraft({ id: note.id, title: note.title, content: note.content }); }}>Modifica</button>
          <button disabled={busy} className={button} onClick={() => remove(note)}>Elimina</button></div>
      </article>)}
    </>}
  </section>;
}
