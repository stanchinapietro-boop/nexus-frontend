import { useEffect, useState } from "react";
import { req } from "../api";
import { usePrefs } from "../prefs";
import type { WidgetOptions } from "../widgetOptions";

const labels = {notes:"Note create",events:"Eventi in calendario",projects:"Ultima modifica dei progetti"};
type DailyCount = {day:string;count:number};

export default function DashboardChart({options,today}:{options:WidgetOptions;today:string}) {
  const prefs=usePrefs();
  const source=options.dataSource??"notes";
  const zone=prefs.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const days=options.chartDays??7, style=options.chartStyle??"bars", refresh=options.refreshSeconds??0;
  const [rows,setRows]=useState<DailyCount[]|null>(null);
  const [error,setError]=useState(false),[attempt,retry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    let pending=false;
    setRows(null);setError(false);
    async function load() {
      if(pending || controller.signal.aborted)return;
      pending=true;
      try {
        const params=new URLSearchParams({source,days:String(days),end:today,zone});
        const data=await req<DailyCount[]>("/analytics/daily?"+params,{signal:controller.signal,cache:"no-store"});
        if(!controller.signal.aborted){setRows(data);setError(false);}
      } catch {if(!controller.signal.aborted)setError(true);}
      finally {pending=false;}
    }
    void load();
    const timer=refresh?window.setInterval(()=>{if(!document.hidden)void load();},refresh*1000):undefined;
    return ()=>{controller.abort();window.clearInterval(timer);};
  },[source,days,refresh,attempt,today,zone]);
  const max=Math.max(1,...(rows??[]).map(row=>row.count));
  const label=labels[source]+" negli ultimi "+days+" giorni";
  return <section className="rounded-xl border border-line bg-panel p-4 sm:p-5"><h2 className="font-semibold">{label}</h2>
    {error && <p role="alert">Aggiornamento indisponibile. <button className="text-accent" onClick={()=>retry(n=>n+1)}>Riprova</button></p>}
    {!rows?.length ? !error && <p role="status">Caricamento…</p> : <>
      {style!=="table" && <svg viewBox="0 0 300 80" preserveAspectRatio="none" className="mt-3 h-24 w-full text-accent" role="img" aria-label={label}>
        {style==="line" ? <polyline points={rows.map((r,i)=>((i+.5)*300/days)+","+(75-70*r.count/max)).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
          : rows.map((r,i)=><rect key={r.day} x={(i+.15)*300/days} y={75-70*r.count/max} width={.7*300/days} height={70*r.count/max} rx="1.5" fill="currentColor"><title>{r.day+" · "+r.count}</title></rect>)}
      </svg>}
      {style!=="table" && <div className="flex justify-between text-xs text-mute"><time>{rows[0].day}</time><time>{today}</time></div>}
      <table aria-label={label} className={style==="table"?"analytics-money":"sr-only"}><thead><tr><th scope="col">Giorno</th><th scope="col">Conteggio</th></tr></thead>
        <tbody>{rows.map(r=><tr key={r.day}><th scope="row">{r.day}</th><td>{r.count}</td></tr>)}</tbody></table>
    </>}
  </section>;
}
