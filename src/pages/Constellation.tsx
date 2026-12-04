import { useEffect, useMemo, useRef, useState } from "react";

export type GraphNode = {key:string; title:string; kind:string; path:string};
export type Connection = {origin:GraphNode; destination:GraphNode};
type Props = {nodes:GraphNode[]; edges:Connection[]; selected:GraphNode|null; select:(node:GraphNode)=>void; zoom:number; setZoom:(zoom:number)=>void; network:boolean};

// Start at fixed anchors and pull linked records toward their neighbors.
function networkPositions(edges:Connection[]){
  const neighbors=new Map<string,Set<string>>();
  function connect(a:string,b:string){
    if(!neighbors.has(a))neighbors.set(a,new Set());
    neighbors.get(a)!.add(b);
  }
  for(const {origin,destination} of edges){
    connect(origin.key,destination.key);connect(destination.key,origin.key);
  }
  const anchors=new Map([...neighbors.keys()].sort().map((key,i)=>{
    const angle=i*Math.PI*(3-Math.sqrt(5));
    const radius=120*Math.sqrt((i+.5)/neighbors.size);
    return [key,{x:radius*Math.cos(angle),y:radius*Math.sin(angle)}] as const;
  }));
  let positions=anchors;
  for(let step=0;step<12;step++){
    const next=new Map(anchors);
    for(const [key,links] of neighbors){
      let x=0,y=0;
      for(const neighbor of links){const p=positions.get(neighbor)!;x+=p.x;y+=p.y;}
      const anchor=anchors.get(key)!;
      next.set(key,{x:.62*anchor.x+.38*x/links.size,y:.62*anchor.y+.38*y/links.size});
    }
    positions=next;
  }
  return positions;
}

export default function Constellation({nodes,edges,selected,select,zoom,setZoom,network}:Props){
  const [yaw,rotate]=useState(0), [pitch,tilt]=useState(0);
  const drag=useRef<{x:number;y:number;angle:number;pitch:number;moved:boolean}|null>(null);
  const skipClick=useRef(false);
  const surface=useRef<SVGSVGElement>(null);
  const layout=useMemo(()=>network?networkPositions(edges):null,[edges,network]);
  useEffect(()=>{
    const svg=surface.current;
    if(!svg)return;
    const wheel=(event:WheelEvent)=>{
      if(event.ctrlKey || event.metaKey || !event.deltaY)return;
      const next=Math.min(2,Math.max(.75,zoom-Math.sign(event.deltaY)*.25));
      if(next===zoom)return;
      event.preventDefault();setZoom(next);
    };
    svg.addEventListener("wheel",wheel,{passive:false});
    return ()=>svg.removeEventListener("wheel",wheel);
  },[zoom,setZoom]);
  const points = nodes.map((node,index)=>{
    if(layout){
      const p=layout.get(node.key)!;
      const x=p.x*Math.cos(yaw)-p.y*Math.sin(yaw), y=p.x*Math.sin(yaw)+p.y*Math.cos(yaw);
      return {node,x:180+x*zoom,y:140+y*zoom,depth:0};
    }
    const y=1-2*(index+.5)/nodes.length;
    const ring=Math.sqrt(1-y*y), angle=index*Math.PI*(3-Math.sqrt(5))+yaw;
    const x=ring*Math.cos(angle), z=ring*Math.sin(angle);
    const height=y*Math.cos(pitch)-z*Math.sin(pitch);
    const depth=y*Math.sin(pitch)+z*Math.cos(pitch);
    const scale=zoom*125/(1.5-depth*.32);
    return {node,x:180+x*scale,y:140+height*scale,depth};
  });
  const byKey=new Map(points.map(p=>[p.node.key,p]));
  return <div className="constellation rounded-xl border border-line bg-panel p-2">
    <svg ref={surface} aria-label={network?"Rete delle relazioni":"Costellazione delle relazioni"} role="group" viewBox="0 0 360 280" className="mx-auto block w-full max-w-2xl touch-none"
      onPointerDown={e=>{if(e.button!==0)return;skipClick.current=false;drag.current={x:e.clientX,y:e.clientY,angle:yaw,pitch,moved:false};}}
      onPointerMove={e=>{const d=drag.current;if(!d)return;
        const dx=e.clientX-d.x,dy=e.clientY-d.y;if(!d.moved && Math.hypot(dx,dy)<5)return;
        d.moved=true;e.currentTarget.setPointerCapture(e.pointerId);
        rotate(d.angle+(network?dx+dy:dx)*.012);if(!network)tilt(d.pitch+dy*.012);}}
      onPointerCancel={()=>{drag.current=null;}}
      onPointerLeave={()=>{if(!drag.current?.moved)drag.current=null;}}
      onPointerUp={()=>{skipClick.current=!!drag.current?.moved;drag.current=null;}}>
      {edges.map(({origin,destination})=>{
        const a=byKey.get(origin.key)!,b=byKey.get(destination.key)!;
        const active=selected?.key===origin.key || selected?.key===destination.key;
        return <line key={origin.key+"|"+destination.key} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
          stroke="rgb(var(--accent))" strokeWidth={active?1.6:.8} opacity={!selected || active ? .7 : .2}/>;
      })}
      {points.sort((a,b)=>a.depth-b.depth).map(p=><g key={p.node.key} role="button" tabIndex={0} aria-label={p.node.kind+" "+p.node.title}
        aria-pressed={selected?.key===p.node.key} transform={`translate(${p.x} ${p.y})`} className="cursor-pointer"
        onClick={()=>{if(!skipClick.current)select(p.node);}} onKeyDown={e=>{if(e.key==="Enter" || e.key===" "){e.preventDefault();select(p.node);}}}>
        <title>{p.node.title}</title><circle r="10" fill="rgb(var(--accent)/.09)"/>
        <circle r={selected?.key===p.node.key?5:3.8+p.depth} fill={selected?.key===p.node.key?"rgb(var(--nexus-text))":p.node.kind===nodes[0]?.kind?"rgb(var(--accent))":"rgb(var(--nexus-info))"} stroke="rgb(var(--nexus-panel))"/>
        {(nodes.length<9 || p.node.key===selected?.key) && <text textAnchor="middle" y="-8" fill="rgb(var(--nexus-text))" fontSize="6.5">
          {p.node.title.length>25?p.node.title.slice(0,24)+"…":p.node.title}</text>}
      </g>)}
    </svg>
    <div className="flex flex-wrap justify-center gap-3 text-sm">
      <button onClick={()=>rotate(yaw-.3)} aria-label="Ruota a sinistra">← Ruota</button>
      <button onClick={()=>{rotate(0);tilt(0);setZoom(1);}}>Vista iniziale</button>
      <button onClick={()=>rotate(yaw+.3)} aria-label="Ruota a destra">Ruota →</button>
    </div></div>;
}
