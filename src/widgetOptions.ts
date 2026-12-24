export type WidgetOptions = {
  title?: string;
  subtitle?: string;
  color?: string;
  query?: string;
  order?: "source" | "title" | "reverse";
  limit?: number;
  dataSource?: "notes" | "events" | "projects";
  chartStyle?: "bars" | "line" | "table";
  chartDays?: 7 | 14 | 30;
  financeDays?: 7 | 30 | 90 | 365;
  financeMetric?: "balance_cents" | "income_cents" | "expense_cents";
  taskFilter?: "all" | "urgent" | "important" | "today" | "high";
  refreshSeconds?: 0 | 60 | 300 | 900;
};
export type WidgetSettings = Record<string, WidgetOptions>;

export function readWidgetSettings(value:unknown, ids:readonly string[]):WidgetSettings {
  if (!value || typeof value!=="object" || Array.isArray(value)) return {};
  const result:WidgetSettings={};
  for (const [id,raw] of Object.entries(value)) {
    if (!ids.includes(id) || !raw || typeof raw!=="object") continue;
    const options:WidgetOptions={};
    if (typeof raw.title==="string" && raw.title.length<=80) options.title=raw.title;
    if (typeof raw.subtitle==="string" && raw.subtitle.length<=100) options.subtitle=raw.subtitle;
    if (typeof raw.color==="string" && /^#[0-9a-f]{6}$/i.test(raw.color)) options.color=raw.color;
    if (typeof raw.query==="string" && raw.query.length<=100) options.query=raw.query;
    if (["source","title","reverse"].includes(raw.order)) options.order=raw.order;
    if (Number.isInteger(raw.limit) && raw.limit>=1 && raw.limit<=50) options.limit=raw.limit;
    if (["notes","events","projects"].includes(raw.dataSource)) options.dataSource=raw.dataSource;
    if (["bars","line","table"].includes(raw.chartStyle)) options.chartStyle=raw.chartStyle;
    if ([7,14,30].includes(raw.chartDays)) options.chartDays=raw.chartDays;
    if ([7,30,90,365].includes(raw.financeDays)) options.financeDays=raw.financeDays;
    if (["balance_cents","income_cents","expense_cents"].includes(raw.financeMetric)) options.financeMetric=raw.financeMetric;
    if (["all","urgent","important","today","high"].includes(raw.taskFilter)) options.taskFilter=raw.taskFilter;
    if ([0,60,300,900].includes(raw.refreshSeconds)) options.refreshSeconds=raw.refreshSeconds;
    result[id]=options;
  }
  return result;
}

export function widgetRows<T extends {title:string}>(rows:T[], options:WidgetOptions, limit:number) {
  const query=options.query?.trim().toLocaleLowerCase("it") || "";
  const selected=rows.filter(row=>row.title.toLocaleLowerCase("it").includes(query));
  if (options.order==="title") selected.sort((a,b)=>a.title.localeCompare(b.title,"it"));
  if (options.order==="reverse") selected.reverse();
  return selected.slice(0,options.limit??limit);
}
