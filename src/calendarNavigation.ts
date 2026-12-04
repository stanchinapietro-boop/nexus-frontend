import {localDay} from "./schoolAgenda";
import type {LifeEvent} from "./coreRecords";

// A midnight end belongs to the previous day, while an instant has one date.
export function calendarInterval(event:LifeEvent){
  const from=new Date(event.starts_at);
  const end=event.ends_at?new Date(event.ends_at).getTime():from.getTime();
  return {start:localDay(from), end:localDay(new Date(Math.max(from.getTime(),end-1))), stamp:from.toISOString()};
}

// Keep calendar display choices when a user opens an event or changes days.
export function calendarSearch(current:URLSearchParams, selection:Record<string,string>) {
  const next=new URLSearchParams(selection);
  for(const key of ["vista","fonti"]){
    const value=current.get(key);
    if(value && !next.has(key))next.set(key,value);
  }
  return next;
}
