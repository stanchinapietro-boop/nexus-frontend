export const settingsSections = {
  aspetto: {label:"Aspetto", panels:["Aspetto e navigazione","Editor dei temi","Stile del workspace"]},
  layout: {label:"Layout", panels:["Dashboard","Workspace","Profili personali"]},
  generale: {label:"Generale", panels:["Data e ora del Command Center","Notifiche","Accesso","Sessione"]},
  dati: {label:"Dati", panels:["Configurazione personale","Dati e connessione"]},
  integrazioni: {label:"Integrazioni", panels:["Integrazioni"]},
};
export type SettingsSection = keyof typeof settingsSections;
