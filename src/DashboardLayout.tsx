import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, GripVertical, SlidersHorizontal } from "lucide-react";
import {addWidget, duplicateWidget, type DashboardLayout} from "./dashboardWidgets";
import {allWidgets,widgetFormats,type WidgetFormat} from "./prefs";
import {type WidgetOptions} from "./widgetOptions";
import {recordKinds} from "./pageLayouts";
import {financeLabels} from "./pages/DashboardChart";
import { ResizableWidget } from "./ResizableWidget";
import { parseFreeSize, type FreeSize } from "./widgetSizing";
import {followComputer,gridPatch,hasPhoneLayout,readGrid,useGridSlot,type GridSlot} from "./gridSlots";
import { defaultWide, defaultWidgets, prototypeGrid, starterWidgets, prefsSaved, setPrefs, usePrefs, widgetLimit, widgetNames, widgetType, type WidgetId, type WidgetInstance } from "./prefs";

const control = "inline-flex min-h-10 items-center justify-center rounded-lg border border-line px-3 text-sm hover:bg-raised disabled:opacity-40";
const catalog: Record<WidgetId, [string, string]> = {
  tasks:["Produttività","Attività di oggi dalla connessione TickTick."],
  focus:["Produttività","Priorità salvate e riepilogo settimanale del Planner."],
  school:["Academic","Scadenze di attività ed esami nei prossimi sette giorni."],
  capture:["Personale","Acquisizione di una nuova voce nella Inbox."],
  notes:["Second Brain","Ultime note salvate con collegamenti ai record."],
  history:["Sistema","Attività recenti registrate nei moduli."],
  chart:["Analytics","Andamento giornaliero di note, eventi e progetti."],
  modules:["Finanza e Academic","Saldo, uscite del mese e attività scolastiche aperte."],
  projects:["Progetti","Stato, avanzamento e traguardi dei progetti."],
  timeline:["Calendario e Academic","Eventi e scadenze del giorno, con accesso ai record."],
  upcoming:["Calendario","Appuntamenti in corso o futuri."],
  ai:["AI","Configurazione del provider e accesso al piano del giorno."],
  insights:["Academic","Attività in scadenza oggi e avanzamento settimanale."],
  clock:["Tempo","Ora e data nel fuso del workspace."],exams:["Academic","Prossimi esami aperti in ordine di data."],
  balance:["Finanza","Saldo complessivo dei conti registrati."],income:["Finanza","Entrate registrate nel mese corrente."],
  spending:["Finanza","Uscite del mese raggruppate per categoria."],goals:["Personale","Obiettivi attivi e progressi registrati."],
  habits:["Produttività","Abitudini previste oggi e completamenti."],deadlines:["Academic","Prossime attività scolastiche aperte."],
  health:["Salute","Ultime sessioni di allenamento completate."],
  training:["Salute","Minuti, intensità dichiarata e confronto con la settimana precedente."],
  volley:["Sport","Volume delle sessioni di pallavolo completate negli ultimi sette giorni."],
  courses:["Academic","Materie registrate con i rispettivi docenti."],grades:["Academic","Voti registrati in ordine di data."],
  study:["Academic","Durata e data delle sessioni di studio."],savings:["Finanza","Importi accantonati rispetto agli obiettivi."],
  notices:["Sistema","Le ultime 50 notifiche del centro NEXUS, filtrabili per titolo."],
  expenses:["Finanza","Totale delle uscite registrate nel mese del workspace."],countdown:["Tempo","Tempo mancante al prossimo evento del calendario."],
  averages:["Academic","Media ponderata dei voti per ciascuna materia."],lessons:["Academic","Lezioni dell’orario settimanale con aula."],
  budgets:["Finanza","Spesa del mese rispetto al limite di ogni categoria."],recurring:["Finanza","Entrate e uscite ricorrenti attive in ordine di data."],
  inbox:["Personale","Voci della Inbox ancora da elaborare."],
  nextvolley:["Sport","Sessioni di pallavolo in programma."],recentvolley:["Sport","Ultime sessioni di pallavolo completate."],
  volleyskills:["Sport","Percentuale di riuscite per fondamentale negli ultimi 30 giorni."],
  runs:["Sistema","Esito degli ultimi promemoria automatici."],
  accounts:["Finanza","Saldo attuale di ciascun conto."],cashflow:["Finanza","Saldo, entrate o uscite giornaliere fino a un anno."],
  written:["Academic","Verifiche scritte ancora da sostenere."],oral:["Academic","Interrogazioni ancora da sostenere."],
  homework:["Academic","Compiti aperti in ordine di scadenza."],
  pending:["Produttività","Attività scolastiche aperte, filtrabili per urgenza, importanza o priorità."],
  overdue:["Produttività","Attività aperte con scadenza trascorsa."],completed:["Produttività","Attività scolastiche completate."],
  matrix:["Produttività","Attività aperte divise per importanza e urgenza."],score:["Produttività","Quota di attività scolastiche completate."],
  milestones:["Progetti","Traguardi indicati nei progetti in corso."],projectdates:["Progetti","Progetti in corso in ordine di scadenza."],
  progress:["Progetti","Percentuale di avanzamento dei progetti in corso."],
  quick:["Personale","Collegamenti alle azioni scelte per il workspace."],calendar:["Calendario","Mese corrente con eventi e scadenze."],
};

const listWidgets:WidgetId[]=["notes","projects","upcoming",...recordKinds,"goals","habits","health","accounts","written","oral",
  "homework","pending","overdue","completed","milestones","projectdates","progress"];
type Layout = DashboardLayout;
type GridProps = {layout:Layout; move?:(id:WidgetInstance,target:WidgetInstance)=>void; resize?:(id:WidgetInstance,size:FreeSize)=>void};
export function DashboardControls({ available = allWidgets, grid, slot:requested }: { available?: WidgetId[]; grid?:(props:GridProps)=>ReactNode; slot?:GridSlot }) {
  const prefs = usePrefs();
  // Keep the edited layout when a phone rotates across the breakpoint.
  const current = useGridSlot(false);
  const [opened] = useState(requested ?? current);
  const slot = requested ?? opened;
  const phone = slot==="mobile" || slot==="commandMobile";
  const saved:Layout = readGrid(prefs,slot);

  const [draft, setDraft] = useState<Layout | null>(null);
  const [past,setPast] = useState<Layout[]>([]);
  const [future,setFuture] = useState<Layout[]>([]);
  const [search,setSearch] = useState("");
  const [baseline, setBaseline] = useState("");
  const [dragging, setDragging] = useState<WidgetInstance | null>(null);
  const layout = draft ?? saved;
  const order = layout.dashboardOrder.filter(key => available.includes(widgetType(key)));
  const matches = available.filter(id=>[widgetNames[id],...catalog[id]].join(" ").toLocaleLowerCase("it")
    .includes(search.trim().toLocaleLowerCase("it")));
  const conflict = draft !== null && baseline !== JSON.stringify(saved);
  function edit(patch: Partial<Layout>) {
    if (!draft) setBaseline(JSON.stringify(saved));
    setPast(steps=>[...steps.slice(-29),layout]);
    setFuture([]);
    setDraft({ ...layout, ...patch });
  }
  function closeDraft() { setDraft(null); setPast([]); setFuture([]); }
  function undo() {
    if (!past.length) return;
    setDraft(past[past.length-1]); setPast(past.slice(0,-1)); setFuture([...future,layout]);
  }
  function redo() {
    if (!future.length) return;
    setDraft(future[future.length-1]); setFuture(future.slice(0,-1)); setPast([...past,layout]);
  }
  function move(id: WidgetInstance, target: WidgetInstance) {
    if (id === target || !order.includes(id) || !order.includes(target)) return;
    const reordered = [...order];
    reordered.splice(order.indexOf(id), 1);
    reordered.splice(order.indexOf(target), 0, id);
    let position = 0;
    edit({ dashboardOrder: layout.dashboardOrder.map(key => available.includes(widgetType(key)) ? reordered[position++] : key) });
  }
  function removeCopy(id: WidgetInstance) {
    const sizes={...layout.dashboardSizes};delete sizes[id];
    const widgetSettings={...layout.widgetSettings};delete widgetSettings[id];
    edit({
      widgetSettings, dashboardSizes:sizes,
      dashboardOrder: layout.dashboardOrder.filter(k => k !== id),
      dashboardHidden: layout.dashboardHidden.filter(k => k !== id),
      dashboardWide: layout.dashboardWide.filter(k => k !== id),
    });
  }
  return <div className="space-y-3">
    <details className="rounded-xl border border-line bg-panel p-3"><summary className="cursor-pointer font-medium">Aggiungi widget</summary>
      <label className="my-3 block text-sm">Cerca nella libreria<input className="mt-1 block w-full rounded-lg border border-line bg-ink p-2"
        type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      {!matches.length && <p role="status" className="text-sm text-mute">Nessun widget corrispondente.</p>}
      <ul className="grid gap-2 sm:grid-cols-2">{matches.map(id=>{
        const hidden=order.find(key=>widgetType(key)===id && layout.dashboardHidden.includes(key));
        const count=order.filter(key=>widgetType(key)===id && !layout.dashboardHidden.includes(key)).length;
        return <li key={id} className="flex flex-col items-start gap-1 rounded-lg border border-line bg-raised p-3">
          <span className="text-xs text-mute">{catalog[id][0]}</span><strong>{widgetNames[id]}</strong>
          <p className="mb-2 grow text-sm text-mute">{catalog[id][1]}</p>
          <span role="status" className="text-xs text-mute">Nel layout: {count}</span>
          <button className={control} disabled={!hidden && layout.dashboardOrder.length>=widgetLimit}
            onClick={()=>{const patch=addWidget(layout,id);if(patch)edit(patch);}}
            aria-label={"Aggiungi alla dashboard "+widgetNames[id]}>{hidden ? "Mostra widget" : order.includes(id) ? "Aggiungi copia" : "Aggiungi widget"}</button>
      </li>;
      })}</ul>
    </details>
    <p className="text-sm text-mute">{phone ? "Stai modificando il layout per telefono. Quello del computer resta invariato." : "Scegli visibilità, ordine e formato. Il telefono segue questo layout finché non lo personalizzi da lì."}</p>
    {hasPhoneLayout(prefs,slot) && !draft && <button className={control} onClick={()=>setPrefs(followComputer(prefs,slot))}>Usa il layout del computer</button>}
    <ul className="divide-y divide-line">{order.map((id, index) => {
      const visible = !layout.dashboardHidden.includes(id);
      const wide = layout.dashboardWide.includes(id);
      const type = widgetType(id);
      const name = widgetNames[type] + (id === type ? "" : " · copia " + id.split("~")[1]);
      const options=layout.widgetSettings[id]??{};
      function configure(patch:WidgetOptions) {
        edit({widgetSettings:{...layout.widgetSettings,[id]:{...options,...patch}}});
      }
      return <li key={id} className="flex flex-wrap items-center gap-2 py-2" onDragOver={e => { if (dragging) e.preventDefault(); }}
        onDrop={e => { e.preventDefault(); if (dragging) move(dragging, id); setDragging(null); }}>
        <span draggable title={"Trascina " + name} className="cursor-grab p-2 text-mute" onDragStart={e => { e.dataTransfer.setData("text/plain", id); setDragging(id); }} onDragEnd={() => setDragging(null)}><GripVertical size={16}/></span>
        <label className="flex min-h-11 min-w-36 flex-1 items-center gap-2"><input type="checkbox" checked={visible}
          onChange={() => edit({ dashboardHidden: visible ? [...layout.dashboardHidden, id] : layout.dashboardHidden.filter(key => key !== id) })} />{name}</label>
        <select aria-label={"Formato per "+name} className={control+" bg-ink"} value={layout.dashboardSizes[id] ?? (wide?"full":"2x1")}
          onChange={e=>{const size=e.target.value as WidgetFormat;const rest=layout.dashboardWide.filter(key=>key!==id);
            edit({dashboardSizes:{...layout.dashboardSizes,[id]:size},dashboardWide:size==="full"||size==="4x1"?[...rest,id]:rest});}}>
          {parseFreeSize(layout.dashboardSizes[id]) && <option value={layout.dashboardSizes[id]}>Personalizzato</option>}
          {Object.entries(widgetFormats).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>
        <button className={control} aria-label={"Duplica " + name} disabled={layout.dashboardOrder.length >= widgetLimit}
          onClick={()=>{const patch=duplicateWidget(layout,id);if(patch)edit(patch);}}>Duplica</button>
        {(id !== type || !defaultWidgets.includes(type)) && <button className={control} aria-label={"Rimuovi " + name} onClick={() => removeCopy(id)}>Rimuovi</button>}
        <button className={control} aria-label={"Sposta su " + name} disabled={index === 0} onClick={() => move(id, order[index - 1])}><ArrowUp size={16}/></button>
        <button className={control} aria-label={"Sposta giù " + name} disabled={index === order.length - 1} onClick={() => move(id, order[index + 1])}><ArrowDown size={16}/></button>
          <details className="w-full"><summary className="cursor-pointer text-sm text-accent">Configura {name}</summary>
          <div className="my-2 grid gap-2 sm:grid-cols-2">
            <label>Titolo personalizzato<input className={control+" block w-full bg-ink"} maxLength={80} value={options.title??""} onChange={e=>configure({title:e.target.value})}/></label>
            <label>Sottotitolo<input className={control+" block w-full bg-ink"} maxLength={100} value={options.subtitle??""} onChange={e=>configure({subtitle:e.target.value})}/></label>
            <label>Colore scheda<input type="color" className="block" value={options.color??prefs.accent} onChange={e=>configure({color:e.target.value})}/></label>
            {type==="pending" && <label>Attività mostrate<select className={control+" block bg-ink"} value={options.taskFilter??"all"}
              onChange={e=>configure({taskFilter:e.target.value as WidgetOptions["taskFilter"]})}>
              <option value="all">Tutte</option><option value="urgent">Urgenti</option><option value="important">Importanti</option>
              <option value="today">In scadenza oggi</option><option value="high">Priorità alta</option></select></label>}
            {type==="cashflow" && <>
              <label>Valore del grafico<select className={control+" block bg-ink"} value={options.financeMetric??"balance_cents"}
                onChange={e=>configure({financeMetric:e.target.value as WidgetOptions["financeMetric"]})}>
                {Object.entries(financeLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
              <label>Periodo finanziario<select className={control+" block bg-ink"} value={options.financeDays??30}
                onChange={e=>configure({financeDays:Number(e.target.value) as WidgetOptions["financeDays"]})}>
                {[7,30,90,365].map(n=><option key={n} value={n}>{n} giorni</option>)}</select></label>
            </>}
            {type==="chart" && <>
              <label>Fonte del grafico<select className={control+" block bg-ink"} value={options.dataSource??"notes"}
                onChange={e=>configure({dataSource:e.target.value as WidgetOptions["dataSource"]})}>
                <option value="notes">Note create</option><option value="events">Eventi in calendario</option><option value="projects">Ultima modifica dei progetti</option></select></label>
            </>}
            {(type==="chart" || type==="cashflow") && <>
              <label>Tipo di grafico<select className={control+" block bg-ink"} value={options.chartStyle??(type==="cashflow"?"line":"bars")}
                onChange={e=>configure({chartStyle:e.target.value as WidgetOptions["chartStyle"]})}>
                <option value="bars">Barre</option><option value="line">Linea</option><option value="table">Tabella</option></select></label>
              {type==="chart" && <label>Giorni visualizzati<select className={control+" block bg-ink"} value={options.chartDays??7}
                onChange={e=>configure({chartDays:Number(e.target.value) as WidgetOptions["chartDays"]})}>
                {[7,14,30].map(n=><option key={n}>{n}</option>)}</select></label>}
              <label>Aggiornamento del grafico<select className={control+" block bg-ink"} value={options.refreshSeconds??0}
                onChange={e=>configure({refreshSeconds:Number(e.target.value) as WidgetOptions["refreshSeconds"]})}>
                <option value={0}>All’apertura e alla sincronizzazione</option>{[60,300,900].map(n=><option key={n} value={n}>Ogni {n/60} min</option>)}</select></label>
            </>}
            {listWidgets.includes(type) && <>
              <label>Filtra per titolo<input className={control+" block w-full bg-ink"} maxLength={100} value={options.query??""} onChange={e=>configure({query:e.target.value})}/></label>
              <label>Ordina elementi<select className={control+" block bg-ink"} value={options.order??"source"} onChange={e=>configure({order:e.target.value as WidgetOptions["order"]})}>
                <option value="source">Ordine del modulo</option><option value="title">Titolo A–Z</option><option value="reverse">Ordine inverso</option></select></label>
              <label>Elementi visibili<input className={control+" block bg-ink"} type="number" min={1} max={50} value={options.limit??(type==="notes"||type==="projects"?4:type==="habits"?50:5)}
                onChange={e=>{const n=e.target.valueAsNumber;if(Number.isInteger(n)&&n>=1&&n<=50)configure({limit:n});}}/></label>
            </>}
            <button className={control} onClick={()=>{const settings={...layout.widgetSettings};delete settings[id];edit({widgetSettings:settings});}}>Ripristina scheda</button>
          </div>
        </details>
      </li>;
    })}</ul>
    <button className={control} onClick={() => edit(slot==="desktop"||slot==="mobile" ? prototypeGrid() : { dashboardOrder: starterWidgets, dashboardHidden: [], dashboardWide: defaultWide, dashboardSizes:{},widgetSettings:{} })}>Ripristina layout</button>
    {draft && <div className="flex flex-wrap gap-2">
      <button className={control} disabled={!past.length || conflict} onClick={undo}>Annulla ultimo passo</button>
      <button className={control} disabled={!future.length || conflict} onClick={redo}>Ripeti ultimo passo</button>
      <button className={control} disabled={conflict || JSON.stringify(draft)===baseline} onClick={() => { setPrefs(gridPatch(prefs,slot,draft)); closeDraft(); }}>Applica layout</button>
      <button className={control} onClick={closeDraft}>Annulla modifiche</button>
      {conflict && <p role="alert">Il layout salvato è cambiato. Annulla le modifiche per caricare la nuova versione.</p>}
    </div>}
    {grid?.({layout,move,resize:(id,size)=>edit({dashboardSizes:{...layout.dashboardSizes,[id]:size}})})}
    {!prefsSaved() && <p role="alert" className="text-sm text-amber-300">Il browser ha bloccato il salvataggio. Le scelte valgono per questa sessione.</p>}
  </div>;
}

export default function DashboardLayout({ widgets, selection, filters, summary,workspaceView=false }: {
  workspaceView?:boolean;
  widgets: Partial<Record<WidgetId, ReactNode | ((options:WidgetOptions)=>ReactNode)>>;
  selection?: readonly WidgetId[];
  filters?: ReactNode;
  summary?: ReactNode;
}) {
  const prefs = usePrefs();
  const live = useGridSlot(workspaceView);
  const [editedSlot, setEditedSlot] = useState<GridSlot | null>(null);
  const editing = editedSlot !== null, slot = editedSlot ?? live;
  const available = allWidgets.filter(id => widgets[id] != null);
  const [dropTarget,setDropTarget]=useState<WidgetInstance|null>(null);
  function grid({layout,resize,move}:GridProps) {
    const visible=layout.dashboardOrder.filter(id=>available.includes(widgetType(id)) && !layout.dashboardHidden.includes(id) && (editing || !selection || selection.includes(widgetType(id))));
    if(!visible.length)return <p className="rounded-xl border border-line p-5 text-mute">{selection ? "Nessun widget visibile in questa vista." : "Tutti i widget sono nascosti."}</p>;
    return <div className={"nexus-widget-grid grid grid-cols-1 items-start "+(prefs.density==="compact"?"gap-2":"gap-5")}>
      {visible.map(id=>{
        const options=layout.widgetSettings[id]??{}, body=widgets[widgetType(id)];
        return <ResizableWidget key={id} id={id} label={widgetNames[widgetType(id)]+(id.includes("~")?" "+id.split("~")[1]:"")}
        size={layout.dashboardSizes[id]??(layout.dashboardWide.includes(id)?"full":"2x1")}
        resize={resize?(size)=>resize(id,size):undefined} options={options} dropTarget={dropTarget===id}
        drag={move?{
          start:e=>{e.dataTransfer.setData("application/x-nexus-widget",id);e.dataTransfer.effectAllowed="move";},
          over:e=>{if(e.dataTransfer.types.includes("application/x-nexus-widget")){e.preventDefault();setDropTarget(id);}},
          drop:e=>{e.preventDefault();const from=visible.find(key=>key===e.dataTransfer.getData("application/x-nexus-widget"));if(from)move(from,id);setDropTarget(null);},
          end:()=>setDropTarget(null),
        }:undefined}>{typeof body==="function"?body(options):body}</ResizableWidget>;})}
    </div>;
  }
  return <>
    <div className={workspaceView?"workspace-toolbar":"command-tools"}>{filters}<button className={control + " gap-2"} aria-expanded={editing}
      aria-controls="dashboard-preferenze" onClick={() => setEditedSlot(open => open ? null : live)}><SlidersHorizontal size={16} />{editing ? "Chiudi personalizzazione" : "Personalizza dashboard"}</button></div>
    {summary}
    {editing ? <section id="dashboard-preferenze" aria-label="Personalizzazione dashboard"><DashboardControls key={prefs.activeProfile+slot} slot={slot} available={available} grid={grid}/></section> : grid({layout:readGrid(prefs,slot)})}
  </>;
}
