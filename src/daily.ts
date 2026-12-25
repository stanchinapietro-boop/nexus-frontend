import {req} from "./api";

export type Log={day:string;water:number;sleep_minutes:number|null;move_minutes:number;mood:number|null;energy:number|null;line:string;sleep_quality:number|null;steps:number|null;weight_grams:number|null;distance_meters:number|null;flights:number|null;heart_rate:number|null;heart_min:number|null;heart_max:number|null;imported:string[]};
export type AgendaItem={key:string;kind:"event"|"lesson"|"task"|"workout"|"exam"|"goal"|"ticktick";title:string;to:string;time:string|null;end:string|null;done:boolean;late:boolean;detail:string};
export type DayHabit={id:number;title:string;kind:string;target:number;unit:string;time:string|null;done:boolean;streak:number;week:boolean[]};
export type Day={day:string;items:AgendaItem[];habits:DayHabit[];list:{key:string;title:string}[];priorities:string[];log:Log;week:Log[];lines:{day:string;line:string}[]};
export type Thought={kind:"event"|"task"|"habit";title:string;day:string|null;time:string|null;end:string|null;days:number[]};
export type Year={year:number;days:Log[];word:string;scores:Record<string,number>};
export type Device={id:number;name:string;created_at:string;endpoint:string};
export type MorningSettings={enabled:boolean;each:boolean;timezone:string;public_key:string;alarm_ready:boolean;last_day:string|null;health_ready:boolean;health_at:string|null;devices:Device[]};

export const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||"Europe/Rome";
const send=<T,>(path:string,method:string,body?:unknown)=>req<T>(path,{method,body:body===undefined?undefined:JSON.stringify(body)});
export const dailyApi={
  day:(day:string)=>req<Day>(`/daily/${day}?zone=${encodeURIComponent(zone())}`),
  patch:(day:string,change:Partial<Omit<Log,"day">>)=>send<Log>("/daily/"+day,"PATCH",change),
  sort:(text:string,day:string)=>send<Thought[]>("/daily/sort","POST",{text,day}),
  saveThoughts:(items:Thought[],today:string)=>send<{saved:number}>("/daily/sort/save","POST",{items,today,zone:zone()}),
  habit:(habit:DayHabit,day:string)=>send(`/life/habits/${habit.id}/log?day=${day}`,"POST",
    {value:habit.done||habit.kind==="negative"?0:habit.target,completed:!habit.done,note:""}),
  workout:(id:string)=>send(`/life/workouts/${id}/complete`,"POST"),
  year:(year:number)=>req<Year>("/daily/year/"+year),
  saveYear:(year:number,word:string,scores:Record<string,number>)=>send<void>("/daily/year/"+year,"PUT",{word,scores}),
};
export const morningApi={
  read:()=>req<MorningSettings>("/morning"),
  save:(value:Pick<MorningSettings,"enabled"|"each"|"timezone">)=>send<void>("/morning","PUT",value),
  token:()=>send<{token:string}>("/morning/token","POST"),
  healthToken:()=>send<{token:string}>("/morning/token/health","POST"),
  test:()=>send<{sent:number;title:string;body:string}>("/morning/test","POST"),
  addDevice:(sub:PushSubscription)=>{const {endpoint,keys}=sub.toJSON();return send("/morning/devices","POST",{endpoint,keys:{p256dh:keys?.p256dh,auth:keys?.auth},name:deviceName()});},
  removeDevice:(id:number)=>send<void>("/morning/devices/"+id,"DELETE"),
};

export function deviceName(){
  const agent=navigator.userAgent;
  return /iPhone/.test(agent)?"iPhone":/iPad/.test(agent)?"iPad":/Android/.test(agent)?"Android":/Mac/.test(agent)?"Mac":"PC";
}
export const isIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
export const isInstalled=()=>matchMedia("(display-mode: standalone)").matches||(navigator as {standalone?:boolean}).standalone===true;
export const pushSupported=()=>"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;

function keyBytes(value:string){
  const raw=atob(value.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(value.length/4)*4,"="));
  return Uint8Array.from(raw,char=>char.charCodeAt(0));
}
export async function currentSubscription(){
  if(!pushSupported())return null;
  return (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription())??null;
}
/** Va chiamata da un tocco: iOS mostra la richiesta di permesso solo dopo un gesto. */
export async function enablePush(publicKey:string){
  if(await Notification.requestPermission()!=="granted")throw new Error("Permesso negato. Riattivalo in Impostazioni › Notifiche › NEXUS.");
  const registration=await navigator.serviceWorker.getRegistration();
  if(!registration)throw new Error("L’app non è ancora pronta. Chiudila, riaprila e riprova.");
  const key=keyBytes(publicKey);
  let sub=await registration.pushManager.getSubscription();
  const old=sub?.options.applicationServerKey;
  if(sub&&old&&String(new Uint8Array(old))!==String(key)){await sub.unsubscribe();sub=null;}
  sub??=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  await morningApi.addDevice(sub);
}
/** iOS può ruotare l'iscrizione: una volta al giorno la ricomunichiamo al server. */
export async function refreshSubscription(day:string){
  if(!pushSupported()||Notification.permission!=="granted")return;
  try{
    if(localStorage.getItem("nexus.push-day")===day)return;
    const sub=await currentSubscription();
    if(sub){await morningApi.addDevice(sub);localStorage.setItem("nexus.push-day",day);}
  }catch{/* Si riprova alla prossima apertura. */}
}
