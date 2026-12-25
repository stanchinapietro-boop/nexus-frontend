import {useEffect,useState} from "react";
import {Check,Copy,HeartPulse,LoaderCircle} from "lucide-react";
import {morningApi,type MorningSettings} from "./daily";
import {failure} from "./life";

export function CopyRow({label,value}:{label:string;value:string}){
  const [state,setState]=useState("Copia");
  return <div className="td-copy"><span><small>{label}</small><code>{value}</code></span><button type="button" className="td-ghost" aria-label={"Copia "+label} onClick={()=>navigator.clipboard.writeText(value).then(()=>setState("Copiato"),()=>setState("Tieni premuto sul testo"))}><Copy size={14}/> {state}</button></div>;
}
const measures=[["Passi","Somma","steps"],["Distanza a piedi e di corsa (in km)","Somma","distance_km"],["Piani saliti","Somma","flights"],["Battito cardiaco","Media","heart_rate"]];
const moment=(value:string)=>new Date(value).toLocaleString("it-IT",{weekday:"long",day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"});

/** Un'app web non può leggere HealthKit: i dati li manda Comandi Rapidi con un codice dedicato. */
export default function HealthConnect({data}:{data:MorningSettings}){
  const [token,setToken]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[before]=useState(data.health_at),[last,setLast]=useState(data.health_at);
  const arrived=last!==null&&last!==before;
  useEffect(()=>{if(location.hash==="#salute")document.getElementById("salute")?.scrollIntoView();},[]);
  useEffect(()=>{
    if(!token||arrived)return;
    const timer=setInterval(()=>{if(!document.hidden)morningApi.read().then(row=>setLast(row.health_at)).catch(()=>{});},4000);
    return()=>clearInterval(timer);
  },[token,arrived]);
  return <section id="salute" className="td-card td-stage" aria-label="Apple Salute" data-done={!!last||undefined}><header><i aria-hidden="true">{last?<Check size={14} strokeWidth={3}/>:<HeartPulse size={14}/>}</i><h2>Apple Salute</h2>{last&&<small>collegata</small>}</header>
    <p>Passi, km, piani di scale e battito arrivano in NEXUS dall’app Comandi Rapidi del tuo iPhone. Si prepara una volta sola, servono circa dieci minuti.</p>
    {last&&<p role="status" className="td-alert ok">Ultimi dati ricevuti {moment(last)}.</p>}
    {error&&<p role="alert" className="td-alert">{error}</p>}
    {!token?<><button type="button" className={data.health_ready?"td-ghost":"td-go"} disabled={busy} onClick={async()=>{setBusy(true);setError("");try{setToken((await morningApi.healthToken()).token);}catch(reason){setError(failure(reason));}finally{setBusy(false);}}}>{data.health_ready?"Crea un nuovo codice":"Collega Apple Salute"}</button>
      {data.health_ready&&<p className="td-note">Un codice nuovo disattiva quello che hai già messo in Comandi Rapidi.</p>}</>
    :<><p className="td-note">Apri questa pagina sull’iPhone, così puoi copiare e incollare. Il codice compare solo adesso: trattalo come una password.</p>
      <CopyRow label="URL Salute" value={location.origin+"/api/morning/health"}/><CopyRow label="Codice Salute" value={"Bearer "+token}/>
      <h3>1. Leggi le misure</h3>
      <ol className="td-how"><li>Apri <b>Comandi Rapidi</b>, tocca <b>+</b> e chiama il comando <b>NEXUS Salute</b>.</li><li>Per ogni riga qui sotto aggiungi due azioni: <b>Trova campioni di Salute</b>, con il tipo indicato e la data di inizio <b>oggi</b>, poi <b>Calcola statistiche</b> con l’operazione indicata.</li></ol>
      <table className="td-table"><thead><tr><th scope="col">Tipo</th><th scope="col">Operazione</th><th scope="col">Chiave</th></tr></thead><tbody>{measures.map(([type,operation,key])=><tr key={key}><td>{type}</td><td>{operation}</td><td><code>{key}</code></td></tr>)}</tbody></table>
      <p className="td-note">Il battito richiede Apple Watch o una fascia cardio. Se usi anche Apple Watch, aggiungi ai passi, ai km e ai piani il filtro <b>Fonte</b> e scegli un solo dispositivo, altrimenti contano doppio.</p>
      <h3>2. Mandale a NEXUS</h3>
      <ol className="td-how"><li>Aggiungi <b>Ottieni contenuti di URL</b> e incolla l’<b>URL Salute</b>. Apri i dettagli e scegli il metodo <b>POST</b>.</li><li>In <b>Intestazioni</b> aggiungi la chiave <code>Authorization</code> e incolla il <b>Codice Salute</b>.</li><li>In <b>Corpo della richiesta</b> scegli <b>JSON</b>. Aggiungi un campo <b>Numero</b> per ogni chiave della tabella e metti come valore il risultato della sua statistica.</li><li>Tocca ▶ e consenti l’accesso a Salute.</li></ol>
      <p role="status" className="td-wait" data-done={arrived||undefined}>{arrived?<><Check size={16} strokeWidth={3}/> Collegamento riuscito, i dati sono arrivati.</>:<><LoaderCircle size={16}/> In attesa dei primi dati…</>}</p>
      <h3>3. Rendilo automatico</h3>
      <ol className="td-how"><li>In <b>Automazione</b> tocca <b>+</b>, scegli <b>App</b>, seleziona un’app che apri spesso e <b>Quando viene aperta</b>.</li><li>Scegli <b>Esegui immediatamente</b>, poi il comando <b>NEXUS Salute</b>.</li></ol>
      <p className="td-note">Con l’iPhone bloccato Salute è cifrata e non si può leggere: per questo conviene partire dall’apertura di un’app e non da un orario. Il totale del giorno è quello dell’ultimo invio.</p>
      <button type="button" className="td-ghost" onClick={()=>setToken("")}>Ho finito</button></>}
    <p className="td-note">I valori che scrivi a mano non vengono mai sostituiti.</p></section>;
}
