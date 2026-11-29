import {defaultVisual,choices} from "./visual";
import {setPrefs,usePrefs} from "./prefs";

import {useState} from "react";
import {prepareWallpaper} from "./wallpaper";
const labels:Record<keyof typeof choices,string>={monoFont:"Carattere monospazio",sidebarOpacity:"Opacità barra laterale",sidebarBlur:"Sfocatura barra laterale",wallpaperBlur:"Sfocatura sfondo personale",
  sidebarContent:"Contenuto barra laterale",speed:"Velocità transizioni",hoverEffect:"Effetti al passaggio",cardMotion:"Movimento schede",pageMotion:"Transizione pagine",
  backgroundMotion:"Animazione sfondo",aiMotion:"Animazione AI",particles:"Particelle della mappa",loadingMotion:"Animazione caricamento",
  font:"Carattere interfaccia",headings:"Carattere titoli",scale:"Scala testo",
  radius:"Raggio delle schede",cards:"Stile delle schede",background:"Sfondo",sidebar:"Larghezza barra laterale",motion:"Movimento"};
export default function VisualSettings(){
  const prefs=usePrefs();
  const [message,setMessage]=useState("");
  const [image,setImage]=useState("");
  return <><div className="grid gap-3 sm:grid-cols-2">{(Object.keys(choices) as (keyof typeof choices)[]).map(key=>
    <label key={key} className="space-y-1"><span>{labels[key]}</span>
    <select aria-label={labels[key]} className="w-full rounded-lg border border-line bg-ink px-3 py-2" value={prefs.visual[key]}
      onChange={e=>setPrefs({visual:{...prefs.visual,[key]:e.target.value}})}>
      {Object.entries(choices[key]).map(([value,label])=><option key={value} value={value}>{label}</option>)}
    </select></label>)}</div>
    <fieldset className="my-3 space-y-2 rounded-xl border border-line p-3"><legend>Sfondo personale del workspace</legend>
      <label className="block">Carica immagine<input type="file" accept="image/jpeg,image/png,image/webp" className="block max-w-full"
        onChange={async e=>{const file=e.target.files?.[0];e.target.value="";if(!file)return;setMessage("");setImage("");
          try{setImage(await prepareWallpaper(file));}catch(err){setMessage(err instanceof Error?err.message:"Immagine illeggibile.");}}}/></label>
      {(image||prefs.visual.wallpaper) && <img className="h-20 rounded object-cover" alt="Anteprima sfondo" src={image||prefs.visual.wallpaper}/>}
      {image && <button type="button" className="rounded border border-line px-3 py-2" onClick={()=>{setPrefs({visual:{...prefs.visual,wallpaper:image}});setImage("");}}>Applica immagine</button>}
      {prefs.visual.wallpaper && <button type="button" className="rounded border border-line px-3 py-2" onClick={()=>{const {wallpaper,...visual}=prefs.visual;setPrefs({visual});setImage("");}}>Rimuovi sfondo</button>}
      {message && <p role="alert">{message}</p>}
    </fieldset>
    <button className="rounded-lg border border-line px-3 py-2" onClick={()=>{setImage("");setPrefs({visual:{...defaultVisual}});}}>Ripristina stile del workspace</button></>;
}
