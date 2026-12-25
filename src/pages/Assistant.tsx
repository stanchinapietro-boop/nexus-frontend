import {useCallback,useEffect,useRef,useState,type FormEvent} from "react";
import {Link} from "react-router-dom";
import {ArrowUp,Check,FileText,MessageSquarePlus,Settings2,Sparkles,Trash2,X} from "lucide-react";
import {assistantApi,failure,type AssistantState,type ChatMessage} from "../life";
import "./today.css";

const ideas=["Cosa devo fare per prima cosa oggi?","Domani alle 15 ho il dentista","Quando scade la mia assicurazione?","Com’è andato il sonno questa settimana?"];
const states={pending:"Da confermare",running:"In corso",done:"Fatto",rejected:"Annullata",failed:"Non riuscita"};

function Settings({state,onChange,onError}:{state:AssistantState;onChange:()=>Promise<void>;onError:(text:string)=>void}){
  const [provider,setProvider]=useState(state.own_provider||"gateway"),[model,setModel]=useState(state.own_provider||!state.configured?"":state.model),[token,setToken]=useState(""),[busy,setBusy]=useState(false);
  async function act(work:()=>Promise<void>){setBusy(true);onError("");try{await work();setToken("");await onChange();}catch(reason){onError(failure(reason));}finally{setBusy(false);}}
  return <section className="td-card" aria-label="Impostazioni assistente"><header><i aria-hidden="true"><Settings2 size={14}/></i><h2>Impostazioni</h2></header>
    <p className="td-note">{state.configured?`In uso: ${state.provider}, modello ${state.model}.`:"Nessun provider AI attivo."} {state.configured&&(state.semantic?"Ricerca nei documenti per significato attiva sui nuovi file.":"Ricerca nei documenti per parole.")}</p>
    <form className="td-form" onSubmit={event=>{event.preventDefault();void act(()=>assistantApi.settings({consent:state.consent,provider,model:model.trim(),token:token||null}));}}>
      <label>Provider<select value={provider} onChange={event=>setProvider(event.target.value)}>{state.providers.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
      <label>Modello<input value={model} maxLength={100} placeholder={state.providers.find(row=>row.id===provider)?.model||"Nome del modello"} onChange={event=>setModel(event.target.value)}/></label>
      <label className="wide">Chiave API<input type="password" autoComplete="off" className="td-field" value={token} maxLength={1000} placeholder={state.own_key&&provider===state.own_provider?"Già salvata. Scrivi per sostituirla":"Incolla la chiave"} onChange={event=>setToken(event.target.value.trim())}/></label>
      <p className="td-note wide">La chiave viene cifrata sul server e non torna più al telefono.</p>
      <div className="td-actions wide">{state.own_key&&<button type="button" className="td-ghost" disabled={busy} onClick={()=>act(()=>assistantApi.settings({consent:state.consent,provider,token:""}))}>Rimuovi chiave</button>}<button className="td-go" disabled={busy}>Salva</button></div></form>
    <h3>Cosa ricorda di te</h3>{state.memory.length?<ul className="td-list">{state.memory.map(row=><li key={row.id}><span>{row.fact}</span><button type="button" className="td-x" disabled={busy} aria-label={"Dimentica: "+row.fact} onClick={()=>act(()=>assistantApi.forget(row.id))}><X size={15}/></button></li>)}</ul>:<p className="td-note">Ancora nulla. Puoi dirgli “ricorda che mi alleno di mattina”.</p>}
    {state.consent&&<div className="td-actions"><button type="button" className="td-ghost" disabled={busy} onClick={()=>act(()=>assistantApi.settings({consent:false,provider:state.own_provider,model:state.own_provider?state.model:""}))}>Disattiva l’assistente</button></div>}
  </section>;
}
export default function Assistant(){
  const [state,setState]=useState<AssistantState|null>(null),[error,setError]=useState(""),[text,setText]=useState(""),[busy,setBusy]=useState(false),[settings,setSettings]=useState(false);
  const [talk,setTalk]=useState<number|null>(null),[messages,setMessages]=useState<ChatMessage[]>([]),end=useRef<HTMLDivElement>(null);
  const load=useCallback(async()=>{try{setState(await assistantApi.state());}catch(reason){setError(failure(reason));}},[]);
  useEffect(()=>{void load();},[load]);
  useEffect(()=>{if(messages.length)end.current?.scrollIntoView({block:"end"});},[messages,busy]);
  if(!state)return <div className="td"><p role={error?"alert":"status"}>{error||"Preparo l’assistente…"}</p></div>;
  async function ask(question:string){
    const clean=question.trim();if(!clean||busy)return;
    const draft:ChatMessage={id:-Date.now(),role:"user",content:clean,actions:[],sources:[],created_at:""};
    setBusy(true);setError("");setText("");setMessages(rows=>[...rows,draft]);
    try{const reply=await assistantApi.chat(clean,talk);setTalk(reply.conversation_id);setMessages(rows=>[...rows,reply.message]);void load();}
    catch(reason){setMessages(rows=>rows.filter(row=>row!==draft));setText(clean);setError(failure(reason));}finally{setBusy(false);}
  }
  async function open(id:number|null){
    setError("");setSettings(false);
    if(id===null){setTalk(null);setMessages([]);return;}
    try{const found=await assistantApi.conversation(id);setTalk(id);setMessages(found.messages);}catch(reason){setError(failure(reason));}
  }
  async function decide(message:ChatMessage,position:number,approve:boolean){
    setBusy(true);setError("");
    try{const next=await assistantApi.decide(message.id,position,approve);setMessages(rows=>rows.map(row=>row.id===next.id?next:row));}
    catch(reason){setError(failure(reason));if(talk)await open(talk);}finally{setBusy(false);}
  }
  const ready=state.configured&&state.consent;
  return <div className="td td-assistant"><header><h1><Sparkles size={22} aria-hidden="true"/> Assistente</h1>
      {!!state.conversations.length&&<select aria-label="Conversazioni" value={talk??""} onChange={event=>void open(Number(event.target.value)||null)}><option value="">Nuova conversazione</option>{state.conversations.map(row=><option key={row.id} value={row.id}>{row.title}</option>)}</select>}
      {talk!==null&&<><button type="button" className="td-x" aria-label="Nuova conversazione" onClick={()=>open(null)}><MessageSquarePlus size={18}/></button><button type="button" className="td-x" aria-label="Elimina conversazione" onClick={async()=>{if(!window.confirm("Eliminare questa conversazione?"))return;try{await assistantApi.removeConversation(talk);await open(null);await load();}catch(reason){setError(failure(reason));}}}><Trash2 size={17}/></button></>}
      <button type="button" className="td-x" aria-label="Impostazioni assistente" aria-expanded={settings} onClick={()=>setSettings(!settings)}><Settings2 size={18}/></button></header>
    {!state.consent&&<section className="td-card" aria-label="Attiva l’assistente"><h2>Attiva l’assistente</h2><p>Per rispondere, NEXUS invia al provider AI la tua domanda e i dati che servono: impegni, attività, abitudini, benessere, appunti e passaggi dei documenti. Anche i nuovi documenti vengono letti dal modello per proporre titolo, categoria e scadenza.</p><p className="td-note">Puoi disattivarlo quando vuoi. Le modifiche e le eliminazioni chiedono sempre conferma.</p><div className="td-actions"><button type="button" className="td-go" onClick={async()=>{try{await assistantApi.settings({consent:true,provider:state.own_provider,model:state.own_provider?state.model:""});await load();}catch(reason){setError(failure(reason));}}}>Acconsento e attivo</button></div></section>}
    {state.consent&&!state.configured&&<p className="td-alert">Manca un provider AI. Apri le impostazioni qui sotto e incolla una chiave API: fino ad allora l’assistente non può rispondere.</p>}
    {(settings||state.consent&&!state.configured)&&<Settings key={state.own_provider+state.own_key+state.model} state={state} onChange={load} onError={setError}/>}
    {ready&&!messages.length&&<div className="td-ideas"><p>Chiedi della tua giornata, dei documenti o di’ cosa aggiungere.</p>{ideas.map(idea=><button key={idea} type="button" className="td-ghost" disabled={busy} onClick={()=>ask(idea)}>{idea}</button>)}</div>}
    <ol className="td-talk" aria-label="Conversazione">{messages.map(row=><li key={row.id} data-role={row.role}><p>{row.content.replace(/\*\*(.+?)\*\*/g,"$1")}</p>
      {row.actions.map((action,index)=><div key={index} className="td-action" data-status={action.status}><span>{action.to&&action.status==="done"?<Link to={action.to}>{action.label}</Link>:action.label}<small>{states[action.status]}</small></span>
        {action.status==="pending"&&<><button type="button" className="td-ghost" disabled={busy} onClick={()=>decide(row,index,false)}>Annulla</button><button type="button" className="td-go" disabled={busy} onClick={()=>decide(row,index,true)}>Conferma</button></>}{action.status==="done"&&<Check size={16} aria-hidden="true"/>}</div>)}
      {!!row.sources.length&&<p className="td-sources">Fonte: {row.sources.map(source=><Link key={source.to} to={source.to}><FileText size={13} aria-hidden="true"/> {source.title}</Link>)}</p>}</li>)}
      {busy&&<li data-role="assistant" role="status"><p className="td-note">Sto guardando i tuoi dati…</p></li>}</ol>
    {error&&<p role="alert" className="td-alert">{error}</p>}<div ref={end}/>
    {ready&&<form className="td-ask" onSubmit={(event:FormEvent)=>{event.preventDefault();void ask(text);}}><textarea rows={1} maxLength={4000} aria-label="Scrivi all’assistente" placeholder="Scrivi all’assistente" value={text} onChange={event=>setText(event.target.value)} onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey&&!event.nativeEvent.isComposing&&matchMedia("(pointer:fine)").matches){event.preventDefault();void ask(text);}}}/><button aria-label="Invia" disabled={busy||!text.trim()}><ArrowUp size={19}/></button></form>}
    <Link className="td-note text-accent" to="/life?tab=assistente">Piano del giorno calcolato senza AI</Link></div>;
}
