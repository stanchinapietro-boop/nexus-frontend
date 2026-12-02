// Keep calendar display choices when a user opens an event or changes days.
export function calendarSearch(current:URLSearchParams, selection:Record<string,string>) {
  const next=new URLSearchParams(selection);
  for(const key of ["vista","fonti"]){
    const value=current.get(key);
    if(value && !next.has(key))next.set(key,value);
  }
  return next;
}
