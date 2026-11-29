import {useRef,useState} from "react";

type Kind="trigger"|"condition"|"action";
type Node={kind:Kind;x:number;y:number};
type Wire={source:Kind;target:Kind};
export type Flow={nodes:Node[];wires:Wire[]};
const labels:Record<Kind,string>={trigger:"Evento in arrivo",condition:"Filtro categoria",action:"Notifica interna"};
const types:Record<Kind,string>={trigger:"Trigger",condition:"Condizione",action:"Azione"};
const condition:Node={kind:"condition",x:298,y:98};
export const defaultFlow:Flow={nodes:[{kind:"trigger",x:15,y:40},condition,{kind:"action",x:585,y:156}],
  wires:[{source:"trigger",target:"condition"},{source:"condition",target:"action"}]};

export function validFlow(flow:Flow) {
  const sequence:Kind[]=flow.nodes.some(n=>n.kind==="condition")?["trigger","condition","action"]:["trigger","action"];
  return flow.wires.length===sequence.length-1 && sequence.slice(1).every((k,i)=>
    flow.wires.some(w=>w.source===sequence[i]&&w.target===k));
}

export default function CalendarFlow({value,change,disabled}:{value:Flow;change:(flow:Flow)=>void;disabled:boolean}){
  const dragging=useRef<{kind:Kind;x:number;y:number;startX:number;startY:number}|null>(null);
  const [source,setSource]=useState<Kind>("trigger"),[target,setTarget]=useState<Kind>("action");
  const filtered=value.nodes.some(n=>n.kind==="condition");
  function move(kind:Kind,x:number,y:number){
    change({...value,nodes:value.nodes.map(n=>n.kind===kind?{kind,x:Math.max(0,Math.min(600,Math.round(x))),y:Math.max(0,Math.min(260,Math.round(y)))}:n)});
  }
  function toggleCondition(){
    setSource("trigger");setTarget("action");
    change(filtered?{nodes:value.nodes.filter(n=>n.kind!=="condition"),wires:[{source:"trigger",target:"action"}]}:
      {nodes:[...value.nodes,condition],wires:defaultFlow.wires});
  }
  return <fieldset className="flow-editor" disabled={disabled}><legend>Designer del promemoria</legend>
    <div className="flow-scroll"><div className="flow-surface">
      <svg viewBox="0 0 780 330" aria-hidden="true">{value.wires.map(w=>{
        const a=value.nodes.find(n=>n.kind===w.source)!,b=value.nodes.find(n=>n.kind===w.target)!;
        const x=a.x+154,y=a.y+28,end=b.x,mid=(x+end)/2;
        return <path key={w.source+w.target} d={`M${x} ${y} C${mid} ${y} ${mid} ${b.y+28} ${end} ${b.y+28}`}/>;
      })}</svg>
      {value.nodes.map(n=><button key={n.kind} type="button" className="flow-node" aria-label={"Sposta "+labels[n.kind]}
        title="Trascina o usa i tasti freccia" style={{left:n.x,top:n.y}}
        onPointerDown={e=>{if(e.button!==0)return;dragging.current={kind:n.kind,x:e.clientX,y:e.clientY,startX:n.x,startY:n.y};e.currentTarget.setPointerCapture(e.pointerId);}}
        onPointerMove={e=>{const d=dragging.current;if(d?.kind===n.kind)move(n.kind,d.startX+e.clientX-d.x,d.startY+e.clientY-d.y);}}
        onLostPointerCapture={()=>{dragging.current=null;}}
        onKeyDown={e=>{if(e.key.startsWith("Arrow")){e.preventDefault();move(n.kind,n.x+12*(Number(e.key==="ArrowRight")-Number(e.key==="ArrowLeft")),n.y+12*(Number(e.key==="ArrowDown")-Number(e.key==="ArrowUp")));}}}>
        <small>{types[n.kind]}</small>{labels[n.kind]}</button>)}
    </div></div>
    <div className="flow-controls"><button type="button" onClick={toggleCondition}>{filtered?"Rimuovi condizione":"Aggiungi condizione"}</button>
      <label>Da <select aria-label="Nodo di partenza" value={source} onChange={e=>setSource(e.target.value as Kind)}>{value.nodes.filter(n=>n.kind!=="action").map(n=><option key={n.kind} value={n.kind}>{types[n.kind]}</option>)}</select></label>
      <label>A <select aria-label="Nodo di arrivo" value={target} onChange={e=>setTarget(e.target.value as Kind)}>{value.nodes.filter(n=>n.kind!=="trigger").map(n=><option key={n.kind} value={n.kind}>{types[n.kind]}</option>)}</select></label>
      <button type="button" disabled={source===target || value.wires.some(w=>w.source===source&&w.target===target)} onClick={()=>change({...value,wires:[...value.wires.filter(w=>w.source!==source && w.target!==target),{source,target}]})}>Collega</button>
    </div>
    <ul className="flow-wires">{value.wires.map(w=><li key={w.source+w.target}>{types[w.source]} → {types[w.target]} <button type="button" onClick={()=>change({...value,wires:value.wires.filter(edge=>edge!==w)})}>Scollega</button></li>)}</ul>
    {!validFlow(value) && <p role="alert">Collega ogni nodo in sequenza dal trigger alla notifica per salvare.</p>}
  </fieldset>;
}
