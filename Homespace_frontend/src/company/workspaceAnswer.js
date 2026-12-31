import {today,openLead} from "../../business-server/companyRules.mjs";
import {rupees} from "./api";

export function answerFor(text,rows,t){
  const q=text.toLowerCase();
  const groups=[
    [/lead|लीड|चौकशी/,"Open leads",openLead],
    [/visit|appointment|भेट|विजिट/,"Site visits",r=>r.kind==="Visit"&&r.state==="Scheduled"],
    [/invoice|due|outstanding|देय|बकाया|थकबाकी/,"Outstanding",r=>r.kind==="Invoice"&&r.state==="Due"],
    [/book|बुकिंग/,"Bookings",r=>r.kind==="Bookings"&&r.state==="Pending"],
    [/task|follow|काम|कार्य/,"Active tasks",r=>r.kind==="Task"&&r.state==="Open"],
    [/propert|home|मालमत्ता|संपत्ति/,"Properties",r=>r.kind==="Property"&&r.state==="Available"],
    [/leave|रजा|छुट्टी/,"Leave",r=>r.kind==="Leave"&&["Pending","HR review"].includes(r.state)]
  ];
  const group=groups.find(([pattern])=>pattern.test(q));
  if(!group)return t("Ask about leads, tasks, visits, properties, bookings, leave or unpaid invoices.");
  const list=rows.filter(group[2]).filter(r=>!/today|आज/.test(q)||r.due===today())
    .filter(r=>!/overdue|विलंब/.test(q)||r.due<today()).sort((a,b)=>(a.due||"").localeCompare(b.due||""));
  return [t(group[1])+" · "+list.length,group[1]==="Outstanding"&&rupees(list.reduce((n,r)=>n+r.cents,0)),
    ...list.slice(0,5).map(r=>[r.title,r.due,r.time].filter(Boolean).join(" · "))].filter(Boolean).join("\n");
}
