export type ReminderTemplate={name:string;category:string;lead_minutes:number};
export function readTemplates(data:unknown):ReminderTemplate[]{
  if(!Array.isArray(data))return [];
  const names=new Set<string>();
  return data.slice(0,24).filter(t=>{
    if(!t || typeof t.name!=="string" || !t.name.trim() || t.name!==t.name.trim() || t.name.length>60 || names.has(t.name)
      || typeof t.category!=="string" || t.category.length>30 || !Number.isInteger(t.lead_minutes) || t.lead_minutes<5 || t.lead_minutes>1440)return false;
    names.add(t.name);return true;
  }).map(({name,category,lead_minutes})=>({name,category,lead_minutes}));
}
