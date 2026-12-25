import {quickActions,type QuickAction} from "./quickActions";
import { readWidgetSettings, type WidgetSettings } from "./widgetOptions";
import { applyTheme, isTheme, validColors, validSavedTheme, type Colors, type SavedTheme, themes, type ThemeId } from "./themes";
import { useSyncExternalStore } from "react";
import { parseFreeSize, type FreeSize } from "./widgetSizing";
import { applyVisual, decodeVisual, defaultVisual, type Visual } from "./visual";
import {decodePageLayouts,recordNames,type PageLayouts} from "./pageLayouts";
import {decodeNavigation,type Navigation} from "./nav";
import {decodeCards,type CardLayouts} from "./cardLayouts";
import {readTemplates,type ReminderTemplate} from "./reminderTemplates";

export const widgetNames = {
  tasks: "Attività di oggi",
  focus: "Priorità del giorno",
  school: "Scadenze scolastiche",
  capture: "Acquisizione rapida",
  notes: "Note recenti",
  history: "Attività recente",
  chart: "Grafico attività",
  modules: "Panoramica moduli",
  projects: "Progetti in corso",
  upcoming: "Prossimi eventi",
  timeline: "Timeline di oggi",
  ai: "Stato AI",
  insights: "Avanzamento scolastico",
  clock:"Orologio", exams:"Prossimi esami", balance:"Saldo conti", income:"Entrate del mese",
  spending:"Spese per categoria", goals:"Progresso obiettivi", habits:"Abitudini di oggi",
  deadlines:"Attività in scadenza", health:"Ultimi allenamenti",
  training:"Settimana di allenamento",volley:"Settimana Volley",
  ...recordNames,expenses:"Uscite del mese",countdown:"Conto alla rovescia",
  accounts:"Saldo per conto", cashflow:"Andamento finanziario",
  written:"Prossime verifiche", oral:"Prossime interrogazioni", homework:"Compiti aperti",
  pending:"Prossime attività", overdue:"Attività in ritardo", completed:"Attività completate",
  matrix:"Matrice di Eisenhower", score:"Percentuale di completamento",
  milestones:"Milestone dei progetti", projectdates:"Scadenze dei progetti", progress:"Avanzamento progetti",
  quick:"Azioni rapide", calendar:"Calendario del mese",
} as const;
export type WidgetId = keyof typeof widgetNames;
export type WidgetInstance = WidgetId | `${WidgetId}~${number}`;
export const widgetFormats={"1x1":"Piccolo · 1×1","2x1":"Medio · 2×1","2x2":"Grande · 2×2","4x1":"Ampio · 4×1",full:"Intera larghezza"} as const;
export type WidgetFormat=keyof typeof widgetFormats;
type WidgetFormats=Partial<Record<WidgetInstance,WidgetFormat | FreeSize>>;
export const allWidgets = Object.keys(widgetNames) as WidgetId[];
export const defaultWidgets:WidgetId[]=["capture","focus","notes","tasks","school","upcoming","projects","history","chart","modules","ai","insights"];
export const starterWidgets:WidgetId[]=[...defaultWidgets.slice(0,3),"timeline",...defaultWidgets.slice(3)];
export const widgetLimit = 128;
export function widgetType(id: WidgetInstance): WidgetId {
  return id.split("~")[0] as WidgetId;
}

export type Grid = {
  dashboardOrder: WidgetInstance[];
  dashboardHidden: WidgetInstance[];
  dashboardWide: WidgetInstance[];
  dashboardSizes: WidgetFormats;
  widgetSettings: WidgetSettings;
};
export type GridVariants = Partial<Record<"desktop" | "mobile" | "commandMobile", Grid>>;
export const prototypeWidgets: WidgetId[] = ["clock","focus","balance","tasks","habits","chart","projects"];
export function prototypeGrid(): Grid {
  const hidden = defaultWidgets.filter(id=>!prototypeWidgets.includes(id));
  return {dashboardOrder:[...prototypeWidgets,...hidden],dashboardHidden:hidden,dashboardWide:[],
    dashboardSizes:{clock:"1x1",tasks:"2x2",habits:"2x2"},widgetSettings:{}};
}
export function baseGrid({dashboardOrder,dashboardHidden,dashboardWide,dashboardSizes,widgetSettings}:Grid):Grid {
  return {dashboardOrder,dashboardHidden,dashboardWide,dashboardSizes,widgetSettings};
}
type FlatPrefs = Grid & {
  grids: GridVariants;
  visual: Visual;
  pageLayouts: PageLayouts;
  cardLayouts: CardLayouts;
  reminderTemplates: ReminderTemplate[];
  navigation: Navigation;
  quickActions: QuickAction[];
  recentColors:string[];
  tasksView:string;tasksUrgency:number;
  theme: ThemeId;
  colors: Colors;
  savedThemes: SavedTheme[];
  badges: boolean;
  quietFrom: string;
  quietTo: string;
  accent: string;
  hiddenTabs: string[];
  hiddenWidgets: string[];
  compactSidebar: boolean;
  favoritePaths: string[];
  navOrder: string[];
  recentCommands: string[];

  density: "standard" | "compact" | "comfortable";
  timeZone: string;
  clock: "system" | "12" | "24";
  dateFormat: "long" | "numeric";
};
const KEY = "nexus.prefs";
export const defaultWide: WidgetId[] = ["history"];
const defaults: FlatPrefs = {
  grids:{desktop:prototypeGrid()}, visual: defaultVisual,
  pageLayouts:{}, cardLayouts:{},reminderTemplates:[],
  navigation:{},quickActions:[],
  recentColors:[],
  tasksView:"all",tasksUrgency:1,
  colors: {}, savedThemes: [],
  theme: "dark", badges: true, quietFrom: "", quietTo: "",
  accent: themes.dark[1], hiddenTabs: [], hiddenWidgets: [],
  compactSidebar: false, favoritePaths: [], navOrder: [], recentCommands: [],
  dashboardOrder: starterWidgets, dashboardHidden: [], dashboardWide: defaultWide, dashboardSizes:{}, widgetSettings:{},
  density: "standard", timeZone: "", clock: "system", dateFormat: "long",
};

function strings(value: unknown) {
  return Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === "string"))] : [];
}
function widgetIds(value: unknown): WidgetInstance[] {
  return strings(value).filter((id): id is WidgetInstance => {
    const match = /^([a-z]+)(?:~([1-9]\d{0,2}))?$/.exec(id);
    return !!match && allWidgets.includes(match[1] as WidgetId) &&
      (!match[2] || Number(match[2]) <= widgetLimit);
  });
}
export function validZone(value: string) {
  try { new Intl.DateTimeFormat("it-IT", { timeZone: value }).format(0); return true; }
  catch { return false; }
}
function validTime(value: unknown): value is string {
  return typeof value === "string" && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);
}
function decodeGrid(data:Record<string, unknown>):Grid {
  const requested = Array.isArray(data.dashboardOrder) ? widgetIds(data.dashboardOrder) : starterWidgets;
  const required=(id:WidgetInstance)=>defaultWidgets.includes(id as WidgetId);
  const extras=new Set(requested.filter(id=>!required(id)).slice(0,widgetLimit-defaultWidgets.length));
  const order=requested.filter(id=>required(id)||extras.has(id));
  order.push(...defaultWidgets.filter(key => !order.includes(key)));
  const sizes:WidgetFormats={};
  if(data.dashboardSizes && typeof data.dashboardSizes==="object") {
    for(const id of order){
      const size=(data.dashboardSizes as Record<string,unknown>)[id];
      if(typeof size==="string" && (Object.prototype.hasOwnProperty.call(widgetFormats,size) || parseFreeSize(size))) sizes[id]=size as WidgetFormat | FreeSize;
    }
  }
  return {dashboardOrder:order, dashboardSizes:sizes, widgetSettings:readWidgetSettings(data.widgetSettings,order),
    dashboardHidden:widgetIds(data.dashboardHidden).filter(id=>order.includes(id)),
    dashboardWide:Array.isArray(data.dashboardWide)?widgetIds(data.dashboardWide).filter(id=>order.includes(id)):defaultWide};
}
function decodeFlat(value: unknown): FlatPrefs {
  if (!value || typeof value !== "object" || Array.isArray(value)) return defaults;
  const data = value as Record<string, unknown>;
  const layout=decodeGrid(data);
  // A pre-split workspace displayed its saved cards on both pages.
  const grids:GridVariants={desktop:Array.isArray(data.dashboardOrder)?layout:prototypeGrid()};
  if(data.grids && typeof data.grids==="object"){
    for(const key of ["desktop","mobile","commandMobile"] as const){
      const grid=(data.grids as Record<string,unknown>)[key];
      if(grid && typeof grid==="object" && "dashboardOrder" in grid && Array.isArray(grid.dashboardOrder))
        grids[key]=decodeGrid(grid as Record<string,unknown>);
    }
  }
  return {
    ...layout, grids,
    visual: decodeVisual(data.visual),
    pageLayouts:decodePageLayouts(data.pageLayouts),cardLayouts:decodeCards(data.cardLayouts),
    reminderTemplates:readTemplates(data.reminderTemplates),
    navigation:decodeNavigation(data.navigation),
    quickActions:strings(data.quickActions).filter((id):id is QuickAction=>quickActions.some(a=>a.id===id)),
    recentColors: strings(data.recentColors).filter(v=>/^#[0-9a-f]{6}$/i.test(v)).slice(0,8),
    tasksView: typeof data.tasksView==="string"?data.tasksView:"all",
    tasksUrgency: [0,1,2,3,7].includes(Number(data.tasksUrgency))?Number(data.tasksUrgency):1,
    colors: validColors(data.colors) ? data.colors : {},
    savedThemes: Array.isArray(data.savedThemes) ? data.savedThemes.filter(validSavedTheme).slice(0, 24) : [],
    theme: isTheme(data.theme) ? data.theme : "dark",
    badges: data.badges !== false,
    quietFrom: validTime(data.quietFrom) ? data.quietFrom : "",
    quietTo: validTime(data.quietTo) ? data.quietTo : "",
    accent: typeof data.accent === "string" && /^#[\da-f]{6}$/i.test(data.accent) && !(data.accent === "#64d8e6" && data.theme === "dark") ? data.accent : defaults.accent,
    hiddenTabs: strings(data.hiddenTabs), hiddenWidgets: strings(data.hiddenWidgets),
    compactSidebar: data.compactSidebar === true, favoritePaths: strings(data.favoritePaths),
    navOrder: strings(data.navOrder), recentCommands: strings(data.recentCommands),
    density: data.density === "compact" || data.density==="comfortable" ? data.density : "standard",
    timeZone: typeof data.timeZone === "string" && data.timeZone && validZone(data.timeZone) ? data.timeZone : "",
    clock: data.clock === "12" || data.clock === "24" ? data.clock : "system",
    dateFormat: data.dateFormat === "numeric" ? "numeric" : "long",
  };
}
const profileKeys = ["grids","visual", "theme", "accent", "colors", "compactSidebar", "favoritePaths", "navOrder", "hiddenTabs",
  "dashboardOrder", "dashboardHidden", "dashboardWide", "dashboardSizes", "widgetSettings", "pageLayouts", "cardLayouts", "navigation", "quickActions", "density"] as const;
type Appearance = Pick<FlatPrefs, typeof profileKeys[number]>;
export type Workspace = { id: string; name: string; appearance: Appearance };
export type InterfaceProfile=Workspace & {workspaceId:string};
export type Prefs = FlatPrefs & { activeProfile: string; profiles: Workspace[]; interfaceProfiles:InterfaceProfile[] };
export function workspacePatch(prefs:Prefs,next:Workspace,profiles=prefs.profiles):Partial<Prefs>{
  const saved=profiles.map(row=>row.id===prefs.activeProfile ? {...row,appearance:appearance(prefs)} : row);
  return {profiles:saved,activeProfile:next.id,...(next.id===prefs.activeProfile ? appearance(prefs) : next.appearance)};
}
export function appearance(prefs: FlatPrefs): Appearance {
  return Object.fromEntries(profileKeys.map(key => [key, prefs[key]])) as Appearance;
}
export function profilePatch(prefs:Prefs,profile:InterfaceProfile):Partial<Prefs>{
  const next=prefs.profiles.find(w=>w.id===profile.workspaceId);
  if(!next)return {};
  return {...workspacePatch(prefs,next),...profile.appearance};
}
export const defaultAppearance = appearance(defaults);
export function decodePreferences(value: unknown): Prefs {
  const flat = decodeFlat(value);
  const data = (value ?? {}) as Partial<Prefs>;
  const profiles: Workspace[] = [];
  if (Array.isArray(data.profiles)) {
    for (const profile of data.profiles.slice(0, 24)) {
      if (!profile || typeof profile.id !== "string" || !/^[a-z0-9-]{1,36}$/.test(profile.id) ||
          typeof profile.name !== "string" || !profile.name.trim() || profiles.some(row => row.id === profile.id)) continue;
      profiles.push({ id: profile.id, name: profile.name.trim().slice(0, 60), appearance: appearance(decodeFlat(profile.appearance)) });
    }
  }
  if (!profiles.length) {
    for (const name of ["Personal", "School", "Projects", "Engineering", "Finance", "Gaming", "Second Brain"]) {
      profiles.push({ id: name.toLowerCase().replace(" ", "-"), name, appearance: defaultAppearance });
    }
  }
  const activeProfile = profiles.find(row => row.id === data.activeProfile)?.id ?? profiles[0].id;
  const interfaceProfiles:InterfaceProfile[]=[];
  if(Array.isArray(data.interfaceProfiles)){
    for(const row of data.interfaceProfiles.slice(0,12)){
      if(!row || typeof row.name!=="string" || !row.name.trim() || typeof row.id!=="string" || !/^[a-z0-9-]{1,36}$/.test(row.id)
        || typeof row.workspaceId!=="string" || !/^[a-z0-9-]{1,36}$/.test(row.workspaceId) || interfaceProfiles.some(p=>p.id===row.id))continue;
      interfaceProfiles.push({id:row.id,name:row.name.trim().slice(0,60),workspaceId:row.workspaceId,appearance:appearance(decodeFlat(row.appearance))});
    }
  }
  return { ...flat, activeProfile, profiles, interfaceProfiles };
}
function readSaved(): Prefs {
  return decodePreferences(JSON.parse(localStorage.getItem(KEY) ?? "null"));
}
function load() {
  try { return readSaved(); } catch { return decodePreferences(null); }
}
let current = load();
let persisted = true;
const listeners = new Set<() => void>();
function change(next: Prefs) {
  current = next;
  applyTheme(next.theme, next.accent, next.colors);
  applyVisual(next.visual);
  document.documentElement.dataset.density=next.density;
  for (const listener of listeners) listener();
}
if (typeof window !== "undefined") {
  window.addEventListener("storage", event => {
    if ((event.key === KEY || event.key === null) && event.storageArea === localStorage) {
      persisted = true;
      change(load());
    }
  });
}
export function setPrefs(update: Partial<Prefs>) {
  let base = current;
  if (persisted) {
    try { base = readSaved(); } catch { /* Browser storage is unavailable. */ }
  }
  if(!update.grids && Object.keys(baseGrid(base)).some(key=>key in update))update={...update,grids:base.grids};
  const next = decodePreferences({ ...base, ...update });
  try { localStorage.setItem(KEY, JSON.stringify(next)); persisted = true; }
  catch { persisted = false; }
  change(next);
  window.dispatchEvent(new CustomEvent("nexus:save-prefs",{detail:update}));
}
export function applyCloudPrefs(value:Partial<Prefs>){
 const next=decodePreferences(value);
 try {
   const old=localStorage.getItem(KEY);
   if(old && !localStorage.getItem("nexus.prefs.before-cloud"))localStorage.setItem("nexus.prefs.before-cloud",old);
 }catch{/* browser storage is optional */}
 try { localStorage.setItem(KEY, JSON.stringify(next)); persisted = true; }
 catch { persisted = false; }
 change(next);
}
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};
export function usePrefs() {
  return useSyncExternalStore(subscribe, () => current, () => current);
}
export function prefsSaved() { return persisted; }

export function getZoneOptions(prefs: Prefs): Intl.DateTimeFormatOptions {
  return prefs.timeZone ? { timeZone: prefs.timeZone } : {};
}
export function getDateOptions(prefs: Prefs): Intl.DateTimeFormatOptions {
  return prefs.dateFormat === "numeric"
    ? { ...getZoneOptions(prefs), day: "2-digit", month: "2-digit", year: "numeric" }
    : { ...getZoneOptions(prefs), weekday: "long", day: "numeric", month: "long" };
}
export function getClockOptions(prefs: Prefs): Intl.DateTimeFormatOptions {
  return { ...getZoneOptions(prefs), hour: "2-digit", minute: "2-digit",
    ...(prefs.clock === "system" ? {} : { hourCycle: prefs.clock === "24" ? "h23" : "h12" }) };
}
export function displayDay(date: Date, prefs: Prefs) {
  const parts = new Intl.DateTimeFormat("en-US", { ...getZoneOptions(prefs), year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const field = (type: "year" | "month" | "day") => parts.find(part => part.type === type)?.value;
  return `${field("year")}-${field("month")}-${field("day")}`;
}
if (typeof document !== "undefined") {
  applyTheme(current.theme, current.accent, current.colors);
  applyVisual(current.visual);
  document.documentElement.dataset.density = current.density;
}
