import {useSyncExternalStore} from "react";
import {baseGrid,type Grid,type Prefs} from "./prefs";

/** Command Center on a computer uses the flat preferences. The other pages store a variant. */
export type GridSlot = "command" | "commandMobile" | "desktop" | "mobile";
const phone = "(max-width: 767px)";

function subscribe(changed:()=>void) {
  const query=window.matchMedia(phone);
  query.addEventListener("change",changed);
  return ()=>query.removeEventListener("change",changed);
}

export function useGridSlot(workspaceView:boolean):GridSlot {
  const narrow=useSyncExternalStore(subscribe,()=>window.matchMedia(phone).matches,()=>false);
  if(workspaceView)return narrow?"mobile":"desktop";
  return narrow?"commandMobile":"command";
}

/** A phone follows the computer layout until it is customized on its own. */
export function readGrid(prefs:Prefs,slot:GridSlot):Grid {
  const base=prefs.grids.desktop??prefs;
  if(slot==="desktop")return baseGrid(base);
  if(slot==="mobile")return baseGrid(prefs.grids.mobile??base);
  if(slot==="commandMobile")return baseGrid(prefs.grids.commandMobile??prefs);
  return baseGrid(prefs);
}

export function gridPatch(prefs:Prefs,slot:GridSlot,grid:Grid):Partial<Prefs> {
  return slot==="command"?grid:{grids:{...prefs.grids,[slot]:grid}};
}

export function hasPhoneLayout(prefs:Prefs,slot:GridSlot) {
  return (slot==="mobile"||slot==="commandMobile") && !!prefs.grids[slot];
}

export function followComputer(prefs:Prefs,slot:GridSlot):Partial<Prefs> {
  const grids={...prefs.grids};
  if(slot==="mobile"||slot==="commandMobile")delete grids[slot];
  return {grids};
}
