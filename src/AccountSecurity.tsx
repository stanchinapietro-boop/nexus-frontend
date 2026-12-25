import {useState,type FormEvent} from "react";
import {account} from "./auth";
import {failure} from "./life";

const field="mt-1 w-full rounded-lg border border-line bg-ink px-3 py-2 text-base",button="inline-flex min-h-11 items-center justify-center rounded-lg border border-line px-4 text-sm hover:bg-raised disabled:opacity-50";
export default function AccountSecurity(){
  const [current,setCurrent]=useState(""),[next,setNext]=useState(""),[code,setCode]=useState(""),[status,setStatus]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  async function act(work:()=>Promise<string>){setBusy(true);setError("");setStatus("");try{setStatus(await work());setCurrent("");setNext("");}catch(reason){setError(failure(reason));}finally{setBusy(false);}}
  return <form className="space-y-3" onSubmit={(event:FormEvent)=>{event.preventDefault();if(next.length<10){setError("La nuova password deve avere almeno 10 caratteri.");return;}void act(async()=>{await account.changePassword(current,next);return "Password cambiata. Gli altri dispositivi dovranno accedere di nuovo.";});}}>
    <label className="block">Password attuale<input type="password" autoComplete="current-password" className={field} value={current} onChange={event=>setCurrent(event.target.value)}/></label>
    <label className="block">Nuova password<input type="password" autoComplete="new-password" className={field} value={next} onChange={event=>setNext(event.target.value)}/></label>
    <div className="flex flex-wrap gap-2"><button className={button} disabled={busy||!current||!next}>Cambia password</button>
      <button type="button" className={button} disabled={busy||!current} onClick={()=>act(async()=>{setCode((await account.recoveryCode(current)).code);return "Codice creato. Quello precedente non vale più.";})}>Crea codice di recupero</button></div>
    <p className="text-sm text-mute">Il codice serve una sola volta, se dimentichi la password. Conservalo fuori da NEXUS.</p>
    {code&&<p className="rounded-lg border border-accent p-3"><code className="select-all break-all text-base">{code}</code></p>}
    {status&&<p role="status">{status}</p>}{error&&<p role="alert" className="text-red-400">{error}</p>}</form>;
}
