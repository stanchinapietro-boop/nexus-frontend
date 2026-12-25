import {useCallback,useEffect,useState,type ReactNode} from "react";
import {Link} from "react-router-dom";
import {AlarmClock,BellRing,Check,Copy,HeartPulse,Send,Smartphone,Trash2} from "lucide-react";
import {currentSubscription,enablePush,isInstalled,isIOS,morningApi,pushSupported,zone,type MorningSettings} from "../daily";
import Schedules from "../Schedules";
import "./today.css";

function Step({number,title,done,children}:{number:number;title:string;done:boolean;children:ReactNode}){
  return <section className="td-card td-stage" data-done={done||undefined}><header><i aria-hidden="true">{done?<Check size={14} strokeWidth={3}/>:number}</i><h2>{title}</h2>{done&&<small>fatto</small>}</header>{children}</section>;
}
function CopyRow({label,value}:{label:string;value:string}){
  const [state,setState]=useState("Copia");
  return <div className="td-copy"><span><small>{label}</small><code>{value}</code></span><button type="button" className="td-ghost" aria-label={"Copia "+label} onClick={()=>navigator.clipboard.writeText(value).then(()=>setState("Copiato"),()=>setState("Tieni premuto sul testo"))}><Copy size={14}/> {state}</button></div>;
}
export default function Morning(){
  const [data,setData]=useState<MorningSettings|null>(null),[endpoint,setEndpoint]=useState<string|null>(null);
  const [token,setToken]=useState(""),[error,setError]=useState(""),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
  const installed=isInstalled(),supported=pushSupported();
  const load=useCallback(async()=>{const [fresh,sub]=await Promise.all([morningApi.read(),currentSubscription()]);setData(fresh);setEndpoint(sub?.endpoint??null);},[]);
  useEffect(()=>{load().catch((reason:Error)=>setError(reason.message));},[load]);
  async function act(work:()=>Promise<string|void>){
    setBusy(true);setError("");setStatus("");
    try{const text=await work();await load();setStatus(text??"");}catch(reason){setError((reason as Error).message);}finally{setBusy(false);}
  }
  if(!data)return <div className="td"><p role={error?"alert":"status"}>{error||"Carico le notifiche…"}</p></div>;
  const here=data.devices.some(device=>device.endpoint===endpoint);
  const change=(patch:Partial<MorningSettings>)=>act(()=>morningApi.save({enabled:data.enabled,each:data.each,timezone:zone(),...patch}));
  return <div className="td td-morning"><h1><AlarmClock size={24} aria-hidden="true"/> Il buongiorno di NEXUS</h1>
    <p className="td-note">Ricevi la tua giornata all’ora che scegli, o appena spegni la sveglia. Una volta al giorno, anche con l’app chiusa.</p>
    {error&&<p role="alert" className="td-alert">{error}</p>}{status&&<p role="status" className="td-alert ok">{status}</p>}
    <Step number={1} title="Metti NEXUS sulla Home" done={installed}>{installed?<p>Stai usando l’app installata.</p>:<><p><Smartphone size={15} aria-hidden="true"/> Su iPhone apri questa pagina in <b>Safari</b>, tocca <b>Condividi</b>, poi <b>Aggiungi alla schermata Home</b>. Da quel momento apri NEXUS dall’icona.</p>{isIOS()&&<p>Le notifiche su iPhone funzionano solo dall’app installata.</p>}</>}</Step>
    <Step number={2} title="Attiva le notifiche" done={here}>{here?<p>Questo dispositivo riceve il buongiorno.</p>:supported?<button type="button" className="td-go" disabled={busy} onClick={()=>act(async()=>{await enablePush(data.public_key);return "Notifiche attive su questo dispositivo.";})}><BellRing size={15}/> Attiva su questo dispositivo</button>:<p>{isIOS()?"Prima installa l’app dal punto 1, poi aprila dall’icona. Serve iOS 16.4 o successivo.":"Questo browser non supporta le notifiche push."}</p>}
      {!!data.devices.length&&<ul className="td-list">{data.devices.map(device=><li key={device.id}><span>{device.name||"Dispositivo"}{device.endpoint===endpoint&&" (questo)"}<small>dal {new Date(device.created_at).toLocaleDateString("it-IT")}</small></span><button type="button" className="td-x" disabled={busy} aria-label={"Rimuovi "+(device.name||"dispositivo")} onClick={()=>act(async()=>{await morningApi.removeDevice(device.id);if(device.endpoint===endpoint)await (await currentSubscription())?.unsubscribe();})}><Trash2 size={15}/></button></li>)}</ul>}</Step>
    <Step number={3} title="Collega la sveglia (facoltativo)" done={data.alarm_ready&&!token}>
      {token?<><CopyRow label="URL" value={location.origin+"/api/morning/alarm"}/><CopyRow label="Authorization" value={"Bearer "+token}/><p className="td-note">Il codice compare solo adesso. Trattalo come una password.</p>
        <ol className="td-how"><li>Apri l’app <b>Comandi Rapidi</b>, scheda <b>Automazione</b>, tocca <b>+</b> e scegli <b>Sveglia</b>.</li><li>Seleziona <b>Quando viene interrotta</b>, la tua sveglia (o qualsiasi) ed <b>Esegui immediatamente</b>.</li><li>Crea un’automazione vuota e aggiungi l’azione <b>Ottieni contenuti di URL</b>. Incolla l’URL.</li><li>Espandi l’azione: Metodo <b>POST</b>, poi in <b>Intestazioni</b> aggiungi <code>Authorization</code> e incolla il secondo valore.</li><li>L’orario fisso qui sotto resta come riserva: se il buongiorno è già arrivato, non lo riceverai due volte.</li></ol>
        <button type="button" className="td-ghost" onClick={()=>setToken("")}>Ho finito</button></>
      :<><p>{data.alarm_ready?"Codice già creato. Uno nuovo disattiva il precedente e va incollato di nuovo in Comandi Rapidi.":"L’app Comandi Rapidi dell’iPhone avvisa NEXUS quando spegni la sveglia. Si prepara una volta sola."}</p><button type="button" className={data.alarm_ready?"td-ghost":"td-go"} disabled={busy} onClick={()=>act(async()=>{setToken((await morningApi.token()).token);})}>{data.alarm_ready?"Crea un nuovo codice":"Crea il codice della sveglia"}</button></>}
      {data.last_day&&<p className="td-note">Ultimo buongiorno: {new Date(data.last_day+"T12:00").toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"})}.</p>}</Step>
    <section id="salute" className="td-card td-stage" aria-label="Apple Salute"><header><i aria-hidden="true"><HeartPulse size={14}/></i><h2>Apple Salute (facoltativo)</h2></header>
      <p>Un’app web non può leggere Salute da sola. Comandi Rapidi può inviare passi, sonno, movimento e peso a NEXUS una volta al giorno. I valori che scrivi a mano non vengono sostituiti.</p>
      <details><summary>Come si prepara</summary><CopyRow label="URL Salute" value={location.origin+"/api/morning/health"}/><ol className="td-how"><li>Usa la stessa intestazione <code>Authorization</code> della sveglia. Se non l’hai più, crea un nuovo codice al punto 3.</li><li>In Comandi Rapidi crea un’automazione <b>Ora del giorno</b> e aggiungi <b>Trova campioni di salute</b>, per esempio i passi di oggi, poi <b>Calcola statistiche</b> con <b>Somma</b>.</li><li>Aggiungi <b>Ottieni contenuti di URL</b> con l’URL qui sopra, metodo <b>POST</b>, corpo <b>JSON</b>.</li><li>Nel JSON inserisci solo i campi che hai, come numeri: <code>steps</code>, <code>sleep_minutes</code>, <code>move_minutes</code>, <code>weight_kg</code>.</li></ol></details></section>
    <Schedules/>
    <Step number={4} title="Prova e preferenze" done={false}><button type="button" className="td-go" disabled={busy||!data.devices.length} onClick={()=>act(async()=>{const result=await morningApi.test();return result.sent?"Prova inviata: "+result.title:"Nessun dispositivo raggiunto. Riattiva le notifiche al punto 2.";})}><Send size={15}/> Manda una prova adesso</button>
      <label className="td-switch"><input type="checkbox" role="switch" checked={data.enabled} disabled={busy} onChange={event=>change({enabled:event.target.checked})}/> Buongiorno attivo</label>
      <label className="td-switch"><input type="checkbox" role="switch" checked={data.each} disabled={busy} onChange={event=>change({each:event.target.checked})}/> Dopo il riepilogo, un avviso per ogni cosa da fare (massimo 5)</label></Step>
    <Link to="/today" className="td-ghost">Torna a Oggi</Link></div>;
}
