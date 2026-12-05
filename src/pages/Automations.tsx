import { useEffect, useState } from "react";
import {Workflow} from "lucide-react";
import ModuleHeader from "../ModuleHeader";
import InboxRuleEditor, {inboxActions,stepLabels,type InboxRule} from "../InboxRuleEditor";
import {Link,useSearchParams} from "react-router-dom";
import { req } from "../api";
import CalendarFlow, {defaultFlow,validFlow,type Flow} from "../CalendarFlow";
import ReminderLibrary from "../ReminderLibrary";
import { btn, field, panel } from "../planner";

type Rule = { enabled: boolean; lead_minutes: number; category: string; version: number; flow?:Flow|null };
type Run = { event_id: number; starts_at: string; checked_at: string; status: string; attempts: number; error_code: string | null };
type Overview = { available: boolean; rule: Rule | null; runs: Run[] };
const initialRule:Rule={enabled:false,lead_minutes:30,category:"",version:0};
type Match={id:number;title:string;starts_at:string};
function RulePreview({rule}:{rule:Rule}){
  const [matches,setMatches]=useState<Match[]|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  async function preview(){
    setBusy(true);setError("");
    try{setMatches(await req<Match[]>("/automations/calendar-reminder/matches?"+new URLSearchParams({lead_minutes:String(rule.lead_minutes),category:rule.category})));}
    catch(err){setMatches(null);setError((err as Error).message);}
    finally{setBusy(false);}
  }
  return <div className="my-3"><button type="button" className={btn} disabled={busy || rule.lead_minutes<5 || rule.lead_minutes>1440}
    onClick={preview}>{busy?"Ricerca eventi…":"Anteprima eventi corrispondenti"}</button>
    {error && <p role="alert">{error}</p>}
    {matches && <div role="status"><p>{matches.length ? "Eventi nell’intervallo (massimo 50)" : "Nessun evento corrispondente in questo momento."}</p>
      <ul>{matches.map(m=><li key={m.id}><Link className="text-accent" to={"/calendar?evento="+m.id}>{m.title}</Link> · {new Date(m.starts_at).toLocaleString("it-IT")}</li>)}</ul></div>}
  </div>;
}

export default function Automations() {
  const [params]=useSearchParams();
  const selected=params.get("vista");
  const view=selected==="calendario" || selected==="inbox" || selected==="registro"?selected:"regole";
  const [inbox,setInbox]=useState<InboxRule|null>();
  const [data, setData] = useState<Overview | null>(null);
  const [draft, setDraft] = useState<Rule | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setData(null);
    setDraft(null);
    req<Overview>("/automations", { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) { setData(value); setDraft(value.rule??initialRule); }
    }).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [revision]);

  async function save() {
    setBusy(true);
    setError("");
    try {
      const rule = await req<Rule>("/automations/calendar-reminder", { method: "PUT", body: JSON.stringify(draft) });
      setData(old => old && { ...old, rule });
      setDraft(rule);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  const calendar=data?.rule;
  const rules=[
    {key:"calendario",name:"Promemoria calendario",when:calendar?`Evento entro ${calendar.lead_minutes} minuti`:"Evento in arrivo",
      condition:calendar?.category,action:"Crea notifica interna",enabled:data?.available?!!calendar?.enabled:data?null:undefined},
    {key:"inbox",name:"Smistamento Inbox",when:"Nuova voce in Inbox",condition:[inbox?.tag,inbox?.source].filter(Boolean).join(" · "),
      action:inbox?[...(inbox.steps??[]).map(step=>stepLabels[step.kind]),inboxActions[inbox.action]].join(" → "):"Smista la voce",enabled:inbox===null?null:inbox?.enabled},
  ];
  return <section className="mx-auto max-w-[920px] space-y-4">
    <ModuleHeader icon={Workflow} eyebrow="Regole e registro" title="Automazioni" description="Collega eventi, condizioni e azioni nel tuo workspace."
      metrics={[{label:"Regole attive",value:rules.some(r=>r.enabled===undefined)?null:rules.filter(r=>r.enabled).length},
        {label:"Ultimi promemoria",value:data?.available?data.runs.length:null}]}/>
    <nav aria-label="Viste automazioni" className="automation-nav">
      {([["regole","Regole"],["calendario","Designer calendario"],["inbox","Designer Inbox"],["registro","Registro"]] as const).map(([id,label])=>
        <Link key={id} to={id==="regole"?"/automations":"?vista="+id} aria-current={view===id?"page":undefined}>{label}</Link>)}
    </nav>
    {view==="regole" && <ul aria-label="Regole del workspace" className="automation-rules">
      {rules.map(rule=><li key={rule.key} className={panel}>
        <h2>{rule.name}</h2>
        <div className="automation-rule-row">
          <div><small>Quando</small>{rule.when}{rule.condition && <span>{rule.condition}</span>}</div>
          <i aria-hidden="true"/>
          <div><small>Allora</small>{rule.action}</div>
          <span className="automation-state" data-active={rule.enabled===true}>{rule.enabled===true?"Attiva":rule.enabled===false?"Disattivata":rule.enabled===null?"Indisponibile":"Da verificare"}</span>
          <Link className={btn} aria-label={"Modifica "+rule.name} to={"?vista="+rule.key}>Modifica</Link>
        </div>
      </li>)}
    </ul>}
    {error && <p role="alert">{error} <button className={btn} onClick={() => setRevision(n => n+1)}>Ricarica regola</button></p>}
    {!data && !error && <p role="status">Caricamento automazioni…</p>}
    {data && !data.available && <p>Le automazioni calendario sono disabilitate in questo ambiente.</p>}
    {data && draft && <>
      <form hidden={view!=="calendario"} className={panel} onSubmit={e => { e.preventDefault(); void save(); }}>
        <h2 className="font-semibold">Promemoria calendario</h2>
        <p className="mb-3 text-sm text-mute">Crea una notifica interna quando un evento entra nell’intervallo scelto.</p>
        <fieldset disabled={busy} className="grid gap-3">
          <CalendarFlow value={draft.flow??defaultFlow} disabled={busy || !data.available}
            change={flow=>setDraft({...draft,flow,category:flow.nodes.some(n=>n.kind==="condition")?draft.category:""})}/>
          <ol aria-label="Flusso del promemoria" className="grid gap-3 md:grid-cols-3">
            <li className="rounded-xl border border-line p-3"><h3 className="mb-2 font-semibold text-accent">Evento in arrivo</h3>
              <label>Anticipo in minuti<input className={field} type="number" min={5} max={1440} required value={draft.lead_minutes || ""} onChange={e=>setDraft({...draft,lead_minutes:Number(e.target.value)})}/></label></li>
            <li className="rounded-xl border border-line p-3"><h3 className="mb-2 font-semibold text-accent">Filtro categoria</h3>
              <label>Categoria evento (vuota per tutte)<input disabled={!!draft.flow && !draft.flow.nodes.some(n=>n.kind==="condition")} className={field} maxLength={30} value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}/></label></li>
            <li className="rounded-xl border border-line p-3"><h3 className="mb-2 font-semibold text-accent">Notifica interna</h3>
              <p className="text-sm text-mute">Il calendario invia il promemoria al centro notifiche NEXUS.</p></li>
          </ol>
          <RulePreview key={draft.lead_minutes+"|"+draft.category} rule={draft}/>
          <ReminderLibrary conditions={draft} load={values=>setDraft({...draft,...values,flow:values.category && draft.flow && !draft.flow.nodes.some(n=>n.kind==="condition")?defaultFlow:draft.flow})}/>
          <label><input type="checkbox" disabled={!data.available} checked={draft.enabled} onChange={e => setDraft({...draft, enabled:e.target.checked})}/> Attiva promemoria</label>
          <div className="flex gap-2"><button className={btn} disabled={!data.available || !validFlow(draft.flow??defaultFlow) || JSON.stringify(draft) === JSON.stringify(data.rule)}>{busy ? "Salvataggio…" : "Salva regola"}</button>
          <button className={btn} type="button" onClick={()=>setDraft(data.rule??initialRule)}>Scarta modifiche</button></div>
        </fieldset>
        <p role="status" className="mt-2 text-sm">{data.rule?.enabled ? "Regola salvata e attiva" : "Regola disattivata"}</p>
      </form>
      <section hidden={view!=="registro"} className={panel}><header className="flex items-center justify-between gap-2"><h2 className="font-semibold">Ultime esecuzioni</h2>
        <button className={btn} disabled={busy || JSON.stringify(draft) !== JSON.stringify(data.rule??initialRule)} onClick={() => setRevision(n => n+1)}>Aggiorna registro</button></header>
        {!data.runs.length && <p className="mt-3 text-mute">Nessun promemoria elaborato.</p>}
        <ul>{data.runs.map(run => <li key={run.event_id+"-"+run.starts_at} className="border-b border-line py-2">
          {run.status === "sent" ? "Notifica creata" : "Invio fallito"} · <Link className="text-accent" to={"/calendar?evento="+run.event_id}>Evento {run.event_id}</Link> · {new Date(run.checked_at).toLocaleString("it-IT")}
          <small className="block text-mute">Tentativi: {run.attempts}{run.error_code && " · SQLSTATE " + run.error_code}</small>
        </li>)}</ul>
      </section>
    </>}
    <div hidden={view!=="inbox"}><InboxRuleEditor saved={inbox} setSaved={setInbox}/></div>
  </section>;
}
