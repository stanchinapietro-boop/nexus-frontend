import {useEffect,useRef,useState} from "react";
import {Compass,Grid3X3,Sparkle} from "lucide-react";
import {dailyApi,type Year} from "../daily";
import {localDay} from "../schoolAgenda";
import {Card} from "./Today";

const names:Record<string,string>={corpo:"Corpo",mente:"Mente",lavoro:"Lavoro",soldi:"Soldi",amore:"Amore",famiglia:"Famiglia",svago:"Svago",crescita:"Crescita"};
const areas=Object.keys(names);
const point=(index:number,radius:number)=>{const angle=index/areas.length*2*Math.PI-Math.PI/2;return [130+Math.cos(angle)*radius,115+Math.sin(angle)*radius];};
export default function YearView({year,today,run}:{year:number;today:string;run:<T>(work:()=>Promise<T>)=>Promise<T>}){
  const [data,setData]=useState<Year|null>(null),[error,setError]=useState("");
  const timer=useRef<number>(),pending=useRef<(()=>void)|null>(null);
  useEffect(()=>{let live=true;dailyApi.year(year).then(value=>{if(live)setData(value);}).catch((reason:Error)=>{if(live)setError(reason.message);});
    return()=>{live=false;window.clearTimeout(timer.current);pending.current?.();};},[year]);
  const loaded=data!==null,grid=useRef<HTMLDivElement>(null);
  useEffect(()=>{const box=grid.current,now=box?.querySelector<HTMLElement>("[data-now]");if(box&&now)box.scrollLeft=now.offsetLeft-box.offsetLeft-box.clientWidth/2;},[loaded]);
  function change(next:Year){
    setData(next);setError("");window.clearTimeout(timer.current);
    pending.current=()=>{pending.current=null;run(()=>dailyApi.saveYear(year,next.word.trim(),next.scores)).catch((reason:Error)=>setError(reason.message));};
    timer.current=window.setTimeout(()=>pending.current?.(),500);
  }
  if(!data)return <p role={error?"alert":"status"}>{error||"Carico il tuo anno…"}</p>;
  const logs=new Map(data.days.map(row=>[row.day,row])),offset=(new Date(year,0,1).getDay()+6)%7;
  const days=Array.from({length:new Date(year,1,29).getMonth()===1?366:365},(_,index)=>localDay(new Date(year,0,index+1)));
  const lowest=areas.reduce((a,b)=>data.scores[b]<data.scores[a]?b:a);
  return <div className="td-grid">{error&&<p role="alert" className="td-alert">{error}</p>}
    <section className="td-card td-hero td-word" aria-label="Parola dell’anno"><div><h1><em>{year}</em></h1><label><Sparkle size={14} aria-hidden="true"/> La parola che guida l’anno<input value={data.word} maxLength={40} placeholder="Costanza" onChange={event=>change({...data,word:event.target.value})}/></label></div></section>
    <Card icon={Compass} title="Ruota della vita" note="trascina le barre" className="td-wheel">
      <div className="td-sliders">{areas.map(area=><label key={area}><span>{names[area]}</span><input type="range" min={0} max={10} value={data.scores[area]} style={{"--fill":data.scores[area]*10+"%"} as React.CSSProperties} onChange={event=>change({...data,scores:{...data.scores,[area]:Number(event.target.value)}})}/><b>{data.scores[area]}</b></label>)}</div>
      <div><svg viewBox="-25 0 310 230" role="img" aria-label={"Ruota della vita: "+areas.map(area=>names[area]+" "+data.scores[area]).join(", ")}>
        {[2,4,6,8,10].map(level=><polygon key={level} points={areas.map((_,index)=>point(index,level*8.5).join()).join(" ")}/>)}
        <polygon className="value" points={areas.map((area,index)=>point(index,data.scores[area]*8.5).join()).join(" ")}/>
        {areas.map((area,index)=>{const [x,y]=point(index,99);return <text key={area} x={x} y={y+3} textAnchor={Math.abs(x-130)<5?"middle":x>130?"start":"end"}>{names[area]}</text>;})}</svg>
        <p className="td-note">Più bassa adesso: <b>{names[lowest]}</b>. Parti da lì.</p></div></Card>
    <Card icon={Grid3X3} title="L’anno in giorni" note={data.days.length===1?"1 giorno registrato":data.days.length+" giorni registrati"} className="td-year">
      <div ref={grid} className="td-pixels" role="img" aria-label={`${data.days.length} giorni registrati nel ${year}`}>{Array.from({length:offset},(_,index)=><i key={"gap"+index} className="gap"/>)}
        {days.map(day=>{const row=logs.get(day);return <i key={day} title={new Date(day+"T12:00").toLocaleDateString("it-IT",{day:"numeric",month:"long"})+(row?.line?" · "+row.line:"")} data-level={row?row.mood??1:undefined} data-now={day===today||undefined}/>;})}</div>
      <p className="td-note">Ogni quadratino è un giorno: più è acceso, migliore era l’umore.</p></Card>
  </div>;
}
