import {useEffect,useRef} from "react";
import {Link,NavLink,useLocation} from "react-router-dom";
import {Ellipsis,ListFilter,X} from "lucide-react";
import type {NavItem} from "./nav";
import {usePrefs} from "./prefs";

const starter=["/today","/calendar","/ai","/knowledge"];

export default function MobileNavigation({items}:{items:NavItem[]}){
  const {pathname}=useLocation();
  const sheet=useRef<HTMLDialogElement>(null);
  const {navOrder}=usePrefs();
  // Finché il menu non è personalizzato, il dock mostra le sezioni di ogni giorno.
  const daily=starter.flatMap(path=>items.filter(item=>item.path===path));
  const dock=navOrder.length||daily.length<4?items.slice(0,4):daily;
  const active=(path:string)=>pathname===path || (path!=="/" && pathname.startsWith(path+"/"));
  const position=dock.findIndex(item=>active(item.path));
  useEffect(()=>{
    sheet.current?.close();
    const desktop=window.matchMedia("(min-width:821px)");
    function resize(){if(desktop.matches)sheet.current?.close();}
    desktop.addEventListener("change",resize);
    return ()=>desktop.removeEventListener("change",resize);
  },[pathname]);
  return <>
    <nav aria-label="Navigazione mobile" className="shell-mobile">
      <div className="mobile-dock" style={{gridTemplateColumns:`repeat(${dock.length+1},minmax(0,1fr))`}}>
        <span aria-hidden="true" className="dock-position" style={{width:100/(dock.length+1)+"%",transform:`translateX(${100*(position<0?dock.length:position)}%)`}}/>
        {dock.map(({path,label,icon:Icon})=><NavLink key={path} to={path} end={path==="/"} aria-label={label}><Icon size={18}/><span>{label}</span></NavLink>)}
        <button type="button" aria-label="Altre pagine" aria-haspopup="dialog" onClick={()=>sheet.current?.showModal()}><Ellipsis size={18}/><span>Altro</span></button>
      </div>
    </nav>
    <dialog ref={sheet} className="mobile-sheet" aria-labelledby="all-pages" onClick={e=>{if(e.target===sheet.current)sheet.current.close();}}>
      <div className="sheet-content">
        <header><h2 id="all-pages">Tutte le pagine</h2><button aria-label="Chiudi tutte le pagine" onClick={()=>sheet.current?.close()}><X size={18}/></button></header>
        <nav aria-label="Pagine del workspace">{items.map(({path,label,icon:Icon})=><NavLink key={path} to={path} end={path==="/"} onClick={()=>sheet.current?.close()}><Icon size={18}/>{label}</NavLink>)}</nav>
        <Link to="/menu" className="sheet-config" onClick={()=>sheet.current?.close()}><ListFilter size={16}/>Personalizza menu</Link>
      </div>
    </dialog>
  </>;
}
