import {useId} from "react";
import {useSearchParams} from "react-router-dom";
import {RotateCw} from "lucide-react";

const zones=[[60,170],[160,170],[160,110],[160,50],[60,50],[60,110]];
const phases={
  ricezione:{label:"Ricezione",area:[20,20,120,180],arrows:["M60 170 Q100 160 157 110","M60 50 Q100 58 157 110"]},
  attacco:{label:"Attacco",area:[140,20,60,180],arrows:["M160 110 Q172 70 160 50","M160 50 Q228 65 330 173"]},
  difesa:{label:"Difesa",area:[20,20,180,180],arrows:["M320 45 Q228 67 60 170","M320 45 Q240 93 60 110"]},
} as const;
export default function VolleyCourt(){
  const [params,setParams]=useSearchParams();
  const key=params.get("schema");
  const mode=key==="attacco" || key==="difesa"?key:"ricezione";
  const phase=phases[mode];
  const number=Number(params.get("rotazione"));
  const rotation=Number.isInteger(number)&&number>=1&&number<=6?number:1;
  const marker=useId().replace(/:/g,"");
  function change(key:string,value:string){
    const next=new URLSearchParams(params);next.set(key,value);setParams(next,{preventScrollReset:true});
  }
  return <section aria-label="Schema tattico" className="volley-court-panel">
    <header><h2>Schema tattico</h2><div className="section-pills" role="group" aria-label="Fase di gioco">
      {Object.entries(phases).map(([id,p])=><button key={id} type="button" aria-pressed={mode===id} onClick={()=>change("schema",id)}>{p.label}</button>)}
      </div><button className="court-rotate" onClick={()=>change("rotazione",String(rotation%6+1))}><RotateCw size={15}/> Ruota</button></header>
    <svg viewBox="0 0 400 220" role="img" aria-label={phase.label+" · disposizione alla rotazione "+rotation}>
      <defs><marker id={marker} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z"/></marker></defs>
      <rect x="20" y="20" width="360" height="180" className="court-bounds"/>
      <rect x={phase.area[0]} y={phase.area[1]} width={phase.area[2]} height={phase.area[3]} className="court-zone"/>
      <path d="M140 20V200 M260 20V200" className="court-lines"/><path d="M200 12V208" className="court-net"/>
      {phase.arrows.map(d=><path key={d} d={d} className="court-pass" markerEnd={"url(#"+marker+")"}/>)}
      {zones.map(([x,y],i)=><g key={i} transform={`translate(${x} ${y})`}><circle r="12"/><text y="4">{(i+rotation-1)%6+1}</text></g>)}
    </svg>
    <p aria-live="polite">Rotazione {rotation} di 6 · I numeri indicano le posizioni di partenza.</p>
  </section>;
}
