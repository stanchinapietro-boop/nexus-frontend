import {useEffect,useRef,useState,type FormEvent} from "react";
import {useSearchParams} from "react-router-dom";
import {CalendarClock,ExternalLink,FileText,FolderLock,Search,Trash2,Upload} from "lucide-react";
import {Card} from "./Today";
import {documentsApi,failure,inDays,shortDate,type Doc,type Passage} from "../life";
import {localDay} from "../schoolAgenda";

const names:Record<string,string>={assicurazione:"Assicurazioni",contratto:"Contratti",identita:"Identità",salute:"Salute",casa:"Casa",auto:"Auto",lavoro:"Lavoro",scuola:"Scuola",finanza:"Finanza",garanzia:"Garanzie",ricevuta:"Ricevute",altro:"Altro"};
const daysLeft=(day:string)=>Math.round((Date.parse(day)-Date.parse(localDay(new Date())))/86400000);
const size=(bytes:number)=>bytes<1e6?Math.ceil(bytes/1000)+" KB":(bytes/1e6).toLocaleString("it-IT",{maximumFractionDigits:1})+" MB";
const expiry=(day:string)=>{const left=daysLeft(day);return left<0?`scaduto il ${shortDate(day,true)}`:left<60?`scade ${inDays(left)}`:`scade il ${shortDate(day,true)}`;};

function Detail({doc,categories,onSaved,onRemoved,onClose}:{doc:Doc;categories:string[];onSaved:(doc:Doc)=>void;onRemoved:()=>void;onClose:()=>void}){
  const [url,setUrl]=useState(""),[error,setError]=useState(""),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
  useEffect(()=>{let live=true;documentsApi.link(doc.id).then(result=>{if(live)setUrl(result.url);}).catch(reason=>{if(live)setError(failure(reason));});return()=>{live=false;};},[doc.id]);
  async function act(work:()=>Promise<void>){setBusy(true);setError("");setStatus("");try{await work();}catch(reason){setError(failure(reason));}finally{setBusy(false);}}
  function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();const form=new FormData(event.currentTarget),text=(name:string)=>String(form.get(name)??"").trim();
    void act(async()=>{onSaved(await documentsApi.save(doc.id,{title:text("title"),category:text("category"),expires_on:text("expires")||null,notes:text("notes"),tags:text("tags").split(",").map(tag=>tag.trim()).filter(Boolean)}));setStatus("Documento aggiornato.");});
  }
  return <Card icon={FileText} title="Documento"><button type="button" className="td-ghost" onClick={onClose}>Tutti i documenti</button>
    {url&&(/^image\/(png|jpeg|webp)$/.test(doc.mime)?<img className="td-preview" src={url} alt={"Anteprima di "+doc.title}/>:doc.mime==="application/pdf"&&url.startsWith("https:")&&<iframe className="td-preview td-page" src={url} title={"Anteprima di "+doc.title}/>)}
    <div className="td-actions">{url&&<a className="td-go" href={url} target="_blank" rel="noreferrer"><ExternalLink size={15}/> Apri o scarica</a>}</div>
    {doc.summary&&<p className="td-note"><b>Sintesi AI</b> {doc.summary}</p>}
    <form className="td-form" onSubmit={save}><label>Titolo<input name="title" required maxLength={180} defaultValue={doc.title}/></label>
      <label>Categoria<select name="category" defaultValue={doc.category}>{categories.map(id=><option key={id} value={id}>{names[id]??id}</option>)}</select></label>
      <label>Scadenza<input name="expires" type="date" defaultValue={doc.expires_on??""}/></label><label>Tag, separati da virgola<input name="tags" maxLength={400} defaultValue={doc.tags.join(", ")}/></label>
      <label className="wide">Note<textarea name="notes" rows={3} maxLength={5000} defaultValue={doc.notes}/></label>
      <div className="td-actions wide"><button type="button" className="td-ghost" disabled={busy} onClick={()=>{if(window.confirm(`Eliminare «${doc.title}» e il suo file? Non si può annullare.`))void act(async()=>{await documentsApi.remove(doc.id);onRemoved();});}}><Trash2 size={15}/> Elimina</button><button className="td-go" disabled={busy}>Salva</button></div></form>
    {status&&<p role="status" className="td-note">{status}</p>}{error&&<p role="alert" className="td-alert">{error}</p>}
    <p className="td-note">{doc.filename} · {size(doc.size)} · aggiunto il {new Date(doc.created_at).toLocaleDateString("it-IT")}</p></Card>;
}
export default function Documents(){
  const [params,setParams]=useSearchParams(),picker=useRef<HTMLInputElement>(null);
  const [data,setData]=useState<Awaited<ReturnType<typeof documentsApi.list>>|null>(null),[error,setError]=useState(""),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
  const [query,setQuery]=useState(""),[found,setFound]=useState<Passage[]|null>(null),[category,setCategory]=useState("");
  const selected=Number(params.get("documento"))||null;
  const open=(id:number|null)=>setParams({vista:"documenti",...(id?{documento:String(id)}:{})});
  const load=()=>documentsApi.list().then(setData).catch(reason=>setError(failure(reason)));
  useEffect(()=>{void load();},[]);
  async function upload(files:FileList){
    setBusy(true);setError("");
    const problems:string[]=[];let saved=0;
    for(const file of Array.from(files)){
      setStatus(`Carico e leggo ${file.name}…`);
      try{await documentsApi.upload(file);saved++;}catch(reason){problems.push(file.name+": "+failure(reason));}
    }
    await load();setBusy(false);setStatus(saved?`${saved===1?"Documento archiviato":saved+" documenti archiviati"}. Controlla categoria e scadenza proposte.`:"");setError(problems.join(" "));
  }
  async function search(event:FormEvent){event.preventDefault();if(query.trim().length<2){setFound(null);return;}setBusy(true);setError("");try{setFound(await documentsApi.search(query.trim()));}catch(reason){setError(failure(reason));}finally{setBusy(false);}}
  if(!data)return <p role={error?"alert":"status"}>{error||"Carico i documenti…"}</p>;
  const doc=data.documents.find(row=>row.id===selected),rows=data.documents.filter(row=>!category||row.category===category);
  const soon=data.documents.filter(row=>row.expires_on&&daysLeft(row.expires_on)<=60).sort((a,b)=>a.expires_on!.localeCompare(b.expires_on!));
  if(selected)return <div className="td">{doc?<Detail key={doc.id} doc={doc} categories={data.categories} onClose={()=>open(null)} onSaved={next=>setData({...data,documents:data.documents.map(row=>row.id===next.id?next:row)})} onRemoved={()=>{setData({...data,documents:data.documents.filter(row=>row.id!==doc.id)});open(null);}}/>:<p>Documento non disponibile. <button type="button" className="td-ghost" onClick={()=>open(null)}>Tutti i documenti</button></p>}</div>;
  return <div className="td">{error&&<p role="alert" className="td-alert">{error}</p>}{status&&<p role="status" className="td-alert ok">{status}</p>}
    <Card icon={FolderLock} title="Archivio privato" note={data.documents.length?`${data.documents.length} ${data.documents.length===1?"documento":"documenti"}`:""}>
      <p className="td-note">PDF, foto, Word e testo fino a 25 MB. I file si aprono solo dal tuo account, con link che scadono.</p>
      <input ref={picker} type="file" multiple hidden aria-label="Scegli documenti" accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.txt,.md,.csv,.docx" onChange={event=>{if(event.target.files?.length)void upload(event.target.files);event.target.value="";}}/>
      <div className="td-actions"><button type="button" className="td-go" disabled={busy||!data.available} onClick={()=>picker.current?.click()}><Upload size={15}/> Aggiungi documenti</button></div>
      {!data.available&&<p className="td-alert">L’archivio file va ancora collegato sul server.</p>}</Card>
    <Card icon={Search} title="Cerca nel contenuto"><form className="td-search" onSubmit={search}><input value={query} maxLength={200} aria-label="Cerca nei documenti" placeholder="scadenza assicurazione auto" onChange={event=>{setQuery(event.target.value);if(!event.target.value)setFound(null);}}/><button className="td-go" disabled={busy}>Cerca</button></form>
      {found&&(found.length?<ul className="td-list">{found.map((row,index)=><li key={index}><button type="button" className="td-link" onClick={()=>open(row.document_id)}><b>{row.title}</b><small>{[row.page&&"pagina "+row.page,row.expires_on&&expiry(row.expires_on)].filter(Boolean).join(" · ")}</small><small>{row.text.slice(0,220)}</small></button></li>)}</ul>:<p className="td-note">Nessun passaggio trovato. Le foto senza testo si trovano per titolo, tag e note.</p>)}</Card>
    {!!soon.length&&<Card icon={CalendarClock} title="In scadenza"><ul className="td-list">{soon.map(row=><li key={row.id}><button type="button" className="td-link" onClick={()=>open(row.id)}>{row.title}<small>{expiry(row.expires_on!)}</small></button></li>)}</ul></Card>}
    <Card icon={FileText} title="Documenti"><select aria-label="Filtra per categoria" value={category} onChange={event=>setCategory(event.target.value)}><option value="">Tutte le categorie</option>{data.categories.filter(id=>data.documents.some(row=>row.category===id)).map(id=><option key={id} value={id}>{names[id]??id}</option>)}</select>
      <ul className="td-list">{rows.map(row=><li key={row.id}><button type="button" className="td-link" onClick={()=>open(row.id)}>{row.title}<small>{[names[row.category]??row.category,row.expires_on&&expiry(row.expires_on),...row.tags.map(tag=>"#"+tag)].filter(Boolean).join(" · ")}</small></button></li>)}</ul>
      {!rows.length&&<p className="td-note">Aggiungi la prima polizza, un contratto o una garanzia: NEXUS ne legge il testo e propone la scadenza.</p>}</Card></div>;
}
