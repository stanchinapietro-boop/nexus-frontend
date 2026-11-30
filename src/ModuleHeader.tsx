import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

type Props = {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  description?: string;
  metrics?: readonly {label:string;value:string|number|null}[];
  children?: ReactNode;
};

export default function ModuleHeader({icon:Icon,eyebrow,title,description,metrics,children}:Props) {
  return <header className="nexus-report-header command-hero">
    <div className="command-icon" aria-hidden="true"><Icon size={19}/></div>
    <div className="command-title"><span className="command-date">{eyebrow}</span>
      <h1>{title}</h1>{description && <p>{description}</p>}
    </div>
    {metrics && <dl className="command-totals">{metrics.map(({label,value})=>
      <div key={label}><dt>{label}</dt><dd>{value??"—"}</dd></div>)}</dl>}
    {children}
  </header>;
}
