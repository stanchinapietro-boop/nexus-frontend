export const recordNames={
  courses:"Materie", grades:"Voti recenti", study:"Sessioni di studio", savings:"Obiettivi di risparmio",
  notices:"Notifiche recenti", averages:"Medie per materia", lessons:"Orario scolastico",
  budgets:"Budget mensili", recurring:"Prossime ricorrenze", inbox:"Inbox da elaborare",
  nextvolley:"Prossimi allenamenti Volley", recentvolley:"Ultime sessioni Volley",
  volleyskills:"Fondamentali Volley", runs:"Automazioni recenti",
} as const;
export const recordKinds=Object.keys(recordNames) as (keyof typeof recordNames)[];
export const sectionNames = {module:"Contenuto della pagina", history:"Attività recente", assistant:"Stato AI", goals:"Progresso obiettivi", habits:"Abitudini di oggi", health:"Ultimi allenamenti", training:"Settimana di allenamento",volley:"Settimana Volley",...recordNames} as const;
export type SectionId=keyof typeof sectionNames;
export type Section={id:SectionId; wide:boolean; visible:boolean};
export type PageLayouts=Record<string,Section[]>;
export const defaultSections:Section[]=[
  {id:"module",wide:true,visible:true},{id:"history",wide:false,visible:false},{id:"assistant",wide:false,visible:false},
];
export function decodePageLayouts(input:unknown):PageLayouts{
  const result:PageLayouts={};
  if(!input || typeof input!=="object")return result;
  for(const [path,rows] of Object.entries(input).slice(0,128)){
    if(!/^\/[a-z-]{1,32}(?:\/[a-z0-9-]{1,32})?$/.test(path)|| !Array.isArray(rows) || rows.length<defaultSections.length || rows.length>Object.keys(sectionNames).length)continue;
    if(defaultSections.every(core=>rows.some(row=>row?.id===core.id)) && rows.every(row=>row && Object.prototype.hasOwnProperty.call(sectionNames,row.id)
      && typeof row.wide==="boolean" && typeof row.visible==="boolean") && new Set(rows.map(row=>row.id)).size===rows.length){
      result[path]=rows.map(({id,wide,visible})=>({id,wide,visible}));
    }
  }
  return result;
}
