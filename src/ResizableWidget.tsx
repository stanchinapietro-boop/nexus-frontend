import { useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from "react";
import type {WidgetOptions} from "./widgetOptions";
import { GripVertical, Scaling } from "lucide-react";
import { freeSize, parseFreeSize, type FreeSize } from "./widgetSizing";

type Props = { id:string; label:string; size:string; children:ReactNode; options:WidgetOptions; dropTarget:boolean; drag?:{start:(e:DragEvent)=>void;over:(e:DragEvent)=>void;drop:(e:DragEvent)=>void;end:()=>void}; resize?:(value:FreeSize)=>void };
export function ResizableWidget({id,label,size,children,resize,options,drag,dropTarget}: Props) {
  const tile=useRef<HTMLDivElement>(null);
  const gesture=useRef<{x:number;y:number;width:number;height:number;step:number;gap:number}|null>(null);
  const [preview,setPreview]=useState<FreeSize|null>(null);
  const dimensions=parseFreeSize(preview ?? size);
  function measure() {
    const grid=tile.current!.parentElement!;
    const gap=parseFloat(getComputedStyle(grid).columnGap)||0;
    const {width,height}=tile.current!.getBoundingClientRect();
    return {width,height,gap,step:(grid.clientWidth+gap)/12};
  }
  function dragged(x:number,y:number) {
    const g=gesture.current!;
    return freeSize((g.width+g.gap+x-g.x)/g.step,g.height+y-g.y);
  }
  return <div ref={tile} data-widget={id} data-size={dimensions?"custom":size} className="relative min-w-0"
    onDragOver={drag?.over} onDrop={drag?.drop} data-drop={dropTarget||undefined}
    style={dimensions?{"--widget-span":dimensions.columns,"--widget-height":dimensions.height+"px"} as CSSProperties:undefined}>
    <div className="nexus-widget-content" style={options.color?{borderInlineStart:"3px solid "+options.color}:undefined}>
      {drag && <span draggable onDragStart={drag.start} onDragEnd={drag.end} title={"Sposta "+label} className="inline-flex cursor-grab items-center gap-1 text-xs text-mute"><GripVertical size={16}/>Sposta</span>}
      {options.title && <h2 className="px-2 py-1 font-semibold">{options.title}</h2>}{options.subtitle && <p className="px-2 pb-1 text-sm text-mute">{options.subtitle}</p>}{children}</div>
    {resize && <button type="button" aria-label={"Ridimensiona "+label}
      title="Trascina oppure usa le frecce per regolare larghezza e altezza"
      className="nexus-resize absolute bottom-0 right-0 cursor-nwse-resize touch-none rounded-lg border border-line bg-panel p-2 text-accent"
      onPointerDown={e=>{if(e.button!==0)return;gesture.current={...measure(),x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{if(gesture.current)setPreview(dragged(e.clientX,e.clientY));}}
      onPointerUp={e=>{if(!gesture.current)return;const next=dragged(e.clientX,e.clientY);
        if(e.clientX!==gesture.current.x || e.clientY!==gesture.current.y)resize(next);
        gesture.current=null;setPreview(null);}}
      onLostPointerCapture={()=>{gesture.current=null;setPreview(null);}}
      onKeyDown={e=>{
        if(!["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.key))return;
        e.preventDefault();const g=measure(), columns=dimensions?.columns??Math.round((g.width+g.gap)/g.step);
        resize(freeSize(columns+Number(e.key==="ArrowRight")-Number(e.key==="ArrowLeft"),g.height+16*(Number(e.key==="ArrowDown")-Number(e.key==="ArrowUp"))));
      }}><Scaling size={16}/></button>}
    {resize && dimensions && <output className="pointer-events-none absolute bottom-0 left-0 rounded bg-panel px-2 text-xs">{dimensions.columns}/12 · {dimensions.height} px</output>}
  </div>;
}
