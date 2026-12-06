import {useEffect,useState,type FormEvent} from "react";
import {BookOpen,ExternalLink} from "lucide-react";
import {academic,type AcademicNote,type Course} from "../../api";
import {btn,field,panel} from "../../planner";

type Draft=Pick<AcademicNote,"title"|"content"|"course_id"|"external_url"|"tags">;
const blank:Draft={title:"",content:"",course_id:null,external_url:"",tags:""};
const tagList=(tags:string)=>tags.split(",").map(tag=>tag.trim()).filter(Boolean);
const isSummary=(tags:string)=>tagList(tags).some(tag=>tag.toLowerCase()==="riassunto");

export default function AcademicNotes({courses,summaries=false}:{courses:Course[];summaries?:boolean}){
  const [rows,setRows]=useState<AcademicNote[]|null>(null),[revision,reload]=useState(0);
  const [draft,setDraft]=useState<Draft>(blank),[editing,setEditing]=useState<number|null>(null);
  const [search,setSearch]=useState(""),[busy,setBusy]=useState(false);
  const [loadError,setLoadError]=useState(""),[saveError,setSaveError]=useState("");
  useEffect(()=>{
    let active=true;
    setLoadError("");
    academic.academicNotes().then(notes=>{if(active)setRows(notes);})
      .catch(()=>{if(active)setLoadError("Impossibile aggiornare l’elenco degli appunti.");});
    return ()=>{active=false;};
  },[revision]);
  function reset(){setEditing(null);setDraft(blank);setSaveError("");}
  async function save(event:FormEvent){
    event.preventDefault();
    const tags=summaries && !isSummary(draft.tags)?[...tagList(draft.tags),"riassunto"].join(", "):draft.tags;
    if(tags.length>500){setSaveError("I tag, incluso il tipo di appunto, possono contenere fino a 500 caratteri.");return;}
    const data={...draft,title:draft.title.trim(),tags};
    setBusy(true);setSaveError("");
    try{
      if(editing===null)await academic.addAcademicNote(data);else await academic.updateAcademicNote(editing,data);
      reset();reload(value=>value+1);
    }catch(error){setSaveError(error instanceof Error?error.message:"Salvataggio non riuscito.");}
    finally{setBusy(false);}
  }
  async function remove(note:AcademicNote){
    if(!window.confirm("Eliminare «"+note.title+"»?"))return;
    setBusy(true);setSaveError("");
    try{await academic.deleteAcademicNote(note.id);if(editing===note.id)reset();reload(value=>value+1);}
    catch(error){setSaveError(error instanceof Error?error.message:"Eliminazione non riuscita.");}
    finally{setBusy(false);}
  }
  const term=search.trim().toLocaleLowerCase("it");
  const visible=rows?.filter(note=>(!summaries||isSummary(note.tags)) &&
    [note.title,note.content,note.course_name,note.tags,note.external_url].some(text=>text.toLocaleLowerCase("it").includes(term)));
  const noun=summaries?"riassunto":"appunto";
  return <div className="grid gap-5 lg:grid-cols-[minmax(240px,.8fr)_minmax(0,1.2fr)]">
    <form className={panel+" h-fit"} onSubmit={save}>
      <h2 className="flex items-center gap-2 font-semibold"><BookOpen size={17} className="text-accent"/>{editing===null?"Nuovo":"Modifica"} {noun}</h2>
      <fieldset disabled={busy} className="mt-3 space-y-3">
        <label className="block">Titolo<input className={field} required maxLength={180} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
        <label className="block">Corso<select className={field} value={draft.course_id??""} onChange={e=>setDraft({...draft,course_id:e.target.value?Number(e.target.value):null})}>
          <option value="">Generale</option>{courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="block">Testo<textarea className={field+" min-h-32"} maxLength={30000} value={draft.content} onChange={e=>setDraft({...draft,content:e.target.value})}/></label>
        <label className="block">Link alla risorsa<input type="url" className={field} maxLength={1000} value={draft.external_url} onChange={e=>setDraft({...draft,external_url:e.target.value})}/></label>
        <label className="block">Tag separati da virgole<input className={field} maxLength={500} value={draft.tags} onChange={e=>setDraft({...draft,tags:e.target.value})}/></label>
        <button className={btn} disabled={!draft.title.trim()}>Salva {noun}</button>{" "}{editing!==null && <button className={btn} type="button" onClick={reset}>Annulla modifica</button>}
      </fieldset>{saveError && <p role="alert">{saveError}</p>}
    </form>
    <section className={panel} aria-label={summaries?"Riassunti salvati":"Appunti salvati"}>
      <input type="search" className={field} aria-label={summaries?"Cerca nei riassunti":"Cerca negli appunti"} placeholder={summaries?"Cerca nei riassunti":"Cerca negli appunti"} value={search} onChange={e=>setSearch(e.target.value)}/>
      {loadError && <p role="alert">{loadError} <button className={btn} onClick={()=>reload(v=>v+1)}>Riprova</button></p>}
      {!rows && !loadError && <p role="status">Caricamento appunti…</p>}
      {visible?.length===0 && <p className="py-6 text-mute">Nessun {noun} trovato.</p>}
      {visible?.map(note=><article key={note.id} className="mt-3 min-w-0 space-y-2 break-words rounded-xl border border-line p-4">
        <small className="text-accent">{note.course_name}</small><h3 className="font-semibold">{note.title}</h3>
        <p className="whitespace-pre-wrap">{note.content}</p>{note.tags && <p className="text-sm text-mute">{note.tags}</p>}
        {/^(https?:\/\/|obsidian:\/\/)/i.test(note.external_url) && <a className="inline-flex items-center gap-1 text-accent" href={note.external_url} target="_blank" rel="noreferrer">Apri collegamento <ExternalLink size={12}/></a>}
        <div className="flex flex-wrap gap-2"><button className={btn} disabled={busy} onClick={()=>{
          const {title,content,course_id,tags,external_url}=note;setEditing(note.id);setDraft({title,content,course_id,tags,external_url});setSaveError("");
        }}>Modifica {noun}</button><button className={btn} disabled={busy} onClick={()=>void remove(note)}>Elimina {noun}</button></div>
      </article>)}
    </section>
  </div>;
}
