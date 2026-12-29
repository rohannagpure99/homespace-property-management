import {useText} from "./language";
import {stages, titles, today} from "../../business-server/companyRules.mjs";
import {rupees} from "./api";

const total=rows=>rows.reduce((sum,row)=>sum+row.cents,0);

export function SectionStats({page,rows,events,metrics}) {
  const list=rows.filter(row=>row.kind===page);
  if(page==="Manage assignments"||page==="Property map"){
    const properties=rows.filter(r=>r.kind==="Property");
    const assigned=properties.filter(r=>r.assignee).length;
    return metrics(page==="Property map"?[["Properties",properties.length],["With coordinates",properties.filter(r=>r.lat!=null&&r.lon!=null).length],["Cities",new Set(properties.map(r=>r.city).filter(Boolean)).size]]:
      [["Properties",properties.length],["Assigned",assigned],["Unassigned",properties.length-assigned],["Pending requests",rows.filter(r=>r.kind==="Assignment requests"&&r.state==="Pending").length]]);
  }
  if(page==="Documents")return metrics([["Documents",list.length],["Pending",list.filter(r=>r.state==="Pending").length],["Verified",list.filter(r=>r.state==="Verified").length]]);
  if(page==="Activity")return metrics([["Events",events.length],["Contributors",new Set(events.map(e=>e.actor)).size],["Today",events.filter(e=>today(Date.parse(e.time))===today()).length]]);
  if(!stages[page] || page==="Lead")return null;
  if(["Expense","Payment"].includes(page))return metrics([[titles[page],list.length],["Total",rupees(total(list))],["This month",rupees(total(list.filter(r=>r.due?.slice(0,7)===today().slice(0,7))))]]);
  if(page==="Invoice")return metrics([["Invoiced",rupees(total(list))],["Paid",rupees(total(list.filter(r=>r.state==="Paid")))],["Outstanding",rupees(total(list.filter(r=>r.state==="Due")))],["Overdue",list.filter(r=>r.state==="Due" && r.due<today()).length]]);
  const items=stages[page].map(state=>[state,list.filter(r=>r.state===state).length]);
  if(page==="Task")items.push(["Overdue",list.filter(r=>r.state==="Open"&&r.due<today()).length]);
  return metrics([[titles[page],list.length],...items]);
}

export function Ledger({rows}) {
  const t=useText();
  const cash=rows.filter(r=>["Payment","Expense"].includes(r.kind)).sort((a,b)=>b.due.localeCompare(a.due));
  const overdue=rows.filter(r=>r.kind==="Invoice"&&r.state==="Due"&&r.due<today());
  return <>
    <section className="co-card"><h3>{t("Overdue invoices")}</h3>
      {overdue.map(row=><div className="hs-line" key={row.id}><span>{row.title}<small>{t("Due")} {row.due}{row.demo?" · "+t("Demo"):""}</small></span><strong>{rupees(row.cents)}</strong></div>)}
      {!overdue.length && <p>{t("No overdue invoices.")}</p>}
    </section>
    <section className="co-card"><h3>{t("Cash transactions")}</h3>
      {cash.map(row=><div className="hs-line" key={row.id}>
        <span>{row.title}<small>{row.due} · {t(row.kind)}{row.demo?" · "+t("Demo"):""}</small></span>
        <strong className={row.kind==="Payment"?"hs-in":"hs-out"}>{row.kind==="Payment"?"+":"−"}{rupees(row.cents)}</strong>
      </div>)}
      {!cash.length && <p>{t("No receipts or expenses yet.")}</p>}
    </section>
  </>;
}

export function Timeline({events}) {
  const t=useText();
  return <section className="co-card"><h3>{t("Recent activity")}</h3>
    {events.map(item=><div className="hs-line" key={item.id}>
      <span>{item.action}<small>{item.actor}{item.demo?" · "+t("Demo"):""}</small></span>
      <time dateTime={item.time}>{new Date(item.time).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"})}</time>
    </div>)}
    {!events.length && <p>{t("No recent activity.")}</p>}
  </section>;
}
