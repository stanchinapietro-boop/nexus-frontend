import {useEffect,useRef,useState} from "react";

/** Vale per tutta l'app: rispetta sia iOS sia Impostazioni › Aspetto › Movimento. */
export const calm=()=>["off","reduced"].includes(document.documentElement.dataset.motion??"")||matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Il numero scorre dal valore precedente a quello nuovo. */
export function Count({value,digits=0}:{value:number;digits?:number}){
  const [shown,setShown]=useState(()=>calm()?value:0),from=useRef(shown);
  useEffect(()=>{
    if(calm()||document.hidden){from.current=value;setShown(value);return;}
    const start=performance.now(),first=from.current;let frame=0;
    const step=(now:number)=>{const t=Math.min(1,Math.max(0,(now-start)/700)),next=t===1?value:first+(value-first)*(1-(1-t)**3);from.current=next;setShown(next);if(t<1)frame=requestAnimationFrame(step);};
    frame=requestAnimationFrame(step);
    return()=>cancelAnimationFrame(frame);
  },[value]);
  return <>{shown.toLocaleString("it-IT",{minimumFractionDigits:digits,maximumFractionDigits:digits,useGrouping:"always"} as Intl.NumberFormatOptions)}</>;
}
