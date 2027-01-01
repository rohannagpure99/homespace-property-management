import Paged from "./Paged";
import {notices,activeNotice} from "./menuModel";
import {useState} from "react";
import {today} from "../../business-server/companyRules.mjs";
import {allowed} from "../../business-server/companyPolicy.mjs";
import {request,rupees} from "./api";
import Papa from "papaparse";

function Bars({title,values,money=false}) {
  const max=Math.max(1,...values.map(v=>v[1]));
  return <article className="co-card"><h3>{title}</h3>
    {values.map(([name,value])=><div key={name}><div className="co-heading"><span>{name}</span><strong>{money?rupees(value):value}</strong></div>
      <progress value={value} max={max}/></div>)}
    {!values.length&&<small>No data for this period.</small>}
  </article>;
}
const total=rows=>rows.reduce((v,r)=>v+(r.cents||0),0);
export function Insights({data,branch,hideDemo,metrics}) {
  const {branches,user,people,company}=data;
  const [scope,select]=useState(branch);
  const [start,from]=useState("");
  const [end,to]=useState("");
  const visible=r=>!hideDemo||!r.demo;
  const rows=data.rows.filter(r=>visible(r)&&(!scope||r.branch===scope)&&(!start||r.created>=start)&&(!end||r.created<=end));
  const leads=rows.filter(r=>r.kind==="Lead");
  const won=leads.filter(r=>r.state==="Won");
  const receipts=rows.filter(r=>r.kind==="Payment");
  const amounts={};
  for(const r of receipts){
    const month=r.created.slice(0,7);
    amounts[month]=(amounts[month]||0)+r.cents;
  }
  const agents=people.filter(p=>p.role==="Agent"&&visible(p)&&(!scope||p.branch===scope));
  const wins=new Map();
  for(const deal of won)wins.set(deal.assignee,(wins.get(deal.assignee)||0)+1);
  const ranking=agents.map(p=>[p.name,wins.get(p.id)||0]).sort((a,b)=>b[1]-a[1]);
  async function download(){
    let result;
    try {
      result=await request("export",{ids:rows.map(r=>r.id)});
      if(!Array.isArray(result.rows))throw new Error("Report unavailable. Refresh and try again.");
    }
    catch(error){window.alert(error.message);return;}
    const csv=Papa.unparse(result.rows.map(r=>({Branch:branches.find(b=>b.id===r.branch)?.name,Type:r.kind,Name:r.title,Status:r.state,Created:r.created,Amount:r.cents==null?"":r.cents/100,Demo:r.demo?"Yes":"No"})),{escapeFormulae:true});
    const a=document.createElement("a");
    a.download="company-report.csv";a.href=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv"}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  return <>
    <div className="co-fields"><label>Scope<select value={scope} onChange={e=>select(e.target.value)}>
      <option value="">All branches</option>{branches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label>Created from<input type="date" value={start} max={end} onChange={e=>from(e.target.value)}/></label>
      <label>Through<input type="date" value={end} min={start} onChange={e=>to(e.target.value)}/></label>
      {allowed(user,"Export data")&&<button disabled={!rows.length} onClick={download}>Export report CSV</button>}
    </div>
    {rows.some(r=>r.demo)&&<small>Includes demo records</small>}
    {metrics([["Leads",leads.length],["Conversion",leads.length?(100*won.length/leads.length).toFixed(1)+"%":"—"],["Won value",rupees(total(won))],["Today's visits",rows.filter(r=>r.kind==="Visit"&&r.due===today()&&r.state==="Scheduled").length]])}
    <div className="co-grid">
      {allowed(user,"Financial reports")&&<Bars title="Monthly receipts" money values={Object.entries(amounts).sort()}/>}
      <Bars title="Property status" values={["Sold","Rented","Available"].map(state=>[state,rows.filter(r=>r.kind==="Property"&&r.state===state).length])}/>
      <Bars title="Won deals by branch" values={branches.filter(b=>!scope||b.id===scope).map(b=>[b.name,won.filter(r=>r.branch===b.id).length])}/>
      <Bars title="Agent leaderboard · wins" values={ranking}/>
      <Bars title="Current month · won value vs target" money values={[["Won (leads created this month)",total(won.filter(r=>r.created.startsWith(today().slice(0,7))))],["Target",100*(scope?agents.reduce((v,p)=>v+(p.profile?.target||0),0):company.settings?.target||0)]]}/>
    </div>
  </>;
}
export function Agenda({rows,page,company,people}){
  const [day,choose]=useState("");
  const [recipient,set]=useState("");
  const [consent,confirm]=useState(false);
  const messaging=["WhatsApp","Email marketing"].includes(page);
  const items=rows.filter(r=>{
    if(messaging)return r.kind!=="Meeting"&&notices[r.kind];
    if(r.kind==="Payment")return false;
    if(page==="Calendar")return r.due&&(!day||r.due===day);
    if(page==="Follow-ups")return r.kind==="Task"&&r.state==="Open";
    return activeNotice(r);
  }).sort((a,b)=>(a.due||a.created).localeCompare(b.due||b.created));
  return <>
    {page==="Calendar"&&<label>Agenda date · clear for all dates<input type="date" value={day} onChange={e=>choose(e.target.value)}/></label>}
    {messaging&&<div className="co-card"><p>Review a prepared draft before opening your messaging app. No messages are sent automatically.</p>
      <label>{page==="WhatsApp"?"Number with country code":"Recipient email"}<input value={recipient} onChange={e=>{set(e.target.value);confirm(false);}}/></label>
      <label className="hs-demo"><input type="checkbox" checked={consent} onChange={e=>confirm(e.target.checked)}/>Recipient consent confirmed</label></div>}
    <Paged items={items}>{part=><div className="co-grid">{part.map(r=>{
      const title=(notices[r.kind]||r.kind)+" · "+r.title;
      const text=[company.name,title,r.state,r.due,r.time,r.cents?rupees(r.cents):"",r.details].filter(Boolean).join(" · ");
      const url=page==="WhatsApp"?(/^\+?\d{8,15}$/.test(recipient)&&"https://wa.me/"+recipient.replace("+","")+"?text="+encodeURIComponent(text)):
        (/^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(recipient)&&"mailto:"+recipient+"?subject="+encodeURIComponent(title)+"&body="+encodeURIComponent(text));
      return <article key={r.id} className="co-card"><h3>{title}</h3>
        <span>{r.demo?"Demo · ":""}{r.due||r.created} {r.time} · {r.state} {people.find(p=>p.id===r.assignee)?.name}</span>
        {messaging?<><p>{text}</p>{consent&&url&&!r.demo&&<a href={url} target="_blank" rel="noreferrer">Open draft</a>}</>:r.due&&r.due<today()&&["Open","Due","Scheduled"].includes(r.state)&&<strong className="hs-out">Overdue</strong>}
      </article>;
    })}</div>}</Paged>
  </>;
}
