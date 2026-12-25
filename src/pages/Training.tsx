import ModuleHeader from "../ModuleHeader";
import {Activity,Volleyball} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { req } from "../api";
import { lifeApi, type LifeWorkout } from "../lifeResources";
import { btn, field, moveDay, panel } from "../planner";
import { displayDay, usePrefs } from "../prefs";
import VolleyMetrics from "./VolleyMetrics";
import VolleyActions from "./VolleyActions";
import VolleyAnalysis from "./VolleyAnalysis";
import VolleyCourt from "./VolleyCourt";
import {Wellbeing} from "./Trends";
import {HealthToday} from "../HealthSummary";
import {ModuleCard,ModuleCards} from "../ModuleCards";
import {isVolleySession,TrainingWeek} from "../TrainingWeek";

type Draft = Omit<LifeWorkout, "completed" | "id">;
function empty(day: string, volley: boolean): Draft {
  return { day, name: "", sport: volley ? "Volley" : "", notes: "", description: "", place: "", duration_minutes: 0, intensity: null };
}

export default function Training({ volley }: { volley: boolean }) {
  const [params,setParams] = useSearchParams();
  const selected = params.get("allenamento");
  const requested=params.get("vista");
  const view=!volley && (requested==="schede"||requested==="storico"||requested==="benessere")?requested:"log";
  const templateId=volley?null:params.get("modello");
  const loadedTemplate=useRef<string|null>(null);
  const [period,setPeriod] = useState("all");
  const [sport,setSport] = useState("");
  const prefs = usePrefs();
  const today = displayDay(new Date(), prefs);
  const [rows, setRows] = useState<LifeWorkout[] | null>(null);
  const [reload, setReload] = useState(0);
  const [draft, setDraft] = useState(() => empty(today, volley));
  const [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [metricsAvailable, setMetricsAvailable] = useState(false);
  const [actionsAvailable, setActionsAvailable] = useState(false);
  const [actionRevision, refreshActions] = useState(0);
  const [analysisRevision,refreshAnalysis]=useState(0);
  const [metricsWorkout, setMetricsWorkout] = useState<number | null>(null);
  useEffect(() => {
    if (!volley) return;
    const controller = new AbortController();
    req<{metrics: boolean; actions?: boolean}>("/life/volley/capabilities", { signal: controller.signal })
      .then(result => { setMetricsAvailable(result.metrics); setActionsAvailable(result.actions === true); })
      .catch(() => { if (!controller.signal.aborted) { setMetricsAvailable(false); setActionsAvailable(false); } });
    return () => controller.abort();
  }, [volley]);
  useEffect(() => {
    let live = true;
    setError("");
    lifeApi.workouts().then(data => { if (live) setRows(data); }).catch(e => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [reload]);
  const visible = rows?.filter(row => !volley || isVolleySession(row));
  useEffect(()=>{
    if(!templateId){loadedTemplate.current=null;return;}
    if(!rows||loadedTemplate.current===templateId)return;
    loadedTemplate.current=templateId;
    const source=rows.find(row=>String(row.id)===templateId);
    if(!source){setError("Scheda di origine non disponibile.");return;}
    setEditing(null);
    setDraft({...empty(today,false),name:source.name,sport:source.sport,place:source.place,description:source.description,duration_minutes:source.duration_minutes});
  },[templateId,rows,today]);
  const sports = [...new Set(visible?.map(row=>row.sport) ?? [])].sort();
  const history = visible?.filter(row => selected ? String(row.id)===selected :
    (!sport || row.sport===sport) && (period==="all" || row.day <= today && row.day >= moveDay(today,1-Number(period))));
  const completed = history?.filter(row => row.completed);
  function reset() { setEditing(null); setDraft(empty(today, volley)); }
  async function mutate(action: () => Promise<void>) {
    setBusy(true); setError("");
    try { await action(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <div className="mx-auto max-w-[920px] space-y-4">
    <ModuleHeader icon={volley?Volleyball:Activity} eyebrow={volley?"Diario tecnico":"Il tuo benessere"} title={volley?"Volley":"Health & Fitness"}
      description={volley?"Allenamenti, fondamentali e rendimento per sessione.":"Allenamenti, attività e progressi nel tempo."}
      metrics={[{label:"Allenamenti",value:visible?.length??null},
        {label:"Completati",value:visible?.filter(row=>row.completed).length??null}]}/>
    {!volley && <nav aria-label="Sezioni Health" className="module-section-nav"><div className="section-segments">
      <Link to="/health" aria-current={view==="log"?"true":undefined}>Oggi</Link>
      <Link to="/health?vista=benessere" aria-current={view==="benessere"?"true":undefined}>Benessere</Link>
      <Link to="/health?vista=storico" aria-current={view==="storico"||view==="schede"?"true":undefined}>Allenamenti</Link></div>
      <div className="section-pills">{(view==="log"||view==="benessere"?[["log","Log"]]:[["storico","Storico"],["schede","Schede"]]).map(([id,label])=>
        <Link key={id} to={id==="log"?"/health":"/health?vista="+id} aria-current={view===id?"page":undefined}>{label}</Link>)}
      <Link to="/volley">Volley</Link></div></nav>}
    {volley && <Link className="text-accent" to="/health">Tutti gli sport</Link>}
    {error && <p role="alert">{error} <button className={btn} onClick={() => setReload(n => n+1)}>Ricarica storico</button></p>}
    {!volley&&view==="log"&&<HealthToday day={today}/>}
    {view==="benessere"?<Wellbeing/>:<ModuleCards key={volley?"volley":"health"} group={volley?"volley":"health"}>
    {volley && metricsAvailable && <ModuleCard id="metrics" title="Rendimento tecnico" wide><VolleyAnalysis end={today} revision={analysisRevision}/></ModuleCard>}
    {volley && <ModuleCard id="court" title="Schema tattico" wide><VolleyCourt/></ModuleCard>}
    {rows && <ModuleCard id="weekly" title="Riepilogo settimanale" filtered={view!=="log"}><TrainingWeek rows={rows} today={today} volley={volley}/></ModuleCard>}
    {!volley && <ModuleCard id="templates" title="Schede di allenamento" wide filtered={view!=="schede"}><section className={panel}>
      <h2 className="font-semibold">Schede di allenamento</h2><p className="text-sm text-mute">Scegli una sessione registrata come base per il prossimo allenamento.</p>
      {rows===null && !error && <p role="status">Caricamento…</p>}{rows?.length===0 && <p>Nessun allenamento registrato.</p>}
      {rows?.map(row=><div key={row.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3"><div><strong>{row.name}</strong>
        <p className="text-sm text-mute">{row.day} · {row.sport} · {row.duration_minutes} min</p></div><Link className={btn} aria-label={"Usa come scheda "+row.name} to={"/health?modello="+row.id}>Usa come scheda</Link></div>)}</section></ModuleCard>}
    <ModuleCard id="entry" title="Registrazione allenamento" wide filtered={view!=="log" && editing===null}><form className={panel} onSubmit={event => {
      event.preventDefault();
      void mutate(async () => {
        const result = await req<LifeWorkout>("/life/workouts" + (editing === null ? "" : "/" + editing),
          { method: editing === null ? "POST" : "PUT", body: JSON.stringify(draft) });
        setRows(old => [...(old ?? []).filter(row => row.id !== result.id), result].sort((a,b) => b.day.localeCompare(a.day)));
        refreshAnalysis(n=>n+1);reset();if(templateId)setParams({}, {replace:true});
      });
    }}>
      <h2 className="font-semibold">{editing === null ? "Registra allenamento" : "Modifica allenamento"}</h2>
      <fieldset disabled={busy || rows === null} className="grid gap-3 sm:grid-cols-2">
        <label>Nome allenamento<input required maxLength={160} className={field} value={draft.name} onChange={e => setDraft({...draft, name:e.target.value})}/></label>
        {!volley && <label>Sport<input required maxLength={40} className={field} value={draft.sport} onChange={e => setDraft({...draft, sport:e.target.value})}/></label>}
        <label>Data<input required type="date" className={field} value={draft.day} onChange={e => setDraft({...draft, day:e.target.value})}/></label>
        <label>Luogo<input maxLength={180} className={field} value={draft.place} onChange={e=>setDraft({...draft,place:e.target.value})}/></label>
        <label>Descrizione<textarea maxLength={4000} className={field} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
        <label>Durata in minuti<input required type="number" min={0} max={1440} className={field} value={draft.duration_minutes} onChange={e => setDraft({...draft, duration_minutes:Number(e.target.value)})}/></label>
        <label>Intensità da 1 a 10<input type="number" min={1} max={10} className={field} value={draft.intensity ?? ""} onChange={e => setDraft({...draft, intensity:e.target.value ? Number(e.target.value) : null})}/></label>
        <label>Note tecniche<textarea maxLength={4000} className={field} value={draft.notes} onChange={e => setDraft({...draft, notes:e.target.value})}/></label>
        <button className={btn} disabled={!draft.name.trim() || !draft.sport.trim()}>Salva allenamento</button>
        {editing !== null && <button className={btn} type="button" onClick={reset}>Annulla modifica</button>}
      </fieldset>
    </form></ModuleCard>
    <ModuleCard id="history" title="Storico allenamenti" wide filtered={view==="schede"}>
    <section className={panel}><h2 className="font-semibold">Storico allenamenti</h2>
      {selected ? <button className={btn} onClick={()=>setParams({})}>Torna allo storico completo</button> :
        <div className="flex flex-wrap gap-3"><label>Periodo dello storico<select className={field} value={period} onChange={e=>setPeriod(e.target.value)}>
          <option value="all">Tutto lo storico</option>{[7,30,90].map(days=><option key={days} value={days}>Ultimi {days} giorni</option>)}</select></label>
          {!volley && <label>Sport nello storico<select className={field} value={sport} onChange={e=>setSport(e.target.value)}>
            <option value="">Tutti gli sport</option>{sports.map(name=><option key={name}>{name}</option>)}</select></label>}</div>}
      {completed && <p>{completed.length} sessioni completate · {completed.reduce((total,row) => total + row.duration_minutes, 0)} minuti</p>}
      {!visible && !error && <p role="status">Caricamento…</p>}
      {history?.length === 0 && <p>{selected ? "Allenamento non disponibile." : "Nessun allenamento per questa selezione."}</p>}
      {history?.map(row => <article key={row.id} className="space-y-2 border-t border-line py-3">
        <h3><Link className="hover:text-accent" to={(volley?"/volley":"/health")+"?allenamento="+row.id}>{row.name}</Link></h3><p className="text-sm text-mute">{row.day} · {row.sport} · {row.duration_minutes} min{row.intensity !== null && " · Intensità " + row.intensity + "/10"}</p>
        {row.place && <p className="text-sm text-mute">{row.place}</p>}
        {row.description && <p className="whitespace-pre-wrap">{row.description}</p>}
        {row.notes && <p className="whitespace-pre-wrap">{row.notes}</p>}
        <button className={btn} disabled={busy} onClick={() => {
          const { id, completed: _completed, ...fields } = row; setDraft(fields); setEditing(id);
        }}>Modifica</button>{" "}
        <button className={btn} aria-pressed={row.completed} disabled={busy} onClick={() => void mutate(async () => {
          const result = await req<{completed:boolean}>("/life/workouts/"+row.id+"/complete",{method:"POST"});
          setRows(old => old?.map(item => item.id === row.id ? {...item, completed: result.completed} : item) ?? null);
        })}>{row.completed ? "Completato" : "Segna completato"}</button>
        {volley && metricsAvailable && <button className={btn} aria-expanded={metricsWorkout === row.id}
          onClick={() => setMetricsWorkout(current => current === row.id ? null : row.id)}>Metriche tecniche</button>}
        {volley && metricsAvailable && metricsWorkout === row.id && <><VolleyMetrics workoutId={row.id} actionRevision={actionRevision} onSaved={()=>refreshAnalysis(n=>n+1)}/>
          {actionsAvailable && <VolleyActions workoutId={row.id} onSaved={()=>{refreshActions(n=>n+1);refreshAnalysis(n=>n+1);}}/>}</>}
      </article>)}
    </section></ModuleCard></ModuleCards>}
  </div>;
}
