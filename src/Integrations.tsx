import {useCallback, useEffect, useRef, useState, type FormEvent} from "react";
import {Link} from "react-router-dom";
import {ExternalLink, RefreshCw} from "lucide-react";
import {req} from "./api";

type Field={name:string;label:string;secret:boolean;kind:string};
type Service={id:string;name:string;group:string;shows:string;fields:Field[];steps:string[];link:string;inbox:string;connected:boolean;managed:boolean};
type Item={key:string;title:string;detail:string;when:string|null;url:string;request_id:string};

const button="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line px-4 text-sm hover:bg-raised disabled:opacity-50";
const input="w-full rounded-lg border border-line bg-ink px-3 py-2 text-base";
const text=(err:unknown)=>err instanceof Error?err.message:"Operazione non riuscita. Riprova.";
function when(value:string|null){
  if(!value)return "";
  // Le date senza orario restano nel giorno indicato, senza conversione di fuso.
  if(value.length===10)return new Date(value+"T12:00:00").toLocaleDateString("it-IT",{day:"numeric",month:"short"});
  const day=new Date(value);
  return Number.isNaN(day.getTime())?"":day.toLocaleString("it-IT",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
}

function Contents({service}:{service:Service}){
  const [items,setItems]=useState<Item[]|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [saved,setSaved]=useState<Record<string,string>>({});
  const active=useRef(true);
  const load=useCallback(async()=>{
    setBusy(true);setError("");
    try{const rows=await req<Item[]>(`/integrations/${service.id}/items`);if(active.current)setItems(rows);}
    catch(err){if(active.current)setError(text(err));}
    finally{if(active.current)setBusy(false);}
  },[service.id]);
  useEffect(()=>{active.current=true;void load();return()=>{active.current=false;};},[load]);
  async function keep(item:Item){
    setSaved(old=>({...old,[item.key]:"Salvo…"}));
    try{
      await req("/inbox",{method:"POST",body:JSON.stringify({title:item.title,content:[item.detail,item.url].filter(Boolean).join("\n"),
        kind:service.inbox,source:service.name,due_date:service.inbox==="task"&&service.id!=="github"?item.when?.slice(0,10)??null:null,request_id:item.request_id})});
      setSaved(old=>({...old,[item.key]:"In Inbox"}));
    }catch(err){setSaved(old=>{const next={...old};delete next[item.key];return next;});setError(text(err));}
  }
  return <div className="space-y-2 border-t border-line pt-3">
    <div className="flex items-center justify-between gap-2"><span className="text-sm text-mute">{service.shows}</span>
      <button className={button} disabled={busy} onClick={load} aria-label={`Aggiorna ${service.name}`}><RefreshCw size={14} aria-hidden="true"/>{busy?"Aggiorno…":"Aggiorna"}</button></div>
    {error&&<p role="alert" className="text-sm text-amber-300">{error}</p>}
    {items?.length===0&&<p className="text-sm text-mute">Niente da mostrare.</p>}
    {!!items?.length&&<ul className="max-h-96 divide-y divide-line overflow-y-auto" aria-label={`Contenuti di ${service.name}`}>
      {items.map(item=><li key={item.key} className="flex items-center gap-3 py-2">
        <div className="min-w-0 flex-1">
          {item.url?<a href={item.url} target="_blank" rel="noopener noreferrer" className="block truncate hover:text-accent">{item.title}</a>:<span className="block truncate">{item.title}</span>}
          <span className="block truncate text-xs text-mute">{[when(item.when),item.detail].filter(Boolean).join(" · ")}</span></div>
        {service.id!=="ticktick"&&<button className={button+" shrink-0"} disabled={!!saved[item.key]} onClick={()=>keep(item)} aria-label={`Salva in Inbox: ${item.title}`}>{saved[item.key]??"Salva"}</button>}
      </li>)}</ul>}
    {service.id==="ticktick"&&<Link className={button} to="/tasks">Apri le attività</Link>}
  </div>;
}

function Connect({service,onDone}:{service:Service;onDone:()=>void}){
  const [values,setValues]=useState<Record<string,string>>({}),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  async function submit(e:FormEvent){
    e.preventDefault();setBusy(true);setError("");
    try{await req(`/integrations/${service.id}`,{method:"PUT",body:JSON.stringify({fields:values})});setValues({});onDone();}
    catch(err){setError(text(err));}
    finally{setBusy(false);}
  }
  return <form onSubmit={submit} className="space-y-3 border-t border-line pt-3">
    <ol className="list-decimal space-y-1 pl-5 text-sm text-mute">{service.steps.map(step=><li key={step}>{step}</li>)}</ol>
    {service.link&&<a href={service.link} target="_blank" rel="noopener noreferrer" className={button}>Apri {service.name}<ExternalLink size={14} aria-hidden="true"/></a>}
    {service.fields.map(field=><label key={field.name} className="block space-y-1 text-sm"><span>{field.label}</span>
      <input className={input} required maxLength={1200} type={field.secret?"password":field.kind} autoComplete="off" autoCapitalize="none" spellCheck={false}
        value={values[field.name]??""} onChange={e=>setValues({...values,[field.name]:e.target.value})}/></label>)}
    {error&&<p role="alert" className="text-sm text-amber-300">{error}</p>}
    <button className={button+" bg-accent font-medium text-black"} disabled={busy}>{busy?"Verifico l’accesso…":"Verifica e collega"}</button>
  </form>;
}

function Card({service,reload}:{service:Service;reload:()=>void}){
  const [open,setOpen]=useState(false),[confirm,setConfirm]=useState(false),[error,setError]=useState("");
  async function disconnect(){
    setError("");
    try{await req(`/integrations/${service.id}`,{method:"DELETE"});setOpen(false);setConfirm(false);reload();}
    catch(err){setError(text(err));}
  }
  return <article className="space-y-3 rounded-xl border border-line bg-ink p-4" aria-label={service.name}>
    <div className="flex flex-wrap items-center gap-3">
      <div className="min-w-0 flex-1"><h4 className="font-medium">{service.name}</h4>
        <p className="text-sm text-mute">{service.connected?<span className="text-green-400">Collegato</span>:service.shows}</p></div>
      <button className={button} aria-expanded={open} onClick={()=>setOpen(!open)}>{open?"Chiudi":service.connected?"Mostra":"Collega"}</button>
      {service.connected&&!service.managed&&(confirm
        ?<><button className={button+" text-red-400"} onClick={disconnect}>Conferma</button><button className={button} onClick={()=>setConfirm(false)}>Annulla</button></>
        :<button className={button} onClick={()=>setConfirm(true)}>Scollega</button>)}
    </div>
    {error&&<p role="alert" className="text-sm text-amber-300">{error}</p>}
    {open&&(service.connected?<Contents service={service}/>:<Connect service={service} onDone={reload}/>)}
  </article>;
}

export default function Integrations(){
  const [services,setServices]=useState<Service[]|null>(null),[error,setError]=useState("");
  const load=useCallback(()=>{setError("");req<Service[]>("/integrations").then(setServices).catch(err=>setError(text(err)));},[]);
  useEffect(load,[load]);
  if(error)return <div className="space-y-2"><p role="alert" className="text-amber-300">{error}</p><button className={button} onClick={load}>Riprova</button></div>;
  if(!services)return <p role="status">Caricamento…</p>;
  const groups=[...new Set(services.map(s=>s.group))];
  return <div className="space-y-5">
    <p className="text-sm text-mute">NEXUS legge i dati dalle applicazioni che colleghi. Le chiavi vengono verificate, cifrate e mai più mostrate. Puoi scollegarle quando vuoi.</p>
    {groups.map(group=><section key={group} className="space-y-2"><h3 className="text-sm font-semibold text-mute">{group}</h3>
      <div className="grid gap-3">{services.filter(s=>s.group===group).map(s=><Card key={s.id} service={s} reload={load}/>)}</div></section>)}
  </div>;
}
