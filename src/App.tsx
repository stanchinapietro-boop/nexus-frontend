import CloudSync from "./CloudSync";
import PageLayout from "./PageLayout";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Bell, Contrast, Hexagon, Settings2, ListFilter, LogOut, PanelLeftClose, PanelLeftOpen, Plus, Search } from "lucide-react";
import { logout } from "./auth";
import { NAV, orderedNav, type NavItem } from "./nav";
import MobileNavigation from "./MobileNavigation";
import {isTheme,themes} from "./themes";
import { getClockOptions, setPrefs, usePrefs } from "./prefs";
import CommandPalette from "./CommandPalette";
import QuickCapture, { openQuickCapture } from "./QuickCapture";
import { NotificationBadge } from "./notifications";
import Dashboard from "./pages/Dashboard";
import MenuPage from "./pages/MenuPage";
import Soon from "./pages/Soon";
const Today = lazy(() => import("./pages/Today"));
const Assistant = lazy(() => import("./pages/Assistant"));
const Morning = lazy(() => import("./pages/Morning"));
const NeuralMap = lazy(() => import("./pages/NeuralMap"));
const Analytics = lazy(() => import("./pages/Analytics"));
const Automations = lazy(() => import("./pages/Automations"));
const Training = lazy(() => import("./pages/Training"));
const Projects = lazy(() => import("./pages/Projects"));
const Planner = lazy(() => import("./pages/Planner"));
const Finance = lazy(() => import("./pages/Finance"));
const Academic = lazy(() => import("./pages/Academic"));
const Calendar = lazy(() => import("./pages/Calendar"));
const Tasks = lazy(() => import("./pages/Tasks"));
const Knowledge = lazy(() => import("./pages/Knowledge"));
const SettingsPage = lazy(() => import("./pages/Settings"));
const SearchPage = lazy(() => import("./pages/Search"));
const InboxPage = lazy(() => import("./pages/Inbox"));
const Notifications = lazy(() => import("./pages/Notifications"));

const iconButton = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-mute hover:bg-raised hover:text-white";
function SectionLink({ item, compact }: { item: NavItem; compact: boolean }) {
  const Icon = item.icon;
  return <NavLink data-shell-link="" end={item.path === "/"} to={item.path} aria-label={item.label}
    title={item.label + (item.ready ? "" : " · In programma")}
    className={({ isActive }) => "flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors " +
      (compact ? "justify-center " : "") + (isActive ? "bg-accent/15 text-accent" : "text-mute hover:bg-raised hover:text-white")}>
    <Icon size={17} className="shrink-0" />{!compact && <><span className="shell-link-label truncate">{item.label}</span>{!item.ready && <span aria-label="In programma" title="In programma" className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full border border-current" />}</>}
  </NavLink>;
}

function ShellClock() {
  const prefs = usePrefs();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 10000);
    return () => window.clearInterval(timer);
  }, []);
  return <time className="shell-clock" dateTime={now.toISOString()}>{now.toLocaleString("it-IT",{...getClockOptions(prefs),weekday:"short",day:"numeric",month:"short"})}</time>;
}

export default function App() {
  const { compactSidebar: compact, favoritePaths, navOrder, hiddenTabs, navigation,theme,visual } = usePrefs();
  const all=orderedNav(navOrder,navigation);
  const items = all.filter(item=>!hiddenTabs.includes(item.path));
  const favorites = items.filter(item => favoritePaths.includes(item.path));
  const groups=new Map<string,NavItem[]>();
  for(const item of items.filter(item=>!favoritePaths.includes(item.path))){
    const group=navigation[item.path]?.group||"";
    if(!groups.has(group))groups.set(group,[]);
    groups.get(group)!.push(item);
  }
  const [palette, setPalette] = useState(false);
  const [layoutTools,setLayoutTools] = useState<HTMLSpanElement|null>(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const open = (event: MessageEvent) => { if (event.data?.type === "nexus:open" && /^\/(?!\/)/.test(event.data.path)) navigate(event.data.path); };
    navigator.serviceWorker?.addEventListener("message", open);
    return () => navigator.serviceWorker?.removeEventListener("message", open);
  }, [navigate]);
  const active = all.find(item => item.path === pathname || (item.path !== "/" && pathname.startsWith(item.path + "/")));
  const scroller=useRef<HTMLElement>(null);
  const previous=useRef(pathname);
  useEffect(()=>{
    if(previous.current===pathname || !scroller.current)return;
    const index=(path:string)=>all.findIndex(item=>item.path==="/"?path==="/":path===item.path || path.startsWith(item.path+"/"));
    const direction=index(pathname)>=index(previous.current)?1:-1;
    previous.current=pathname;
    scroller.current.scrollTop=0;
    const content=scroller.current.querySelector(".shell-page-content");
    if(content && visual.pageMotion==="on" && !["off","reduced"].includes(visual.motion) && !matchMedia("(prefers-reduced-motion: reduce)").matches){
      const duration=visual.speed==="fast"?185:visual.speed==="slow"?390:290;
      content.animate([{opacity:.2,transform:`translateX(${direction*26}px)`},{opacity:1,transform:"none"}],{duration,easing:"cubic-bezier(.2,.8,.2,1)"});
    }
  },[pathname,all,visual]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (e.repeat || e.isComposing || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k") return;
      if (document.querySelector('dialog[open]:not([aria-labelledby="palette-title"])')) return;
      e.preventDefault();
      setPalette(open => !open);
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  return <div className="flex h-full">
    <aside className={"shell-sidebar shrink-0 flex-col border-r border-line bg-panel " + (compact ? "w-16" : "nexus-sidebar-expanded")}>
      <Link to="/" className="shell-brand" aria-label="NEXUS · Command Center"><Hexagon size={20} aria-hidden="true"/>{!compact && "NEXUS"}</Link>
      <nav aria-label="Sezioni" className="min-h-0 flex-1 overflow-y-auto">
        {!!favorites.length && <div className="mb-2 border-b border-line pb-2">{!compact && <p className="px-2.5 py-1 text-xs text-mute">Preferiti</p>}{favorites.map(item => <SectionLink key={item.path} item={item} compact={compact}/>)}</div>}
        {Array.from(groups,([name,rows])=><div key={name} role="group" aria-label={name||"Moduli"}>
          {!!name && !compact && <h2 className="mt-3 px-2.5 text-xs font-medium text-mute">{name}</h2>}
          {rows.map(item=><SectionLink key={item.path} item={item} compact={compact}/>)}</div>)}
      </nav>
      <div className="shell-footer mt-2 border-t border-line pt-2">        <button className={iconButton+" w-full gap-2 text-sm"} title={compact ? "Espandi sidebar" : "Riduci sidebar"} aria-label={compact ? "Espandi sidebar" : "Riduci sidebar"}
          aria-expanded={!compact} onClick={() => setPrefs({ compactSidebar: !compact })}>{compact ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}{!compact && "Comprimi"}</button>
        <NavLink to="/menu" title="Personalizza menu" aria-label="Personalizza menu" className={iconButton + " w-full gap-2 " + (compact ? "" : "justify-start px-2.5 text-sm")}><ListFilter size={17}/>{!compact && "Personalizza menu"}</NavLink>
        <button onClick={logout} title="Esci" aria-label="Esci" className={iconButton + " w-full gap-2 " + (compact ? "" : "justify-start px-2.5 text-sm")}><LogOut size={17}/>{!compact && "Esci"}</button>
      </div>
    </aside>
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="shell-top">
        <span className="shell-crumb"><span>NEXUS / </span><b>{active?.label ?? (pathname === "/menu" ? "Menu" : pathname === "/morning" ? "Buongiorno" : "NEXUS LIFE OS")}</b></span>
        <button className="shell-search" onClick={() => setPalette(true)} aria-label="Cerca e apri comandi rapidi" title="Comandi rapidi (Ctrl/⌘ K)"><Search size={16}/><span>Cerca ovunque…</span><kbd>Ctrl K</kbd></button>
        <ShellClock/><span id="shell-sync"/>
        <NavLink to="/notifications" title="Notifiche" aria-label="Notifiche" className="shell-action"><Bell size={16}/><NotificationBadge /></NavLink>
        <button onClick={() => openQuickCapture()} aria-label="Acquisizione rapida" title="Acquisizione rapida" className="shell-action"><Plus size={17}/></button>
        <span ref={setLayoutTools} className="shell-layout-tools"/>
        <label className="shell-action shell-theme" title="Cambia tema"><Contrast size={16}/><select aria-label="Cambia tema" value={theme} onChange={e=>{
          const next=e.target.value;if(isTheme(next))setPrefs({theme:next,accent:themes[next][1],colors:{}});
        }}>{Object.entries(themes).map(([id,[label]])=><option key={id} value={id}>{label}</option>)}</select></label>
        <NavLink to="/settings" className="shell-account" aria-label="Preferenze del workspace" title="Preferenze del workspace"><Settings2 size={16}/></NavLink>
      </header>
      <main ref={scroller} className="shell-main min-h-0 min-w-0 flex-1 overflow-y-auto">
        <div className="shell-page-content"><CloudSync><PageLayout toolbar={layoutTools}><Suspense fallback={<p className="module-loading" role="status">Caricamento sezione…</p>}><Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/today" element={<Today />} />
          <Route path="/morning" element={<Morning />} />
          <Route path="/dashboard" element={<Dashboard workspaceView/>}/>
          <Route path="/life/*" element={<Planner />} />
          <Route path="/finance/*" element={<Finance />} />
          <Route path="/academic" element={<Academic />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/ai" element={<Assistant />} />
          <Route path="/automations" element={<Automations />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/health" element={<Training key="health" volley={false}/>} />
          <Route path="/volley" element={<Training key="volley" volley/>} />
          <Route path="/goals" element={<Planner goalsPage/>} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/map" element={<NeuralMap />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/knowledge" element={<Knowledge />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/inbox" element={<InboxPage />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/menu" element={<MenuPage />} />
          {NAV.filter(item => !item.ready).map(item => <Route key={item.path} path={item.path} element={<Soon item={item}/>}/>)}
          <Route path="*" element={<section><h1 className="text-xl font-semibold">Pagina non trovata</h1><Link to="/" className="mt-3 inline-block text-accent">Torna al Command Center</Link></section>}/>
        </Routes></Suspense></PageLayout></CloudSync></div>
      </main>
    </div>
    <MobileNavigation items={items}/>
    {palette && <CommandPalette onDismiss={() => setPalette(false)}/>}
    <QuickCapture />
  </div>;
}
