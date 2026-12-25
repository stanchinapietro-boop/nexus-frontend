import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Day } from "./daily";

const BASE = import.meta.env.PROD ? "/api" : (import.meta.env.VITE_API_BASE ?? "/api");
type Status = { setup_required: boolean; setup_available: boolean; authenticated: boolean };

async function call<T>(path: string, body?: unknown, signal?:AbortSignal): Promise<T> {
  const res = await fetch(`${BASE}/auth${path}`, {
    method: body === undefined ? "GET" : "POST",
    cache:"no-store",signal,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    let msg = `Errore ${res.status}`;
    try { const j = await res.json(); if (typeof j.detail === "string") msg = j.detail; } catch { /* risposta non JSON */ }
    throw new Error(msg);
  }
  return res.json();
}

const DAY_COPY = "nexus.day-copy";
export const logout = () => {
  localStorage.removeItem(DAY_COPY);
  return call("/logout", {}).catch(() => undefined).finally(() => window.location.reload());
};
export const account = {
  changePassword: (current: string, password: string) => call("/password", { current, password }),
  recoveryCode: (current: string) => call<{ code: string }>("/recovery-code", { current }),
};

const field = "w-full rounded-xl border border-line bg-ink px-4 py-3 text-base outline-none focus:border-accent";

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-full items-center justify-center p-6" style={{ paddingTop: "max(1.5rem, env(safe-area-inset-top))" }}>
      <div className="w-full max-w-sm rounded-2xl border border-line bg-panel p-7 shadow-2xl shadow-black/40">
        <div className="mb-1 text-lg font-semibold tracking-tight">NEXUS <span className="text-accent">LIFE OS</span></div>
        <h1 className="mb-5 text-sm text-mute">{title}</h1>
        {children}
      </div>
    </div>
  );
}

function Recover({ onDone, onBack }: { onDone: () => void; onBack: () => void }) {
  const [code, setCode] = useState(""); const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pw.length < 10) return setErr("La password deve avere almeno 10 caratteri.");
    setBusy(true); setErr("");
    try { await call("/recover", { code, password: pw }); onDone(); }
    catch (x) { setErr(x instanceof Error ? x.message : "Errore"); }
    finally { setBusy(false); }
  }
  return (
    <Shell title="Recupera l’accesso con il codice che hai conservato">
      <form onSubmit={submit} className="grid gap-3">
        <input aria-label="Codice di recupero" autoComplete="off" autoCapitalize="none" className={field} placeholder="Codice di recupero" value={code} onChange={(e) => setCode(e.target.value)} />
        <input aria-label="Nuova password" type="password" autoComplete="new-password" className={field} placeholder="Nuova password (min. 10 caratteri)" value={pw} onChange={(e) => setPw(e.target.value)} />
        <p className="text-sm text-mute">Se non lo hai, usa il SETUP_CODE che si trova nelle variabili del progetto backend su Vercel.</p>
        {err && <p role="alert" className="text-sm text-red-400">{err}</p>}
        <button disabled={busy || code.trim().length < 16 || !pw} className="rounded-xl bg-accent py-3 font-medium text-black disabled:opacity-50">{busy ? "Controllo…" : "Imposta la nuova password"}</button>
        <button type="button" onClick={onBack} className="py-2 text-sm text-mute">Torna all’accesso</button>
      </form>
    </Shell>
  );
}

/** Ultima copia della giornata, in sola lettura, quando il telefono non ha rete. */
function OfflineDay({ onRetry }: { onRetry: () => void }) {
  const day = (() => { try { return JSON.parse(localStorage.getItem(DAY_COPY) ?? "null") as Day | null; } catch { return null; } })();
  if (!day) return null;
  return (
    <div className="mx-auto max-w-md space-y-4 p-6" style={{ paddingTop: "max(1.5rem, env(safe-area-inset-top))" }}>
      <h1 className="text-2xl font-semibold">{new Date(day.day + "T12:00:00").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" })}</h1>
      <p role="status" className="text-sm text-mute">Sei offline. Questa è l’ultima copia salvata sul telefono, in sola lettura.</p>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-panel px-4">{[...day.items, ...day.habits].map((row, i) => <li key={i} className={"flex gap-3 py-3 " + (row.done ? "text-mute line-through" : "")}><span className="w-12 shrink-0 text-mute">{row.time ?? "—"}</span>{row.title}</li>)}</ul>
      {!day.items.length && !day.habits.length && <p className="text-mute">Nessun impegno salvato.</p>}
      <button onClick={onRetry} className="w-full rounded-xl border border-line py-3">Riprova la connessione</button>
    </div>
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const [recovering, setRecovering] = useState(false);
  const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try { await call("/login", { password: pw }); onDone(); }
    catch (x) { setErr(x instanceof Error ? x.message : "Errore"); setPw(""); }
    finally { setBusy(false); }
  }
  return (
    recovering ? <Recover onDone={onDone} onBack={() => setRecovering(false)} /> :
    <Shell title="Inserisci la password per entrare">
      <form onSubmit={submit} className="grid gap-3">
        <label className="sr-only" htmlFor="pw">Password</label>
        <input id="pw" type="password" autoFocus autoComplete="current-password" className={field} placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
        {err && <p className="text-sm text-red-400">{err}</p>}
        <button disabled={busy || !pw} className="rounded-xl bg-accent py-3 font-medium text-black disabled:opacity-50">{busy ? "Controllo…" : "Entra"}</button>
        <button type="button" onClick={() => setRecovering(true)} className="py-2 text-sm text-mute">Password dimenticata</button>
      </form>
    </Shell>
  );
}

function Setup({ available, onDone }: { available: boolean; onDone: () => void }) {
  const [code, setCode] = useState(""); const [pw, setPw] = useState(""); const [pw2, setPw2] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pw.length < 10) return setErr("La password deve avere almeno 10 caratteri.");
    if (pw !== pw2) return setErr("Le due password non coincidono.");
    setBusy(true);
    try { await call("/setup", { code, password: pw }); onDone(); }
    catch (x) { setErr(x instanceof Error ? x.message : "Errore"); }
    finally { setBusy(false); }
  }
  return (
    <Shell title="Prima configurazione: scegli la password di accesso">
      {!available && <p className="mb-3 text-sm text-red-400">Sul server manca SETUP_CODE (almeno 16 caratteri). Aggiungilo nelle variabili d'ambiente e rifai il deploy.</p>}
      <form onSubmit={submit} className="grid gap-3">
        <input type="password" autoComplete="off" className={field} placeholder="Codice di configurazione" value={code} onChange={(e) => setCode(e.target.value)} />
        <input type="password" autoComplete="new-password" className={field} placeholder="Nuova password (min. 10 caratteri)" value={pw} onChange={(e) => setPw(e.target.value)} />
        <input type="password" autoComplete="new-password" className={field} placeholder="Ripeti la password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        {err && <p className="text-sm text-red-400">{err}</p>}
        <button disabled={busy || !code || !pw} className="rounded-xl bg-accent py-3 font-medium text-black disabled:opacity-50">{busy ? "Salvo…" : "Imposta password"}</button>
      </form>
    </Shell>
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [st, setSt] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const pending=useRef<AbortController|null>(null);
  const refresh = useCallback(() => {
    pending.current?.abort();
    const controller=new AbortController();
    pending.current=controller;
    call<Status>("/status",undefined,controller.signal).then(status=>{
      if(!controller.signal.aborted){setSt(status);setError("");}
    }).catch((reason:Error)=>{if(!controller.signal.aborted)setError(reason.message);})
      .finally(()=>{if(pending.current===controller)pending.current=null;});
  }, []);
  useEffect(() => {
    refresh();
    const onUnauthorized = () => {if(!pending.current)refresh();};
    window.addEventListener("nexus:unauthorized", onUnauthorized);
    return () => {window.removeEventListener("nexus:unauthorized", onUnauthorized);pending.current?.abort();};
  }, [refresh]);

  if (!st && error && !navigator.onLine && localStorage.getItem(DAY_COPY)) return <OfflineDay onRetry={refresh} />;
  if (!st)
    return (
      <Shell title={error ? "Il server non risponde" : "Caricamento…"}>
        {error && (<><p className="mb-3 text-sm text-red-400">{error}</p>
          <button onClick={refresh} className="w-full rounded-xl border border-line py-3">Riprova</button></>)}
      </Shell>
    );
  if (st.authenticated) return <>{children}</>;
  return st.setup_required ? <Setup available={st.setup_available} onDone={refresh} /> : <Login onDone={refresh} />;
}
