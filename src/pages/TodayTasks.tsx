import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { tt, type TTStatus, type TTTask, type TTTasks } from "../api";

export const PRIO: Record<number, [string, string]> = { 5: ["Alta", "#ef4444"], 3: ["Media", "#f59e0b"], 1: ["Bassa", "#0ea5e9"] };

export function useTasks() {
  const [status, setStatus] = useState<TTStatus | null>(null);
  const [data, setData] = useState<TTTasks | null>(null);
  const [error, setError] = useState("");
  const sequence=useRef(0);
  const load=useCallback(async()=>{
    const id=++sequence.current;
    try{
      const s=await tt.status();
      if(id!==sequence.current)return;
      setStatus(s);
      const fresh=s.connected?await tt.tasks():null;
      if(id===sequence.current){setData(fresh);setError("");}
    }catch(e){if(id===sequence.current)setError(e instanceof Error?e.message:"Sincronizzazione TickTick interrotta");}
  },[]);
  useEffect(()=>{
    void load();
    const refresh=()=>{if(!document.hidden)void load();};
    const timer=setInterval(refresh,60000);
    window.addEventListener("online",refresh);window.addEventListener("nexus:ticktick-sync",refresh);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{sequence.current++;clearInterval(timer);window.removeEventListener("online",refresh);window.removeEventListener("nexus:ticktick-sync",refresh);document.removeEventListener("visibilitychange",refresh);};
  },[load]);
  return { status, data, error, load, setData };
}

export const todayLocal = () => new Date().toLocaleDateString("sv-SE");
export const fmtShort = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" });

function dueLabel(t: TTTask): { text: string; color: string } | null {
  if (!t.due_date) return null;
  const today = todayLocal();
  if (t.overdue) return { text: fmtShort(t.due_date), color: "#ef4444" };
  if (t.due_date === today) return { text: "Oggi", color: "#3b82f6" };
  if (t.due_date === addDays(today, 1)) return { text: "Domani", color: "#f59e0b" };
  return { text: fmtShort(t.due_date), color: "#8d8d94" };
}

export function TaskRow({ t, onDone }: { t: TTTask; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [problem,setProblem]=useState("");
  const color = PRIO[t.priority]?.[1] ?? "#8d8d94";
  const lbl = dueLabel(t);
  return (
    <div className={`flex items-center gap-3 border-b border-line/60 px-2 py-3 transition-all last:border-0 hover:bg-white/[0.03] md:py-2.5 ${busy ? "opacity-40" : ""}`}>
      <button aria-label="Completa task" disabled={busy} onClick={() => { setBusy(true); onDone(); }} className="shrink-0">
        <span className="flex h-5 w-5 items-center justify-center rounded-md border-2 transition-colors" style={{ borderColor: color, background: busy ? color : color + "14" }}>
          {busy && <Check size={12} className="text-black" />}
        </span>
      </button>
      <div className={`min-w-0 flex-1 truncate ${busy ? "line-through" : ""}`}>{t.title}</div>
      <span className="hidden items-center gap-1.5 rounded-full bg-white/[0.05] px-2 py-0.5 text-xs text-mute sm:flex">
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: t.project_color }} />{t.project_name}
      </span>
      {t.revision&&<button disabled={busy} className="text-xs text-accent" onClick={async()=>{const title=window.prompt("Nuovo titolo su TickTick",t.title)?.trim();if(!title||title===t.title)return;setBusy(true);setProblem("");try{await tt.rename(t,title);window.dispatchEvent(new Event("nexus:ticktick-sync"));}catch(e){setProblem((e as Error).message);}finally{setBusy(false);}}}>Rinomina</button>}
      {problem&&<span role="alert">{problem}</span>}
      {lbl && <span className="shrink-0 text-xs font-medium" style={{ color: lbl.color }}>{lbl.text}</span>}
    </div>
  );
}

export function TodayTasks({ tasks }: { tasks: ReturnType<typeof useTasks> }) {
  const { status, data, error, load, setData } = tasks;
  if (!status && !error) return null;
  const list = (data?.tasks ?? []).filter((t) => t.overdue || t.due_date === data?.today);
  const late = list.filter((t) => t.overdue).length;
  return (
    <div className="rounded-2xl border border-line bg-panel p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="font-medium">Task di oggi</div>
        <Link to="/tasks" className="text-sm text-accent">Tutti</Link>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {status && !status.connected && <p className="text-sm text-mute">TickTick non è collegato. <Link to="/tasks" className="text-accent">Collega</Link></p>}
      {data && list.length === 0 && <p className="text-sm text-mute">Niente in scadenza oggi.</p>}
      {late > 0 && <p className="mb-2 text-sm text-red-400">{late} in ritardo</p>}
      <div className="grid gap-2">
        {list.slice(0, 5).map((t) => (
          <TaskRow key={t.id} t={t} onDone={() => tt.complete(t.project_id, t.id).then(() => data && setData({ ...data, tasks: data.tasks.filter((x) => x.id !== t.id) })).catch(load)} />
        ))}
      </div>
    </div>
  );
}

export const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
