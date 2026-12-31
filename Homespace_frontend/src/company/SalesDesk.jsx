import Paged from "./Paged";
import {RecordActions} from "./WorkflowPanels";
import "./salesDesk.css";
import {useState} from "react";
import {ArrowRight, CalendarDays, Search} from "lucide-react";
import {FormDialog,FormButton} from "./Organization";
import {stages,today,openLead} from "../../business-server/companyRules.mjs";
import {operations,allowed} from "../../business-server/companyPolicy.mjs";
import {rupees} from "./api";
import {useText} from "./language";


const labels={
  Lead:["Lead","Customer","Follow-up","Pipeline value"],
  Visit:["Site visit","Appointment","Date & time","Contact"],
  Enquiries:["Enquiry","Customer","Follow-up","Phone or email"],
  Bookings:["Booking","Customer / reference","Booking date","Booking amount"]
};
const fmt=new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",year:"numeric"});
const date=value=>value?fmt.format(new Date(value+"T12:00:00")):"—";
const value=row=>row.expected||row.cents||0;

function NewEnquiry({rows,branch,save}){
  const t=useText();
  const listings=rows.filter(r=>r.kind==="Property"&&r.branch===branch);
  return <FormButton primary label="+ New enquiry" title="New enquiry" submit="Save enquiry" save={save}
    build={fields=>({...fields,action:"operation",kind:"Enquiries",branch})}>
    <div className="enquiry-fields">
      <h3>{t("Customer details")}</h3>
      <label>{t("Customer name")}<input name="title" required autoComplete="name" maxLength={120} pattern=".*\S.*" placeholder={t("Full name")}/></label>
      <label>{t("Phone or email")}<input name="contact" required maxLength={120} placeholder="9876543210 / name@example.com"
        onInput={({target})=>{
          const v=target.value.trim();
          target.setCustomValidity(!v||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)||/^\+?\d{7,15}$/.test(v.replace(/[ ()-]/g,""))?"":t("Enter a valid phone number or email."));
        }}/></label>
      <h3>{t("Enquiry details")}</h3>
      <label>{t("Source")}<select name="source" required defaultValue="">
        <option value="" disabled>{t("Select source")}</option>
        {["Phone","WhatsApp","Website","Walk-in","Referral","Email","Other"].map(v=><option key={v} value={v}>{t(v)}</option>)}
      </select></label>
      <label>{t("Follow-up date")}<input name="due" type="date" required defaultValue={today()} min={today()}/></label>
      <label className="wide">{t("Property")}<select name="property"><option value="">{t("General enquiry")}</option>
        {listings.map(p=><option key={p.id} value={p.id}>{p.title} · {p.location||p.city||p.state}</option>)}
      </select></label>
      <label className="wide">{t("Notes (optional)")}<textarea name="details" rows={3} maxLength={500} placeholder={t("Preferred area, budget and next steps")}/></label>
    </div>
  </FormButton>;
}

function NewRequest({page,properties,save,branch,rows,people}){
  if(page==="Enquiries")return <NewEnquiry {...{rows,branch,save}}/>;
  if(!properties.length)return <small>No available properties to book</small>;
  return <FormButton primary label="+ New booking" save={save}
    build={fields=>({...fields,action:"operation",kind:page,branch})}>
    <div className="co-fields">
      <label>Customer name<input name="title" maxLength={120} required/></label>
      <label>Available property<select name="property" required><option value="">Select property</option>
        {properties.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
      <label>Booking date<input name="due" type="date" defaultValue={today()} required/></label>
      <label>Booking amount (₹)<input name="amount" type="number" min="0.01" step="0.01" required/></label>
    </div>
    <label>Customer account (optional)<select name="client"><option value="">Use linked lead if available</option>
      {people.filter(p=>p.role==="Customer"&&p.enabled).map(p=><option key={p.id} value={p.id}>{p.name} · {p.email}</option>)}</select></label>
    <label>Linked lead (optional)<select name="crmLead"><option value="">No linked lead</option>
      {rows.filter(openLead).map(r=><option key={r.id} value={r.id}>{r.title} · {r.contact}</option>)}</select></label>
    <label>Notes<textarea name="details" rows={3} maxLength={500}/></label>
  </FormButton>;
}

export default function SalesDesk({page,rows,people,branch,user,save,entry,record}){
  const t=useText();
  const [query,search]=useState("");
  const [status,filter]=useState("");
  const [order,setOrder]=useState("due");
  const [period,setPeriod]=useState("");
  const [selected,select]=useState("");
  const [error,report]=useState("");
  const [singular,first,when,last]=labels[page];
  const lead=page==="Lead",visit=page==="Visit",booking=page==="Bookings";
  const states=stages[page]||operations[page];
  const list=rows.filter(r=>r.kind===page);
  const booked=new Set(rows.filter(r=>r.kind==="Bookings"&&r.state==="Approved").map(r=>r.property));
  const properties=rows.filter(r=>r.kind==="Property"&&r.state==="Available"&&!booked.has(r.id));
  const names=new Map(people.map(p=>[p.id,p.name]));
  const listings=new Map(rows.filter(r=>r.kind==="Property").map(r=>[r.id,r.title]));
  const now=today();
  const due=r=>r.due&&r.due<now&&!["Lost","Won","Completed","Cancelled","Closed","Approved","Rejected"].includes(r.state);
  const visible=list.filter(r=>(!status||r.state===status)&&(!period||(period==="late"?due(r):period==="today"?r.due===now:r.due>now))&&
    [r.title,r.contact,r.details,r.location,r.source,r.priority,names.get(r.assignee),names.get(r.client),listings.get(r.property)].join(" ").toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>{
      if(order==="name")return a.title.localeCompare(b.title,undefined,{numeric:true});
      if(order==="amount")return value(b)-value(a);
      if(order==="latest")return String(b.created||"").localeCompare(String(a.created||""));
      return ((a.due||"9999")+(a.time||"")).localeCompare((b.due||"9999")+(b.time||""));
    });
  const row=list.find(r=>r.id===selected);
  const active=list.filter(r=>!["Lost","Won"].includes(r.state));
  const summary=lead?[["Open leads",active.length],["Hot",active.filter(r=>r.priority==="Hot").length],["Overdue",list.filter(due).length],["Open value",rupees(active.reduce((n,r)=>n+value(r),0))]]:
    [[booking?"Approved amount":visit?"Today":"Overdue",booking?rupees(list.filter(r=>r.state==="Approved").reduce((n,r)=>n+value(r),0)):list.filter(r=>visit?r.due===now&&r.state==="Scheduled":due(r)).length],...states.map(s=>[s,list.filter(r=>r.state===s).length])];
  const close=()=>select("");
  async function submit(input){
    const ok=await save(input,report);
    if(ok)close();
    return ok;
  }
  return <section className="sales-desk">
    <div className="sales-summary">{summary.map(([label,count])=><div key={label}><span>{t(label)}</span><strong>{count}</strong></div>)}</div>
    <div className="sales-panel">
      <div className="sales-tools">
        <label><Search size={17}/><input type="search" aria-label="Search CRM" placeholder={t("Search customer, staff or property")} value={query} onChange={e=>search(e.target.value)}/></label>
        <select aria-label="Filter status" value={status} onChange={e=>filter(e.target.value)}><option value="">{t("All statuses")}</option>{states.map(s=><option key={s} value={s}>{t(s)}</option>)}</select>
        <select aria-label="Filter dates" value={period} onChange={e=>setPeriod(e.target.value)}><option value="">{t("All dates")}</option><option value="today">{t("Today")}</option><option value="late">{t(booking?"Past pending":"Overdue")}</option><option value="next">{t("Upcoming")}</option></select>
        <select aria-label={t("Sort")} value={order} onChange={e=>setOrder(e.target.value)}>
          <option value="due">{t("Earliest date")}</option>
          <option value="latest">{t("Newest first")}</option>
          <option value="name">{t("Name A–Z")}</option>
          {(lead||booking)&&<option value="amount">{t("Highest amount")}</option>}
        </select>
        <button onClick={()=>{search("");filter("");setPeriod("");setOrder("due");}}>{t("Reset")}</button>
        {lead||visit?entry:!user.readOnly&&user.role!=="Accountant"&&<NewRequest {...{page,properties,save,branch,rows,people}}/>}
      </div>
      <div className="sales-row sales-head"><span>{t(first)} ({visible.length})</span><span>{t(when)}</span><span>{t(last)}</span><span>{t("Assigned to")}</span><span>{t("Status")}</span><span/></div>
      <Paged items={visible} empty={list.length?"No matches. Reset the filters to see all records.":"No records in this branch yet."}>{part=><div>{part.map(r=><button type="button" className="sales-row" key={r.id} onClick={()=>{report("");select(r.id);}}>
        <span><strong>{r.title}</strong><small>{[listings.get(r.property)&&!r.title.includes(listings.get(r.property))&&listings.get(r.property),lead&&r.priority,lead&&r.contact,r.demo&&"Demo"].filter(Boolean).join(" · ")}</small></span>
        <span className={due(r)?"sales-late":""}><CalendarDays size={15}/>{date(r.due)} {r.time}</span>
        <span>{lead||booking?(value(r)?rupees(value(r)):"—"):visit?names.get(r.client)||"—":r.contact||r.details||"—"}</span>
        <span>{names.get(r.assignee)||t("Unassigned")}</span>
        <span className="co-badge" data-status={r.state}>{r.convertedTo?t("Converted"):t(r.state)}</span><ArrowRight size={16}/>
      </button>)}</div>}</Paged>
    </div>
    {row&&<FormDialog title={row.title} close={close} error={error}>{()=> <div className="hs-form-content listing-detail">
      <strong>{singular} · {t(row.state)} {row.demo&&"· Demo"}</strong>
      {row.crmLead&&rows.some(r=>r.id===row.crmLead)&&<span>Lead · {rows.find(r=>r.id===row.crmLead).title}</span>}
      {lead&&rows.filter(r=>r.crmLead===row.id).map(r=><span key={r.id}>{t(r.kind)} · {r.title} · {date(r.due)} · {t(r.state)}</span>)}
      {row.property&&<span>{listings.get(row.property)}</span>}
      {lead||visit?record(row,submit):<>
        <p>{when} · {date(row.due)} {booking&&" · "+rupees(row.cents)}</p>
        {!booking&&<span>{[t(row.source),listings.get(row.property)].filter(Boolean).join(" · ")}</span>}
        {row.contact&&<strong>{row.contact}</strong>}{row.details&&<p>{row.details}</p>}
        {booking&&<RecordActions {...{row,user,save}}/>}
        {booking&&row.state!=="Cancelled"&&allowed(user,"Approve bookings")&&<FormButton label="Cancel booking" submit="Confirm cancellation" save={async(input,notify)=>{const ok=await save(input,notify);if(ok)close();return ok;}} build={v=>({...v,action:"transition",id:row.id,state:"Cancelled"})}>
          <label>Cancellation reason<input name="reason" maxLength={300} required/></label>
          <small>This releases the booking. Refunds must be recorded separately.</small>
        </FormButton>}
        {row.convertedTo?<p>Converted to a lead</p>:!user.readOnly&&(!booking||(!["Cancelled","Approved"].includes(row.state)&&allowed(user,"Approve bookings")))&&
          <form className="sales-change" onSubmit={e=>{e.preventDefault();submit({action:"transition",id:row.id,...Object.fromEntries(new FormData(e.currentTarget))});}}>
            {booking&&!row.property&&<label>Link property for approval<select name="property"><option value="">Choose property</option>{properties.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>}
            <label>Change status<select required name="state" defaultValue=""><option value="">{t("Select status")}</option>{states.filter(s=>s!==row.state&&s!=="Cancelled").map(s=><option key={s} value={s}>{t(s)}</option>)}</select></label>
            <button className="co-primary">{t("Save status")}</button>
          </form>}
        {!booking&&!row.convertedTo&&row.state!=="Closed"&&!user.readOnly&&<FormButton label="Convert to lead" save={async(input,notify)=>{const ok=await save(input,notify);if(ok)close();return ok;}}
          build={v=>({...v,action:"create",kind:"Lead",branch,title:row.title,enquiry:row.id,source:row.source||"Enquiry",assignee:user.role==="Agent"?user.id:undefined})}>
          <label>Phone or email<input name="contact" required minLength={6} defaultValue={row.contact}/></label>
          <label>Follow-up date<input type="date" name="due" required defaultValue={row.due||now}/></label>
          <label>Priority<select name="priority"><option>Warm</option><option>Hot</option><option>Cold</option></select></label>
          <label>Budget (₹)<input type="number" min="1" name="amount"/></label>
        </FormButton>}
      </>}
    </div>}</FormDialog>}
  </section>;
}
