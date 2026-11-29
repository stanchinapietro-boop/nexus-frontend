import {validWallpaper} from "./wallpaper";
export const extraVisualDefaults = {
  monoFont:"jetbrains", sidebarOpacity:"solid", sidebarBlur:"none", wallpaperBlur:"none",
  sidebarContent:"both", speed:"standard", hoverEffect:"on", cardMotion:"off", pageMotion:"on",
  backgroundMotion:"on", aiMotion:"on", particles:"on", loadingMotion:"on",
} as const;
const toggle={on:"Attivo",off:"Disattivato"};
const blur={none:"Nessuna",soft:"4 px",strong:"12 px"};
export const choices = {
  monoFont:{jetbrains:"JetBrains Mono",consolas:"Consolas",system:"Monospace di sistema"},
  sidebarOpacity:{solid:"100%",soft:"85%",clear:"65%"}, sidebarBlur:blur, wallpaperBlur:blur,
  sidebarContent:{both:"Icone e nomi",labels:"Solo nomi",icons:"Solo icone"},
  speed:{fast:"Rapida",standard:"Standard",slow:"Lenta"}, hoverEffect:toggle, cardMotion:toggle,
  pageMotion:toggle,backgroundMotion:toggle,aiMotion:toggle,particles:toggle,loadingMotion:toggle,
  font: {inter:"Inter", system:"Sistema", sans:"Arial", serif:"Georgia", mono:"Monospace"},
  headings: {inherit:"Come l’interfaccia", sans:"Arial", serif:"Georgia", mono:"Monospace"},
  scale: {small:"90%", normal:"100%", large:"112%", largest:"125%"},
  radius: {sharp:"Netto", small:"Piccolo", medium:"Medio", large:"Grande", round:"Extra arrotondato"},
  cards: {solid:"Solide", glass:"Vetro", transparent:"Trasparenti", elevated:"In rilievo", minimal:"Bordo minimo"},
  background: {solid:"Tinta unita", glow:"Bagliore", gradient:"Sfumatura", animated:"Sfumatura animata"},
  sidebar: {narrow:"192 px", standard:"224 px", reference:"232 px", wide:"272 px", widest:"304 px"},
  motion: {off:"Disattivato", reduced:"Ridotto", subtle:"Discreto", normal:"Normale", cinematic:"Cinematico"},
} as const;
export type Visual = { [K in keyof typeof choices]: keyof typeof choices[K] } & {wallpaper?:string};
export const defaultVisual:Visual = {...extraVisualDefaults,font:"inter", headings:"inherit", scale:"normal", radius:"medium",
  cards:"solid", background:"glow", sidebar:"reference", motion:"normal"};
export function decodeVisual(value:unknown):Visual {
  const result={...defaultVisual};
  if (!value || typeof value!=="object") return result;
  for(const key of Object.keys(choices) as (keyof typeof choices)[]){
    const v=(value as Record<string,unknown>)[key];
    if(typeof v==="string" && Object.prototype.hasOwnProperty.call(choices[key],v)) Object.assign(result,{[key]:v});
  }
  if("wallpaper" in value && validWallpaper(value.wallpaper))result.wallpaper=value.wallpaper;
  return result;
}
export function applyVisual(v:Visual) {
  const root=document.documentElement;
  for(const key of Object.keys(choices) as (keyof typeof choices)[]) root.dataset[key]=v[key];
  if(validWallpaper(v.wallpaper)){root.style.setProperty("--workspace-image",'url("'+v.wallpaper+'")');root.dataset.wallpaper="active";}
  else {root.style.removeProperty("--workspace-image");delete root.dataset.wallpaper;}
}
