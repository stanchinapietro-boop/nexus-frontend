import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { eur, req } from "../api";
import { usePrefs } from "../prefs";
import type { WidgetOptions } from "../widgetOptions";

const labels = {notes:"Note create",events:"Eventi in calendario",projects:"Ultima modifica dei progetti"};
export const financeLabels = {balance_cents:"Saldo di fine giornata",income_cents:"Entrate giornaliere",expense_cents:"Uscite giornaliere"};
type DailyCount = {day:string;count:number};
type DailyMoney = {day:string} & Record<keyof typeof financeLabels,number>;

export default function DashboardChart({options,today,finance=false}:{options:WidgetOptions;today:string;finance?:boolean}) {
  const prefs=usePrefs();
  const source=options.dataSource??"notes";
  const zone=prefs.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const metric=options.financeMetric??"balance_cents";
  const days=finance ? options.financeDays??30 : options.chartDays??7;
  const style=options.chartStyle??(finance?"line":"bars"), refresh=options.refreshSeconds??0;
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
        const request={signal:controller.signal,cache:"no-store"} as const;
        const data=finance
          ? (await req<DailyMoney[]>("/analytics/finance-daily?days="+days+"&end="+today,request))
            .map(r=>({day:r.day,count:r[metric]}))
          : await req<DailyCount[]>("/analytics/daily?"+params,request);
        if(!controller.signal.aborted){setRows(data);setError(false);}
      } catch {if(!controller.signal.aborted)setError(true);}
      finally {pending=false;}
    }
    void load();
    const timer=refresh?window.setInterval(()=>{if(!document.hidden)void load();},refresh*1000):undefined;
    return ()=>{controller.abort();window.clearInterval(timer);};
  },[source,days,refresh,attempt,today,zone,finance,metric]);
  const values=(rows??[]).map(r=>r.count);
  const min=Math.min(...values,0), max=Math.max(...values,0);
  const y=(value:number)=>75-70*(value-min)/Math.max(1,max-min);
  const format=(value:number)=>finance?eur(value):String(value);
  const label=(finance?financeLabels[metric]:labels[source])+" negli ultimi "+days+" giorni";
  return <section className="rounded-xl border border-line bg-panel p-4 sm:p-5"><h2 className="font-semibold">{label}</h2>
    {finance&&<Link className="text-sm text-accent" to="/finance/movimenti">Apri movimenti</Link>}
    {error && <p role="alert">Aggiornamento indisponibile. <button className="text-accent" onClick={()=>retry(n=>n+1)}>Riprova</button></p>}
    {!rows ? !error && <p role="status">Caricamento…</p> : !rows.length ? <p>Nessun conto registrato.</p> : <>
      {finance&&<div className="mt-1 font-mono text-lg">
        {metric==="balance_cents"?format(values[values.length-1]):"Totale "+format(values.reduce((sum,n)=>sum+n,0))}
      </div>}
      {style!=="table" && <svg viewBox="0 0 300 80" preserveAspectRatio="none" className="mt-3 h-24 w-full text-accent" role="img" aria-label={label}>
        <line x2="300" y1={y(0)} y2={y(0)} stroke="currentColor" opacity=".3"/>
        {style==="line" ? <polyline points={rows.map((r,i)=>((i+.5)*300/days)+","+y(r.count)).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
          : rows.map((r,i)=><rect key={r.day} x={(i+.15)*300/days} y={Math.min(y(0),y(r.count))} width={.7*300/days} height={Math.abs(y(r.count)-y(0))} rx="1.5" fill="currentColor"><title>{r.day+" · "+format(r.count)}</title></rect>)}
      </svg>}
      {style!=="table" && <div className="flex justify-between text-xs text-mute"><time>{rows[0].day}</time><time>{today}</time></div>}
      <div className={style==="table"?"max-h-72 overflow-auto":"sr-only"} tabIndex={style==="table"?0:undefined}>
        <table aria-label={label} className="analytics-money"><thead><tr><th scope="col">Giorno</th><th scope="col">{finance?"Importo":"Conteggio"}</th></tr></thead>
          <tbody>{rows.map(r=><tr key={r.day}><th scope="row">{r.day}</th><td>{format(r.count)}</td></tr>)}</tbody></table>
      </div>
    </>}
  </section>;
}
