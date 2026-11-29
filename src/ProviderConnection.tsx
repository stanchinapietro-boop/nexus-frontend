import {useState} from "react";
import {req} from "./api";
import {btn} from "./planner";
export default function ProviderConnection(){
  const [message,setMessage]=useState(""),[busy,setBusy]=useState(false);
  async function check(){
    setBusy(true);setMessage("");
    try {
      const result=await req<{listed:boolean}>("/planner/assistant/connection");
      setMessage(result.listed?"Il modello configurato compare nel catalogo del provider.":"Catalogo raggiunto. Il modello configurato non compare nella lista.");
    } catch(err){setMessage((err as Error).message);}
    finally{setBusy(false);}
  }
  return <div><button className={btn} disabled={busy} onClick={check}>{busy?"Verifica in corso…":"Verifica connessione al provider"}</button>
    {message && <p role="status">{message}</p>}</div>;
}
