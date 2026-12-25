import {req,setViewRevision,viewRevision} from "./api";
import {zone} from "./daily";

const send=<T,>(path:string,method:string,body?:unknown)=>req<T>(path,{method,body:body===undefined?undefined:JSON.stringify(body)});

export type Focus={key:string;title:string;due:string|null;score:number;reasons:string[]};
export type Deadline={kind:string;title:string;due:string;days:number;to:string};
export type Targets={water:number;move_minutes:number;sleep_minutes:number;steps:number};
export type HomeInsights={focus:Focus[];deadlines:Deadline[];suggestions:{text:string;to:string}[];targets:Targets};
export type TrendDay={day:string;tasks:number;workout_minutes:number;sleep_minutes:number|null;sleep_quality:number|null;steps:number|null;weight_grams:number|null;mood:number|null;energy:number|null;water:number|null;distance_meters:number|null;flights:number|null;heart_rate:number|null;heart_min:number|null;heart_max:number|null;move_minutes:number|null;imported:string[]};
export type Summary=Record<"sleep_minutes"|"sleep_quality"|"water"|"steps"|"move_minutes"|"weight_grams"|"distance_meters"|"flights"|"heart_rate"|"heart_min"|"heart_max"|"mood"|"energy",number|null>&{tasks:number;workouts:number};
export type Trends={first:string;end:string;series:TrendDay[];current:Summary;previous:Summary;habits:{id:number;name:string;planned:number;done:number;rate:number|null}[];targets:Targets;minimum_days:number};
export const insightsApi={
  home:(day:string)=>req<HomeInsights>(`/insights/home/${day}?zone=${encodeURIComponent(zone())}`),
  trends:(end:string,days:number)=>req<Trends>(`/insights/trends?end=${end}&days=${days}&zone=${encodeURIComponent(zone())}`),
  saveTargets:(value:Targets)=>send<Targets>("/insights/targets","PUT",value),
};

export type Rule={kind:string;title:string;description:string;enabled:boolean;at:string;days:number[];lead:number;brief:boolean};
export type Run={id:number;title:string;status:"running"|"sent"|"empty"|"failed"|"no_device";attempts:number;started_at:string;detail:string};
export const rulesApi={
  read:()=>req<{rules:Rule[];timezone:string;scheduled:boolean;devices:number;runs:Run[]}>("/personal-automations"),
  save:({kind,enabled,at,days,lead,brief}:Rule)=>send<Rule>("/personal-automations/"+kind,"PUT",{enabled,at,days,lead,brief}),
};

export type Doc={id:number;title:string;filename:string;mime:string;size:number;category:string;tags:string[];expires_on:string|null;notes:string;summary:string;created_at:string};
export type Passage={document_id:number;title:string;page:number|null;expires_on:string|null;text:string};
const types:Record<string,string>={pdf:"application/pdf",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",heic:"image/heic",txt:"text/plain",md:"text/markdown",csv:"text/csv",
  docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"};
export const documentsApi={
  list:()=>req<{available:boolean;categories:string[];documents:Doc[]}>("/documents"),
  search:(q:string)=>req<Passage[]>("/documents/search?q="+encodeURIComponent(q)),
  link:(id:number)=>req<{url:string}>(`/documents/${id}/link`),
  save:(id:number,value:Pick<Doc,"title"|"category"|"tags"|"expires_on"|"notes">)=>send<Doc>("/documents/"+id,"PUT",value),
  remove:(id:number)=>send<void>("/documents/"+id,"DELETE"),
  async upload(file:File){
    const mime=types[file.name.split(".").pop()?.toLowerCase()??""];
    if(!mime)throw new Error("Formato non supportato. Usa PDF, immagini, Word (.docx) o testo.");
    if(file.size>25*1024*1024)throw new Error("Il file supera 25 MB.");
    const {id,upload}=await send<{id:number;upload:string}>("/documents","POST",{filename:file.name.slice(-180),mime,size:file.size});
    // In cloud il file va dal dispositivo al bucket privato, senza passare dal server dell'app.
    const local=upload.startsWith("/");
    const response=await fetch(upload,{method:"PUT",body:file,headers:{"Content-Type":mime,...(local&&viewRevision?{"X-Nexus-Revision":viewRevision}:{})}});
    if(!response.ok)throw new Error("Caricamento interrotto. Riprova.");
    const next=response.headers.get("X-Nexus-Revision");if(local&&next)setViewRevision(next);
    return send<Doc&{ai:boolean}>(`/documents/${id}/complete`,"POST");
  },
};

export type Action={label:string;status:"pending"|"running"|"done"|"rejected"|"failed";to:string|null};
export type ChatMessage={id:number;role:"user"|"assistant";content:string;actions:Action[];sources:{title:string;to:string}[];created_at:string};
export type AssistantState={configured:boolean;consent:boolean;provider:string;model:string;semantic:boolean;own_key:boolean;own_provider:string;providers:{id:string;name:string;model:string}[];
  memory:{id:number;fact:string}[];conversations:{id:number;title:string;updated_at:string}[]};
export const assistantApi={
  state:()=>req<AssistantState>("/assistant"),
  settings:(value:{consent:boolean;provider?:string;model?:string;token?:string|null})=>send<void>("/assistant/settings","PUT",value),
  conversation:(id:number)=>req<{id:number;title:string;messages:ChatMessage[]}>("/assistant/conversations/"+id),
  removeConversation:(id:number)=>send<void>("/assistant/conversations/"+id,"DELETE"),
  chat:(text:string,conversation_id:number|null)=>send<{conversation_id:number;message:ChatMessage}>("/assistant/chat","POST",{text,conversation_id,zone:zone()}),
  decide:(message:number,position:number,approve:boolean)=>send<ChatMessage>(`/assistant/messages/${message}/actions/${position}`,"POST",{approve,zone:zone()}),
  forget:(id:number)=>send<void>("/assistant/memory/"+id,"DELETE"),
};
export const failure=(reason:unknown)=>reason instanceof Error?reason.message:"Operazione non riuscita";
export const shortDate=(day:string,year=false)=>new Date(day+"T12:00:00").toLocaleDateString("it-IT",{day:"numeric",month:"short",...(year?{year:"numeric"}:{})});
export const inDays=(days:number)=>days<0?`da ${-days} g`:days===0?"oggi":days===1?"domani":`tra ${days} g`;
