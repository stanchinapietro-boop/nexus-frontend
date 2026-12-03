import {widgetLimit, widgetType, type Prefs, type WidgetId, type WidgetInstance} from "./prefs";

export type DashboardLayout = Pick<Prefs,"dashboardOrder"|"dashboardHidden"|"dashboardWide"|"dashboardSizes"|"widgetSettings">;

export function duplicateWidget(layout:DashboardLayout, id:WidgetInstance):Partial<DashboardLayout>|null {
  const index=layout.dashboardOrder.indexOf(id);
  if(index<0 || layout.dashboardOrder.length>=widgetLimit)return null;
  const type=widgetType(id);
  let sequence=1;
  while(layout.dashboardOrder.includes(`${type}~${sequence}`))sequence++;
  const copy:WidgetInstance=`${type}~${sequence}`;
  const order=[...layout.dashboardOrder];
  order.splice(index+1,0,copy);
  const patch:Partial<DashboardLayout>={dashboardOrder:order};
  const size=layout.dashboardSizes[id];
  const options=layout.widgetSettings[id];
  if(size)patch.dashboardSizes={...layout.dashboardSizes,[copy]:size};
  if(options)patch.widgetSettings={...layout.widgetSettings,[copy]:{...options}};
  if(layout.dashboardWide.includes(id))patch.dashboardWide=[...layout.dashboardWide,copy];
  return patch;
}

export function addWidget(layout:DashboardLayout,id:WidgetId):Partial<DashboardLayout>|null {
  const hidden=layout.dashboardOrder.find(key=>widgetType(key)===id && layout.dashboardHidden.includes(key));
  if(hidden)return {dashboardHidden:layout.dashboardHidden.filter(key=>key!==hidden)};
  if(layout.dashboardOrder.includes(id))return duplicateWidget(layout,id);
  if(layout.dashboardOrder.length>=widgetLimit)return null;
  return {dashboardOrder:[...layout.dashboardOrder,id]};
}
