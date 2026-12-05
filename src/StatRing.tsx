export default function StatRing({value,total}:{value:number|null;total:number}){
  const percent=value!==null && total>0?Math.min(100,100*value/total):0;
  return <svg viewBox="0 0 40 40" className="command-ring" aria-hidden="true">
    <circle cx="20" cy="20" r="16"/>
    <circle cx="20" cy="20" r="16" pathLength="100" strokeDasharray={percent+" 100"}/>
  </svg>;
}
