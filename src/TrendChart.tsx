import {useMemo,useState} from "react";
import {shortDate} from "./life";

export type Point={day:string;value:number|null};
type Bucket={label:string;value:number|null};
/** Oltre un mese le barre diventano settimane: somma per i conteggi, media dei soli giorni registrati per le misure. */
function buckets(points:Point[],total:boolean):Bucket[]{
  if(points.length<=31)return points.map(({day,value})=>({label:shortDate(day),value}));
  const size=points.length>120?14:7,rows:Bucket[]=[];
  for(let end=points.length;end>0;end-=size){
    const part=points.slice(Math.max(0,end-size),end),known=part.flatMap(({value})=>value===null?[]:[value]),sum=known.reduce((a,b)=>a+b,0);
    rows.unshift({label:shortDate(part[0].day)+" – "+shortDate(part[part.length-1].day),value:known.length?(total?sum:sum/known.length):null});
  }
  return rows;
}
export default function TrendChart({title,points,format,goal,total=false,line=false,note}:{title:string;points:Point[];format:(value:number)=>string;goal?:number;total?:boolean;line?:boolean;note?:string}){
  const rows=useMemo(()=>buckets(points,total),[points,total]);
  const [active,setActive]=useState<number|null>(null);
  const known=rows.flatMap(row=>row.value===null?[]:[row.value]);
  const recorded=points.filter(point=>point.value).length;
  const shown=active===null?null:rows[active];
  const grouped=points.length>31,goalShown=goal!==undefined&&!(total&&grouped)?goal:undefined;
  const high=Math.max(goalShown??0,...known,.001),low=line&&known.length?Math.min(...known):0,span=line?Math.max(high-low,high*.02):high;
  const height=(value:number)=>line?12+76*(value-low)/span:100*value/high;
  const x=(index:number)=>(index+.5)/rows.length*100;
  return <figure className="td-chart"><figcaption><b>{title}</b><span aria-live="polite">{shown?`${shown.label}: ${shown.value===null?"non registrato":format(shown.value)}`:note}</span></figcaption>
    {recorded?<>
      <div className="td-plot" onPointerLeave={()=>setActive(null)} onPointerDown={event=>pick(event)} onPointerMove={event=>pick(event)}>
        {goalShown!==undefined&&<i className="goal" style={{bottom:height(goalShown)+"%"}}><small>obiettivo {format(goalShown)}</small></i>}
        {line?<><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points={rows.flatMap((row,i)=>row.value===null?[]:[`${x(i)},${100-height(row.value)}`]).join(" ")}/></svg>
          {rows.map((row,i)=>row.value!==null&&(rows.length<=31||i===active)&&<i key={i} className="point" data-now={i===active||undefined} style={{left:x(i)+"%",bottom:height(row.value)+"%"}}/>)}</>
        :<ol aria-hidden="true">{rows.map((row,i)=><li key={i} data-now={i===active||undefined}><i style={{height:row.value?Math.max(2,height(row.value))+"%":0}}/></li>)}</ol>}
      </div>
      <p className="td-axis" aria-hidden="true"><span>{shortDate(points[0].day)}</span><span>{shortDate(points[points.length-1].day)}</span></p>
      <details><summary>Valori{grouped?(total?" · totale per periodo":" · media per periodo"):""}</summary><table><tbody>{rows.filter(row=>row.value!==null).map(row=><tr key={row.label}><th scope="row">{row.label}</th><td>{format(row.value!)}</td></tr>)}</tbody></table></details>
    </>:<p className="td-note">Ancora nessun dato in questo periodo.</p>}</figure>;
  function pick(event:React.PointerEvent<HTMLDivElement>){
    const box=event.currentTarget.getBoundingClientRect();
    setActive(Math.min(rows.length-1,Math.max(0,Math.floor((event.clientX-box.left)/box.width*rows.length))));
  }
}
