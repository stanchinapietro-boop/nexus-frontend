import StatRing from "../StatRing";
import ModuleHeader from "../ModuleHeader";
import { useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { BookOpen, Check, ClipboardList, Pencil, Plus, Trash2, GraduationCap, Clock3, CalendarDays, LayoutDashboard, Search, X, Award, Target, BarChart3 } from "lucide-react";
import { academic, type Course, type StudyTask } from "../api";
import Grades from "./academic/Grades";
import Timetable from "./academic/Timetable";
import Subtasks from "./academic/Subtasks";
import TaskBoard from "./academic/TaskBoard";
import StudyTracker from "./academic/StudyTracker";
import Exams from "./academic/Exams";
import Analytics from "./academic/Analytics";
import AcademicNotes from "./academic/AcademicNotes";
import { Flashcards } from "./academic/Knowledge";

const field = "rounded-lg border border-line bg-panel px-3 py-2 text-sm text-white outline-none focus:border-accent";
const kindLabel: Record<string, string> = { homework: "Compito", exam: "Verifica", study: "Studio", review: "Ripasso", oral: "Interrogazione", project: "Progetto", research: "Ricerca", submission: "Consegna", other: "Altro" };
type Section = "overview" | "myday" | "timeline" | "matrix" | "timetable" | "agenda" | "activities" | "exams" | "courses" | "grades" | "study" | "analytics" | "notes" | "summaries" | "flashcards";

export default function Academic() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loaded,setLoaded]=useState(false);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [courseName, setCourseName] = useState("");
  const [teacher, setTeacher] = useState("");
  const [courseColor, setCourseColor] = useState("#ff6a1a");
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<StudyTask["kind"]>("homework");
  const [date, setDate] = useState("");
  const [courseId, setCourseId] = useState("");
  const [error, setError] = useState("");
  const [params, setParams] = useSearchParams();
  const selected = params.get("sezione");
  const sections: Section[] = ["overview", "myday", "timeline", "matrix", "timetable", "agenda", "activities", "exams", "courses", "grades", "study", "analytics", "notes", "summaries", "flashcards"];
  const section = sections.find(item => item === selected) ?? "overview";
  const setSection = (next: Section) => setParams({ sezione: next });
  const [query, setQuery] = useState("");
  const [showDone, setShowDone] = useState(false);
  const refresh = async () => { const [c, t] = await Promise.all([academic.courses(), academic.tasks()]); setCourses(c); setTasks(t); setLoaded(true); };
  useEffect(() => { refresh().catch(() => setError("Impossibile caricare Academic. Verifica che il server sia avviato.")); }, []);
  const run = async (action: () => Promise<unknown>) => { setError(""); try { await action(); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Operazione non riuscita"); } };
  const addCourse = async (e: React.FormEvent) => { e.preventDefault(); if (!courseName.trim()) return; await run(async () => { await academic.addCourse({ name: courseName.trim(), teacher: teacher.trim(), color: courseColor }); setCourseName(""); setTeacher(""); }); };
  const addTask = async (e: React.FormEvent) => { e.preventDefault(); if (!title.trim()) return; await run(async () => { await academic.addTask({ title: title.trim(), kind, due_date: date || null, course_id: courseId ? Number(courseId) : null }); setTitle(""); setDate(""); }); };
  const editTask = (t: StudyTask) => { const next = window.prompt("Modifica il titolo dell’attività", t.title); if (next?.trim() && next.trim() !== t.title) void run(() => academic.updateTask(t.id, { title: next.trim(), kind: t.kind, due_date: t.due_date, course_id: t.course_id, description:t.description, important:t.important, urgent:t.urgent, priority:t.priority, status:t.status, estimated_minutes:t.estimated_minutes, notes:t.notes })); };
  const editCourse = (c: Course) => { const name = window.prompt("Nome del corso", c.name); if (!name?.trim()) return; const nextTeacher = window.prompt("Docente", c.teacher); if (nextTeacher === null) return; void run(() => academic.updateCourse(c.id, { name: name.trim(), teacher: nextTeacher.trim(), color: c.color })); };
  const pending = tasks.filter(t => !t.done && t.status!=="cancelled" && t.status!=="done").length;
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = tasks.filter(t => !t.done && t.due_date && t.due_date >= today).length;
  const overdue = tasks.filter(t => !t.done && t.due_date && t.due_date < today).length;
  const exams = tasks.filter(t => t.kind === "exam");
  const visibleTasks = tasks.filter(t => {
    if (section === "exams" && t.kind !== "exam") return false;
    if (!showDone && t.done) return false;
    return `${t.title} ${t.course_name}`.toLocaleLowerCase().includes(query.toLocaleLowerCase());
  });
  const groups: { id: string; label: string; icon: typeof BookOpen; items: { id: Section; label: string }[] }[] = [
    { id: "oggi", label: "Oggi", icon: CalendarDays, items: [
      { id: "overview", label: "Panoramica" }, { id: "myday", label: "Il mio giorno" }, { id: "agenda", label: "Agenda" }] },
    { id: "studio", label: "Studio", icon: ClipboardList, items: [
      { id: "activities", label: "Attività" }, { id: "timeline", label: "Scadenze" }, { id: "matrix", label: "Priorità" }, { id: "study", label: "Tempo di studio" }] },
    { id: "scuola", label: "Scuola", icon: GraduationCap, items: [
      { id: "timetable", label: "Orario" }, { id: "courses", label: "Corsi" }, { id: "grades", label: "Voti" }, { id: "exams", label: "Verifiche" }] },
    { id: "sapere", label: "Sapere", icon: BookOpen, items: [
      { id: "notes", label: "Appunti" }, { id: "summaries", label: "Riassunti" }, { id: "flashcards", label: "Flashcard" }, { id: "analytics", label: "Statistiche" }] },
  ];
  const currentGroup = groups.find(g => g.items.some(i => i.id === section)) ?? groups[0];
  const changeQuadrant = (task: StudyTask, quadrant: number) => void run(() => academic.updateTask(task.id, { title: task.title, kind: task.kind, due_date: task.due_date, course_id: task.course_id, description: task.description, priority: task.priority, status: task.status, estimated_minutes: task.estimated_minutes, notes: task.notes, important: quadrant === 1 || quadrant === 2, urgent: quadrant === 1 || quadrant === 3 }));
  const quadrants = [{ id: 1, title: "Q1 · Fai subito", color: "border-red-500/40", tasks: tasks.filter(t => t.important && t.urgent) }, { id: 2, title: "Q2 · Pianifica", color: "border-orange-500/40", tasks: tasks.filter(t => t.important && !t.urgent) }, { id: 3, title: "Q3 · Gestisci", color: "border-yellow-500/40", tasks: tasks.filter(t => !t.important && t.urgent) }, { id: 4, title: "Q4 · Riduci", color: "border-line", tasks: tasks.filter(t => !t.important && !t.urgent) }];
  return <div className="mx-auto max-w-[920px] space-y-4 pb-8">
    <ModuleHeader icon={GraduationCap} eyebrow="Il tuo spazio di studio" title="Academic"
      description="Lezioni, compiti e verifiche, organizzati con il tuo metodo."
      metrics={[{label:"Da completare",value:loaded?pending:null},{label:"Corsi attivi",value:loaded?courses.length:null}]}/>
    {error && <p role="alert" className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
    <nav aria-label="Sezioni Academic" className="module-section-nav mb-5">
      <div className="section-segments">
        {groups.map(g => { const active = g.id === currentGroup.id; const Icon = g.icon;
          return <button key={g.id} aria-current={active ? "true" : undefined} onClick={() => { if (!active) setSection(g.items[0].id); }}
            className={`flex items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-sm transition ${active ? "bg-accent/15 text-accent" : "text-mute hover:bg-raised hover:text-white"}`}>
            <Icon size={16} /><span>{g.label}</span></button>; })}
      </div>
      <div className="section-pills">
        {currentGroup.items.map(i => <button key={i.id} aria-current={section === i.id ? "page" : undefined} onClick={() => setSection(i.id)}
          className={`rounded-full px-3 py-1.5 text-xs transition ${section === i.id ? "bg-accent font-medium text-black" : "text-mute hover:bg-raised hover:text-white"}`}>{i.label}</button>)}
      </div>
    </nav>
    {section === "timetable" && <Timetable courses={courses} />}
    {section === "grades" && <Grades courses={courses} />}
    {section === "activities" && <TaskBoard courses={courses} />}
    {section === "study" && <StudyTracker courses={courses} />}
    {section === "exams" && <Exams courses={courses} />}
    {section === "analytics" && <Analytics courses={courses} />}
    {(section === "notes" || section === "summaries") && <AcademicNotes key={section} courses={courses} summaries={section==="summaries"}/>}
    {section === "flashcards" && <Flashcards courses={courses} />}
    {section === "myday" && <section className="space-y-4"><header className="rounded-2xl border border-line bg-panel p-5"><p className="text-xs uppercase tracking-wider text-accent">Oggi</p><h2 className="mt-1 text-2xl font-semibold">{new Date().toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"})}</h2><p className="mt-2 text-sm text-mute">{tasks.filter(t=>!t.done&&t.due_date===today).reduce((n,t)=>n+t.estimated_minutes,0)} minuti stimati · {tasks.filter(t=>!t.done&&t.due_date===today).length} attività in scadenza</p></header>{["in_progress","todo","done"].map(status=>{const items=tasks.filter(t=>t.status===status&&(t.due_date===today||(status==="in_progress"&&!t.due_date)));return <div key={status} className="rounded-xl border border-line bg-panel p-4"><h3 className="mb-2 font-medium">{{in_progress:"In corso",todo:"Da completare",done:"Completate"}[status]}</h3>{items.length===0?<p className="text-sm text-mute">Nessuna attività</p>:items.map(t=><div key={t.id} className="flex items-center gap-3 border-t border-line py-3"><button onClick={()=>void run(()=>academic.toggleTask(t.id))} aria-label="Completa" className="text-accent"><Check size={16}/></button><div className="flex-1"><p className="text-sm">{t.title}</p><p className="text-xs text-mute">{t.course_name} · {t.estimated_minutes} min · Priorità {t.priority}</p></div></div>)}</div>})}</section>}
    {section === "agenda" && <section className="mt-5 rounded-2xl border border-line bg-panel p-5"><h2 className="mb-3 font-semibold">Sottoattività</h2>{tasks.length===0?<p className="text-sm text-mute">Crea un’attività per suddividerla in passi.</p>:<div className="divide-y divide-line">{tasks.map(task=><div key={task.id} className="py-2"><p className="text-sm font-medium">{task.title}</p><Subtasks taskId={task.id} total={task.subtasks_total} done={task.subtasks_done} onChange={()=>void refresh()}/></div>)}</div>}</section>}
    {section === "timeline" && <div className="space-y-3">{tasks.filter(t=>t.due_date).sort((a,b)=>(a.due_date||"").localeCompare(b.due_date||"")).map(t=><article key={t.id} className="flex items-center gap-4 rounded-xl border border-line bg-panel p-4"><div className="w-24 shrink-0 text-xs text-mute">{new Date(`${t.due_date}T12:00:00`).toLocaleDateString("it-IT",{weekday:"short",day:"numeric",month:"short"})}</div><span className="h-9 w-1 rounded-full" style={{background:courses.find(c=>c.id===t.course_id)?.color||"#ff6a1a"}}/><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{t.title}</p><p className="mt-1 text-xs text-mute">{kindLabel[t.kind]} · {t.course_name} · {t.status}</p></div><button aria-label="Completa attività" onClick={()=>void run(()=>academic.toggleTask(t.id))} className="rounded-lg border border-line p-2 text-accent"><Check size={15}/></button></article>)}{tasks.every(t=>!t.due_date)&&<p className="rounded-xl border border-line bg-panel p-8 text-center text-sm text-mute">Nessuna attività con scadenza: aggiungine una dall’Agenda.</p>}</div>}
    {section === "matrix" && <div className="grid gap-3 md:grid-cols-2">{quadrants.map(q=><section key={q.id} className={`min-h-52 rounded-2xl border ${q.color} bg-panel p-4`}><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">{q.title}</h2><span className="text-xs text-mute">{q.tasks.length}</span></div>{q.tasks.length===0?<p className="text-xs text-mute">Quadrante vuoto</p>:<div className="space-y-2">{q.tasks.map(t=><div key={t.id} className="flex items-center gap-2 rounded-lg border border-line p-2"><button onClick={()=>void run(()=>academic.toggleTask(t.id))} aria-label="Completa" className="text-mute hover:text-emerald-400"><Check size={15}/></button><div className="min-w-0 flex-1"><p className="truncate text-sm">{t.title}</p><p className="text-xs text-mute">{t.course_name}{t.due_date?` · ${new Date(`${t.due_date}T12:00:00`).toLocaleDateString("it-IT")}`:""}</p></div><select aria-label="Sposta quadrante" className="max-w-20 bg-transparent text-xs text-mute" value={q.id} onChange={e=>changeQuadrant(t,Number(e.target.value))}><option value={1}>Q1</option><option value={2}>Q2</option><option value={3}>Q3</option><option value={4}>Q4</option></select></div>)}</div>}</section>)}</div>}
    {section === "courses" && <div className="grid gap-5 lg:grid-cols-[.8fr_1.2fr]"><form onSubmit={addCourse} className="h-fit rounded-2xl border border-line bg-panel p-5"><h2 className="mb-4 flex items-center gap-2 font-semibold"><BookOpen size={18} className="text-accent"/> Nuovo corso</h2><div className="grid gap-3"><input className={field} placeholder="Nome materia" value={courseName} onChange={e=>setCourseName(e.target.value)} required/><input className={field} placeholder="Docente (facoltativo)" value={teacher} onChange={e=>setTeacher(e.target.value)}/><label className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm text-mute">Colore del corso<input aria-label="Colore del corso" type="color" value={courseColor} onChange={e=>setCourseColor(e.target.value)} className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent"/></label><button className="rounded-lg border border-line px-4 py-2.5 text-sm hover:bg-raised">Aggiungi corso</button></div></form><div className="grid content-start gap-2 sm:grid-cols-2">{courses.length===0?<p className="text-sm text-mute">Ancora nessun corso inserito.</p>:courses.map(c=><div key={c.id} className="flex items-center gap-3 rounded-xl border border-line bg-panel p-4"><span className="h-4 w-4 rounded-full" style={{background:c.color}}/><div className="min-w-0 flex-1"><p className="truncate font-medium">{c.name}</p><p className="text-xs text-mute">{c.teacher||"Docente non indicato"} · {c.task_count} attività aperte</p></div><button aria-label={`Modifica ${c.name}`} onClick={()=>editCourse(c)} className="text-mute hover:text-accent"><Pencil size={14}/></button><button aria-label={`Elimina ${c.name}`} onClick={()=>void run(()=>academic.deleteCourse(c.id))} className="text-mute hover:text-red-400"><Trash2 size={15}/></button></div>)}</div></div>}
    {!["timetable", "grades", "courses"].includes(section) && <>
    {section === "overview" && <div className="command-stats academic-summary mb-5">
      {([{label:"Attività aperte",value:pending,hint:"Apri agenda →",color:"text-accent"},
        {label:"Scadenze future",value:upcoming,hint:"Da pianificare",color:"text-amber-300"},
        {label:"In ritardo",value:overdue,hint:"Da recuperare",color:"text-red-400"}]).map(stat=>
          <button key={stat.label} className="command-stat bg-panel" onClick={()=>setSection("agenda")}>
            <small>{stat.label}</small><strong>{loaded?stat.value:"—"}</strong>
            <StatRing value={loaded?stat.value:null} total={tasks.length}/>
            <span className={"text-xs "+stat.color}>{stat.hint}</span></button>)}</div>}
    <div className={`grid gap-5 ${section === "courses" ? "lg:grid-cols-2" : "lg:grid-cols-[1fr_1.4fr]"}`}>
      <section className="flex flex-col gap-5">
        {section !== "courses" && <form onSubmit={addTask} className="rounded-2xl border border-line bg-panel p-5 shadow-lg shadow-black/10"><h2 className="mb-4 flex items-center gap-2 font-semibold"><ClipboardList size={18} className="text-accent"/> {section === "exams" ? "Pianifica verifica" : "Nuova attività"}</h2><div className="grid gap-3"><input className={field} placeholder={section === "exams" ? "Materia o argomento della verifica" : "Es. Ripassare capitolo 4"} value={title} onChange={e=>setTitle(e.target.value)} required/><div className="grid grid-cols-2 gap-3"><select className={field} value={kind} onChange={e=>setKind(e.target.value as StudyTask["kind"])}><option value="homework">Compito</option><option value="exam">Verifica</option><option value="study">Studio</option></select><input aria-label="Scadenza" className={field} type="date" value={date} onChange={e=>setDate(e.target.value)}/></div><select className={field} value={courseId} onChange={e=>setCourseId(e.target.value)}><option value="">Senza corso</option>{courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><button className="flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 font-medium text-black transition hover:brightness-110"><Plus size={17}/> Aggiungi attività</button></div></form>}
        <form onSubmit={addCourse} className={`rounded-2xl border border-line bg-panel p-5 shadow-lg shadow-black/10 ${courses.length === 0 ? "order-first" : ""}`}><h2 className="mb-4 flex items-center gap-2 font-semibold"><BookOpen size={18} className="text-accent"/> Nuovo corso</h2><div className="grid gap-3"><input className={field} placeholder="Nome materia" value={courseName} onChange={e=>setCourseName(e.target.value)} required/><input className={field} placeholder="Docente (facoltativo)" value={teacher} onChange={e=>setTeacher(e.target.value)}/><label className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm text-mute">Colore del corso<input aria-label="Colore del corso" type="color" value={courseColor} onChange={e=>setCourseColor(e.target.value)} className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent"/></label><button className="rounded-lg border border-line px-4 py-2.5 text-sm transition hover:bg-raised">Aggiungi corso</button></div></form>
      </section>
      <section className="space-y-5">{section !== "courses" && <div className="rounded-2xl border border-line bg-panel p-5 shadow-lg shadow-black/10"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">{section === "exams" ? "Verifiche in programma" : section === "agenda" ? "Agenda delle attività" : "Prossime attività"}</h2><p className="mt-1 text-xs text-mute">{visibleTasks.length} elementi mostrati</p></div><div className="flex gap-2"><label className="flex items-center gap-2 rounded-lg border border-line px-2.5"><Search size={14} className="text-mute"/><input aria-label="Cerca attività" className="w-28 bg-transparent py-2 text-xs outline-none sm:w-40" placeholder="Cerca..." value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button onClick={()=>setQuery("")} aria-label="Pulisci ricerca"><X size={13}/></button>}</label><button onClick={()=>setShowDone(!showDone)} className={`rounded-lg border px-2.5 text-xs ${showDone?"border-accent/50 text-accent":"border-line text-mute"}`}>{showDone?"Nascondi completate":"Mostra completate"}</button></div></div>{visibleTasks.length === 0 ? <p className="py-8 text-center text-sm text-mute">{section === "exams" ? "Nessuna verifica pianificata." : "Nessuna attività trovata."}</p> : <div className="space-y-2">{visibleTasks.map(t=><div key={t.id} className={`flex items-center gap-3 rounded-xl border border-line p-3 transition hover:border-white/15 ${t.done?"opacity-55":""}`}><button aria-label={t.done?"Segna da fare":"Completa"} onClick={()=>void run(()=>academic.toggleTask(t.id))} className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border ${t.done?"border-emerald-500 bg-emerald-500/15 text-emerald-400":"border-line text-accent hover:border-accent"}`}>{t.done&&<Check size={16}/>}</button><div className="min-w-0 flex-1"><p className={`truncate text-sm font-medium ${t.done?"line-through":""}`}>{t.title}</p><p className="mt-1 flex items-center gap-1.5 text-xs text-mute"><span>{kindLabel[t.kind]}</span><span>·</span><span>{t.course_name}</span>{t.due_date&&<><span>·</span><Clock3 size={12}/><span>{new Date(`${t.due_date}T12:00:00`).toLocaleDateString("it-IT")}</span></>}</p></div><button aria-label="Modifica attività" onClick={()=>editTask(t)} className="rounded-md p-1.5 text-mute hover:bg-raised hover:text-accent"><Pencil size={15}/></button><button aria-label="Elimina attività" onClick={()=>void run(()=>academic.deleteTask(t.id))} className="rounded-md p-1.5 text-mute hover:bg-red-500/10 hover:text-red-400"><Trash2 size={16}/></button></div>)}</div>}</div>}
      <div className="rounded-xl border border-line bg-panel p-5"><h2 className="mb-4 font-semibold">I miei corsi</h2>{courses.length===0?<p className="py-4 text-sm text-mute">Aggiungi le materie che stai seguendo.</p>:<div className="grid gap-2 sm:grid-cols-2">{courses.map(c=><div key={c.id} className="flex items-center gap-3 rounded-lg border border-line p-3"><span className="h-3 w-3 rounded-full" style={{background:c.color}}/><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{c.name}</p><p className="text-xs text-mute">{c.teacher||"Corso"} · {c.task_count} da fare</p></div><button aria-label={`Modifica ${c.name}`} onClick={()=>editCourse(c)} className="text-mute hover:text-accent"><Pencil size={14}/></button><button aria-label={`Elimina ${c.name}`} onClick={()=>void run(()=>academic.deleteCourse(c.id))} className="text-mute hover:text-red-400"><Trash2 size={15}/></button></div>)}</div>}</div></section>
    </div></>}
  </div>;
}
