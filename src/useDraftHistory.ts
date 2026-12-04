import {useCallback,useState} from "react";

type History<T> = {value:T|null; past:T[]; future:T[]};

export function useDraftHistory<T>(){
  const [history,setHistory]=useState<History<T>>({value:null,past:[],future:[]});
  const reset=useCallback((value:T|null)=>setHistory({value,past:[],future:[]}),[]);
  function edit(value:T){
    setHistory(current=>({value,past:current.value===null?[]:[...current.past.slice(-29),current.value],future:[]}));
  }
  function undo(){
    setHistory(current=>current.value===null || !current.past.length ? current : {
      value:current.past[current.past.length-1],past:current.past.slice(0,-1),future:[current.value,...current.future],
    });
  }
  function redo(){
    setHistory(current=>current.value===null || !current.future.length ? current : {
      value:current.future[0],past:[...current.past,current.value],future:current.future.slice(1),
    });
  }
  return {value:history.value,canUndo:!!history.past.length,canRedo:!!history.future.length,reset,edit,undo,redo};
}
