import {useEffect,useRef,useState,type MouseEvent} from "react";
import {req} from "../api";
import {btn,field} from "../planner";
import {skills} from "./VolleyMetrics";
import {heatmap,outcomes,positionLabel,rallies,roles,scores,skillStats,type VolleyAction} from "./volleyStats";

type Draft=Omit<VolleyAction,"id">;
type Outcome=VolleyAction["outcome"];
type Rally=NonNullable<VolleyAction["rally"]>;
const initial:Draft={skill:"serve",outcome:"success",player_role:"outside",x:50,y:50,set_number:1,rotation:null,speed_kmh:null,rally:null};

// These rules mirror the database constraints, so the form never offers a rejected combination.
function allowedOutcome(skill:Draft["skill"],outcome:Outcome) {
  return (outcome!=="perfect"||skill==="receive") && (outcome!=="blocked"||skill==="attack");
}
function allowedRally(skill:Draft["skill"],outcome:Outcome,rally:Rally) {
  const [phase,result]=rally.split("_");
  if((skill==="serve"||skill==="receive") && skill!==phase)return false;
  return !(outcome==="point"&&result==="loss") && !((outcome==="error"||outcome==="blocked")&&result==="win");
}
function normalize(draft:Draft):Draft {
  const outcome=allowedOutcome(draft.skill,draft.outcome)?draft.outcome:"success";
  return {...draft,outcome,speed_kmh:draft.skill==="serve"?draft.speed_kmh:null,
    rally:draft.rally&&allowedRally(draft.skill,outcome,draft.rally)?draft.rally:null};
}
const optional=(value:string)=>value===""?null:Number(value);
const clamp=(value:number,max:number)=>Math.max(0,Math.min(max,Math.floor(value)));
const rate=(part:number,total:number)=>total?Math.round(100*part/total)+"%":"—";

export default function VolleyActions({workoutId,onSaved}:{workoutId:number;onSaved:()=>void}) {
  const path="/life/volley/"+workoutId+"/actions";
  const [rows,setRows]=useState<VolleyAction[]|null>(null);
  const [draft,setDraft]=useState(initial);
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[attempt,retry]=useState(0);
  const pending=useRef<{payload:string;id:string}|null>(null);
  useEffect(()=>{
    const controller=new AbortController();setError("");
    req<VolleyAction[]>(path,{signal:controller.signal}).then(data=>{if(!controller.signal.aborted)setRows(data);})
      .catch((reason:Error)=>{if(!controller.signal.aborted)setError(reason.message);});
    return ()=>controller.abort();
  },[path,attempt]);
  const change=(patch:Partial<Draft>)=>setDraft(old=>normalize({...old,...patch}));
  function place(event:MouseEvent<SVGSVGElement>) {
    const box=event.currentTarget.getBoundingClientRect();
    change({x:clamp(200*(event.clientX-box.left)/box.width,199),y:clamp(100*(event.clientY-box.top)/box.height,99)});
  }
  async function save() {
    const payload=JSON.stringify(draft);
    // A retry after a lost response keeps its identifier, so the action is counted once.
    if(pending.current?.payload!==payload)pending.current={payload,id:crypto.randomUUID()};
    setBusy(true);setError("");
    try {
      const stored=await req<VolleyAction>(path,{method:"POST",body:JSON.stringify({...draft,id:pending.current.id})});
      pending.current=null;
      setRows(old=>[...(old??[]).filter(row=>row.id!==stored.id),stored]);onSaved();
    } catch(reason) {setError((reason as Error).message);} finally {setBusy(false);}
  }
  const cells=heatmap(rows??[]), peak=Math.max(1,...cells), score=scores(rows??[]);
  return <section aria-label="Azioni di campo" className="space-y-3 border-t border-line pt-3">
    <h4 className="font-semibold">Azioni di campo</h4>
    {error && <p role="alert">{error} {rows===null && <button className={btn} onClick={()=>retry(n=>n+1)}>Riprova</button>}</p>}
    {rows===null && !error && <p role="status">Caricamento azioni…</p>}
    <svg viewBox="0 0 200 100" role="img" aria-label={"Campo · "+positionLabel(draft)} onClick={place}
      className="w-full cursor-crosshair rounded-lg border border-line bg-ink text-accent">
      {cells.map((count,i)=>count>0 && <rect key={i} x={10*(i%20)} y={10*Math.floor(i/20)} width="10" height="10" fill="currentColor" opacity={.15+.55*count/peak}/>)}
      <path d="M67 0V100M133 0V100" stroke="currentColor" strokeWidth=".5" opacity=".5"/>
      <path d="M100 0V100" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2"/>
      <circle cx={draft.x} cy={draft.y} r="3" fill="none" stroke="currentColor" strokeWidth="1.5"/>
    </svg>
    <p className="text-sm text-mute" aria-live="polite">{positionLabel(draft)} · Tocca il campo per scegliere il punto. Noi a sinistra, avversari a destra.</p>
    <form onSubmit={event=>{event.preventDefault();void save();}}><fieldset disabled={busy||rows===null} className="grid min-w-0 gap-2 sm:grid-cols-3">
      <label>Posizione in lunghezza<input className="block w-full" type="range" min={0} max={199} value={draft.x} onChange={e=>change({x:Number(e.target.value)})}/></label>
      <label>Posizione in larghezza<input className="block w-full" type="range" min={0} max={99} value={draft.y} onChange={e=>change({y:Number(e.target.value)})}/></label>
      <label>Gesto<select className={field} value={draft.skill} onChange={e=>change({skill:e.target.value as Draft["skill"]})}>
        {Object.entries(skills).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
      <label>Esito<select className={field} value={draft.outcome} onChange={e=>change({outcome:e.target.value as Outcome})}>
        {(Object.keys(outcomes) as Outcome[]).filter(id=>allowedOutcome(draft.skill,id)).map(id=><option key={id} value={id}>{outcomes[id]}</option>)}</select></label>
      <label>Ruolo<select className={field} value={draft.player_role} onChange={e=>change({player_role:e.target.value as Draft["player_role"]})}>
        {Object.entries(roles).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
      <label>Scambio<select className={field} value={draft.rally??""} onChange={e=>change({rally:(e.target.value||null) as Draft["rally"]})}>
        <option value="">Non concluso</option>{(Object.keys(rallies) as Rally[]).filter(id=>allowedRally(draft.skill,draft.outcome,id)).map(id=><option key={id} value={id}>{rallies[id]}</option>)}</select></label>
      <label>Set<input className={field} type="number" min={1} max={99} value={draft.set_number??""} onChange={e=>change({set_number:optional(e.target.value)})}/></label>
      <label>Rotazione<input className={field} type="number" min={1} max={6} value={draft.rotation??""} onChange={e=>change({rotation:optional(e.target.value)})}/></label>
      {draft.skill==="serve" && <label>Velocità in km/h<input className={field} type="number" min={1} max={300} value={draft.speed_kmh??""} onChange={e=>change({speed_kmh:optional(e.target.value)})}/></label>}
      <button className={btn}>{busy?"Salvataggio…":"Registra azione"}</button>
    </fieldset></form>
    {rows?.length===0 && <p className="text-sm text-mute">Nessuna azione registrata.</p>}
    {!!rows?.length && <>
      <p className="text-sm">Side-out {rate(score.sideOut,score.receptions)} · Break point {rate(score.breakPoint,score.serves)} · Scambi {score.won} vinti, {score.lost} persi</p>
      <ul className="text-sm">{(Object.keys(skills) as (keyof typeof skills)[]).map(id=>({id,...skillStats(rows,id)})).filter(row=>row.attempts).map(row=>
        <li key={row.id}>{skills[row.id]} · {row.successful}/{row.attempts} riuscite · {row.points} punti · {row.errors+row.blocked} errori</li>)}</ul>
      <details><summary className="cursor-pointer text-sm text-accent">Ultime azioni ({rows.length})</summary><ol className="text-sm text-mute">{rows.slice(-10).reverse().map(row=>
        <li key={row.id}>{skills[row.skill]} · {outcomes[row.outcome]} · {roles[row.player_role]} · {positionLabel(row)}{row.speed_kmh?" · "+row.speed_kmh+" km/h":""}</li>)}</ol></details>
    </>}
  </section>;
}
