export const quickActions = [
  { id: "plan-day", label: "Pianifica la giornata", path: "/life?tab=oggi" },
  { id: "plan-week", label: "Pianifica la settimana e apri la revisione", path: "/life?tab=settimana" },
  { id: "plan-focus", label: "Avvia una sessione focus", path: "/life?tab=focus" },
  { id: "plan-matrix", label: "Apri matrice di Eisenhower", path: "/life?tab=matrice" },
  { id: "plan-goal", label: "Crea obiettivo personale", path: "/goals" },
  { id: "plan-habit", label: "Crea abitudine", path: "/life?tab=abitudini" },
  { id: "new-project", label: "Nuovo progetto", path: "/projects?nuovo=1" },
  { id: "new-event", label: "Nuovo evento", path: "/calendar?nuovo=1" },
  { id: "new-task", label: "Nuova attività scolastica", path: "/academic?sezione=agenda" },
  { id: "new-note", label: "Nuova nota", path: "/knowledge?nuova=1" },
  { id: "new-transaction", label: "Nuova transazione", path: "/finance?nuova=1" },
] as const;
export type QuickAction = typeof quickActions[number]["id"];
