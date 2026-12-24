import {useId} from "react";
import {useSearchParams} from "react-router-dom";
import {RotateCw, Volleyball} from "lucide-react";
import "./volley.css";

const zones=[[60,170],[160,170],[160,110],[160,50],[60,50],[60,110]];
const players=[["7","Pal"],["12","Opp"],["3","Cen"],["9","Sch"],["5","Sch"],["11","Cen"]];
const phases={
  ricezione:{label:"Ricezione",areas:[[20,20,130,180]],arrows:["M385 185C300 90 160 70 76 108","M72 120C100 160 135 172 150 172"]},
  attacco:{label:"Attacco",areas:[[140,20,60,180]],arrows:["M160 158C186 130 186 80 168 62","M174 52C230 62 280 92 330 140"]},
  difesa:{label:"Difesa",areas:[[20,20,130,180],[184,60,32,100]],arrows:["M240 55C190 80 130 110 86 142","M62 66C62 104 110 150 150 168"]},
  muro:{label:"Muro",areas:[[170,20,30,180]],arrows:["M268 80 Q218 50 204 72","M160 110 Q174 96 190 80"]},
} as const;
export default function VolleyCourt(){
  const [params,setParams]=useSearchParams();
  const key=params.get("schema");
  const mode=key==="attacco" || key==="difesa" || key==="muro"?key:"ricezione";
  const phase=phases[mode];
  const number=Number(params.get("rotazione"));
  const rotation=Number.isInteger(number)&&number>=1&&number<=6?number:1;
  const marker=useId().replace(/:/g,"");
  function change(key:string,value:string){
    const next=new URLSearchParams(params);next.set(key,value);setParams(next,{preventScrollReset:true});
  }
  return <section aria-label="Schema tattico" className="volley-court-panel">
    <header><h2><Volleyball className="text-accent" size={14} aria-hidden/> Schema tattico</h2><div className="section-pills" role="group" aria-label="Fase di gioco">
      {Object.entries(phases).map(([id,p])=><button key={id} type="button" aria-pressed={mode===id} onClick={()=>change("schema",id)}>{p.label}</button>)}
      </div><button className="court-rotate" onClick={()=>change("rotazione",String(rotation%6+1))}><RotateCw size={15}/> Ruota</button></header>
    <svg viewBox="0 0 400 220" role="img" aria-label={phase.label+" · disposizione alla rotazione "+rotation}>
      <defs><marker id={marker} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z"/></marker></defs>
      <rect x="2" y="2" width="396" height="216" rx="14" className="court-frame"/>
      <rect x="20" y="20" width="360" height="180" className="court-bounds"/>
      {phase.areas.map(([x,y,w,h])=><rect key={x} x={x} y={y} width={w} height={h} rx="6" className="court-zone"/>)}
      <path d="M140 20V200 M260 20V200" className="court-lines"/><path d="M200 12V208" className="court-net"/>
      <text x={mode==="muro"?135:phase.areas[0][0]+8} y="34" className="court-caption">Zona {mode}</text>
      {phase.arrows.map(d=><path key={d} d={d} className="court-pass" pathLength="100" markerEnd={"url(#"+marker+")"}/>)}
      {zones.map(([x,y],i)=><circle className="court-opponent" key={i} cx={400-x} cy={y} r="11"/>)}
      {players.map(([shirt,role],i)=>{
        const [x,y]=zones[(i+7-rotation)%6];
        return <g className="court-player" key={shirt} style={{transform:`translate(${x}px,${y}px)`}}>
          <circle r="12"/><text y="4">{shirt}</text><text className="court-role" y="23">{role}</text>
        </g>;
      })}
    </svg>
    <p aria-live="polite">Rotazione {rotation} di 6 · Squadra a sinistra, avversari a destra · Schema illustrativo</p>
  </section>;
}
