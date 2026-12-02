import {Link} from "react-router-dom";
import {calendarSearch} from "../calendarNavigation";
import type {LifeEvent} from "../coreRecords";
import {localDay,type SchoolEntry} from "../schoolAgenda";

type TimedEvent={event:LifeEvent; start:number; end:number; lane:number; lanes:number};
const clock=new Intl.DateTimeFormat("it-IT",{hour:"2-digit",minute:"2-digit"});
const minutes=(date:Date)=>date.getHours()*60+date.getMinutes();

function dayEvents(day:Date,events:LifeEvent[]){
  const midnight=new Date(day.getFullYear(),day.getMonth(),day.getDate());
  const tomorrow=new Date(day.getFullYear(),day.getMonth(),day.getDate()+1);
  const slots:TimedEvent[]=[];
  for(const event of events){
    const from=new Date(event.starts_at);
    const to=event.ends_at?new Date(event.ends_at):from;
    if(from>=tomorrow || (from<midnight && to<=midnight))continue;
    const start=from<midnight?0:minutes(from);
    const end=to>=tomorrow?1440:minutes(to);
    slots.push({event,start,end:Math.min(1440,Math.max(start+15,end)),lane:0,lanes:1});
  }
  slots.sort((a,b)=>a.start-b.start || b.end-a.end || a.event.id-b.event.id);
  // Only cards that belong to the same overlapping interval share its width.
  let group:TimedEvent[]=[];
  let ends:number[]=[];
  function finish(){
    for(const slot of group)slot.lanes=ends.length;
    group=[];ends=[];
  }
  for(const slot of slots){
    if(ends.length && ends.every(end=>end<=slot.start))finish();
    const available=ends.findIndex(end=>end<=slot.start);
    slot.lane=available<0?ends.length:available;
    ends[slot.lane]=slot.end;
    group.push(slot);
  }
  finish();
  return slots;
}

type WeekProps={days:Date[];events:LifeEvent[];school:SchoolEntry[];params:URLSearchParams;selected:string;onSelect:(day:Date)=>void};
export default function CalendarWeek({days,events,school,params,selected,onSelect}:WeekProps){
  const columns=days.map(day=>dayEvents(day,events));
  const allDay=days.map(day=>school.filter(e=>e.date===localDay(day)));
  let first=8,last=20;
  for(const slots of columns)for(const slot of slots){
    first=Math.min(first,Math.floor(slot.start/60));
    last=Math.max(last,Math.ceil(slot.end/60));
  }
  const hours=Array.from({length:last-first},(_,i)=>i+first);
  const span=(last-first)*60;
  return <section className="calendar-week-scroll" aria-label="Orari della settimana" tabIndex={0}>
    <div className="calendar-week-table">
      <div className="calendar-grid week-days"><span aria-hidden="true"/>{days.map((day,i)=>
        <button key={localDay(day)} className="week-heading" aria-pressed={localDay(day)===selected}
          aria-label={localDay(day)+" · "+(columns[i].length+allDay[i].length)+" voci"} onClick={()=>onSelect(day)}>
          <time dateTime={localDay(day)}>{day.toLocaleDateString("it-IT",{weekday:"short",day:"numeric"})}</time>
        </button>)}</div>
      {allDay.some(items=>items.length>0) && <><span className="week-all-day-label" title="Tutto il giorno">gg</span>
        {allDay.map((items,i)=><div className="week-all-day" key={localDay(days[i])}>{items.map(e=>
          <Link key={e.key} to={"/academic?sezione="+e.source} title={e.title}>{e.title}</Link>)}</div>)}</>}
      <div className="week-hours" aria-hidden="true">{hours.map(h=><span key={h}>{String(h).padStart(2,"0")}</span>)}</div>
      {columns.map((slots,i)=><div className="week-column" key={localDay(days[i])}>{slots.map(({event,start,end,lane,lanes})=>{
        const from=clock.format(new Date(event.starts_at));
        const time=event.ends_at?from+" – "+clock.format(new Date(event.ends_at)):from;
        const label=event.title+" · "+days[i].toLocaleDateString("it-IT")+" · "+time;
        return <Link key={event.id} to={"/calendar?"+calendarSearch(params,{evento:String(event.id),giorno:localDay(days[i])})}
          aria-label={label} title={label} style={{top:(start-first*60)/span*100+"%",height:(end-start)/span*100+"%",
            left:lane/lanes*100+"%",width:100/lanes+"%"}}>
          <strong>{event.title}</strong><small>{time}</small>
        </Link>;
      })}</div>)}
    </div>
  </section>;
}
