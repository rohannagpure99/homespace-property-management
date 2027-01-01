import Financials from "./Financials";
import {useState} from "react";
import {today,outsiders} from "../../business-server/companyRules.mjs";
import {allowed} from "../../business-server/companyPolicy.mjs";
import {FormButton} from "./Organization";
import {printTable} from "./printTable";
import {rupees} from "./api";
import Paged from "./Paged";
import "./operations.css";

const input=(name,label,type="text",props={})=><label>{label}<input required name={name} type={type} maxLength="120" {...props}/></label>;
const due=input("due","Date","date",{defaultValue:today()});
const amount=input("amount","Amount (₹)","number",{min:0.01,step:0.01});
const notes=(key,label)=><label>{label}<textarea name={key} rows={3} required maxLength={600}/></label>;
const checks=items=>Object.entries(items).map(([name,label])=><label className="hr-check" key={name}><input type="checkbox" required name={name}/>{label}</label>);
const choose=(key,label,list)=><label>{label}<select required name={key} defaultValue=""><option value="">Choose…</option>{list.map(r=><option key={r.id||r} value={r.id||r}>{r.title||r.name||r}</option>)}</select></label>;
function Cards({items,children}){
  return <Paged items={items}>{part=><div className="co-grid">{part.map(r=><article key={r.id} className="co-card ops-item">{children(r)}</article>)}</div>}</Paged>;
}
const gpsNote=<small>Sharing location saves a rounded GPS point and accuracy for this stop.</small>;
const point=v=>v&&<small>{v.lat}, {v.lon} · ±{v.accuracy} m</small>;
const dateTime=v=>v&&new Date(v).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"short",timeStyle:"short"});
function Metrics({items}){
  return <div className="ops-metrics">{Object.entries(items).map(([title,value])=><article className="co-card" key={title}><small>{title}</small><strong>{value}</strong></article>)}</div>;
}
export default function Operations({data,rows,people,branch,page,hideDemo,save,refresh}){
  const {company,user}=data;
  const admin=user.role==="Admin",manager=admin||user.role==="Manager",money=allowed(user,"Manage payments");
  const client=outsiders.includes(user.role);
  const [date,setDate]=useState(today());
  const [channel,switchTo]=useState("Chat");
  const [month,setMonth]=useState(today().slice(0,7));
  const visible=r=>!hideDemo||!r.demo;
  const records=(data.operations||[]).filter(r=>r.branch===branch&&visible(r));
  const group=kind=>records.filter(r=>r.kind===kind);
  const person=id=>people.find(p=>p.id===id)?.name||"Unassigned";
  const form=(op,label,fields,id,extra={})=>!user.readOnly&&<FormButton label={label} title={label} submit={label} build={v=>({...v,...extra,action:"operations",op,branch,id:id||v.id})} save={async(v,report)=>{
    if(["arrival","visitIn","departure"].includes(op)){
      try{
        const {coords}=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:12000}));
        Object.assign(v,{latitude:coords.latitude,longitude:coords.longitude,accuracy:coords.accuracy});
      }catch{report("Allow location access and retry.");return false;}
    }
    return save(v,report);
  }}>{fields}</FormButton>;
  const decide=(op,r)=>["Approved","Rejected"].map(state=><span key={state}>{form(op,state==="Approved"?"Approve":"Reject",<p>{r.title} · {r.name}</p>,r.id,{state})}</span>);
  let panel;
  if(page==="Field work"){
    const routes=group("Route").filter(r=>r.due===date).sort((a,b)=>a.position-b.position);
    const visits=rows.filter(r=>r.kind==="Visit"&&r.due===date);
    const claims=group("Travel");
    const attendance=rows.filter(r=>r.kind==="Attendance"&&r.due===date&&r.fieldLocation);
    panel=<><div className="ops-tools">
      <input aria-label="Route date" type="date" value={date} onChange={e=>setDate(e.target.value)}/>
      {form("route","Plan stop",<>{input("title","Location and purpose")}{input("due","Date","date",{min:today(),defaultValue:date})}{input("position","Stop number","number",{min:1,max:99})}</>)}
      {!admin&&form("travel","Claim expenses",<>{choose("type","Expense",["Travel","Fuel"])}{input("title","Journey and receipt reference")}{due}{amount}</>)}
      <button onClick={()=>printTable(company.name+" · Field activity "+date,["Employee","Activity","Status"],[
        ...routes.map(r=>[r.name,r.title,r.state]),...visits.map(r=>[person(r.assignee),r.title,r.state]),...attendance.map(r=>[person(r.employee),r.mode,dateTime(r.checkIn)])])}>Print activity</button>
    </div>
    <Metrics items={{"Route stops":routes.length,"Field check-ins":attendance.length,"Site visits":visits.length,"Completed visits":visits.filter(r=>r.state==="Completed").length}}/>
    {attendance.map(r=><div key={r.id} className="ops-tools">{person(r.employee)} · {r.mode} · {dateTime(r.checkIn)} IST {point(r.fieldLocation)}</div>)}
    <h3>Daily route</h3><Cards items={routes}>{r=><><small>{r.name} · {r.state}</small><h3>{r.position}. {r.title}</h3>
      {r.arrival&&<small>In · {dateTime(r.arrival.time)} IST</small>}{point(r.arrival)}
      {r.departure&&<small>Out · {dateTime(r.departure.time)} IST</small>}
      {user.id===r.employee&&date===today()&&r.state!=="Completed"&&form(r.arrival?"departure":"arrival",r.arrival?"Leave stop":"Arrive",gpsNote,r.id)}
    </>}</Cards>
    <h3>Site visits</h3><Cards items={visits}>{r=><><small>{r.time} · {person(r.assignee)} · {r.state}</small><h3>{r.title}</h3>
      {r.arrived&&<small>In · {dateTime(r.arrived)} IST</small>}{point(r.fieldLocation)}{r.departed&&<small>Out · {dateTime(r.departed)} IST</small>}
      {r.feedback&&<p>{r.feedback}</p>}
      {r.assignee===user.id&&r.state==="Scheduled"&&(r.arrived?form("visitOut","Check out",notes("feedback","Customer feedback"),r.id):date===today()&&form("visitIn","Check in",gpsNote,r.id))}
    </>}</Cards>
    <h3>Reimbursements · all dates</h3><Cards items={claims}>{r=><><small>{r.name} · {r.due} · {r.state}</small><h3>{r.type} · {rupees(r.cents)}</h3><p>{r.title}</p>
      {r.employee!==user.id&&manager&&r.state==="Pending"&&<div className="ops-tools">{decide("expenseReview",r)}</div>}
      {money&&r.employee!==user.id&&r.state==="Approved"&&form("expenseReview","Record reimbursement",input("reference","Payment reference"),r.id,{state:"Paid"})}
    </>}</Cards></>;
  }
  if(page==="Inspections"||page==="Possession"){
    const legal=page==="Possession",list=group(legal?"Legal":"Inspection");
    const properties=rows.filter(r=>r.kind==="Property"&&(!legal||r.verified&&!r.demo));
    const customers=people.filter(p=>p.enabled&&p.role==="Customer"&&!p.demo);
    const agreement=r=>printTable(company.name+" · Possession agreement",["Customer",r.customer],[["Property",r.title],["Terms",r.terms],["Review",r.reviewer],["Registration",r.registration||"Pending"],["Customer signature","________________"],["Company signature","________________"]]);
    panel=<><div className="ops-tools">{legal?form("legal","Open possession file",<>
      {choose("id","Verified property",properties)}{choose("client","Customer",customers)}
      {checks({identity:"Identity checked",address:"Address verified",ownership:"Ownership reviewed"})}
      {input("reference","KYC review reference")}<small>Use an internal reference only. Do not enter identity numbers.</small>
      {input("due","Registration target","date")}{notes("terms","Agreement terms")}
    </>):form("inspect","Submit inspection",<>{choose("id","Property",properties)}{checks({structure:"Structure inspected",utilities:"Utilities checked",documents:"Documents reviewed"})}{notes("note","Findings")}</>)}</div>
    <Metrics items={{Files:list.length,"Pending review":list.filter(r=>r.state==="Pending").length,Approved:list.filter(r=>r.state==="Approved").length}}/>
    <Cards items={list}>{r=><><small>{r.state} · {r.created}{r.demo&&" · Demo"}</small><h3>{r.title}</h3>
      <p>{r.customer||r.name} · {r.note||r.terms}</p>
      {legal&&<small>KYC · {r.kyc} · Target {r.due}</small>}
      {r.registration&&<p>Registered {r.registered} · {r.registration}</p>}
      {r.possession&&<p>Keys handed over {r.possession} · {r.receipt}</p>}
      <div className="ops-tools">
        {admin&&r.state==="Pending"&&decide(legal?"legalReview":"verify",r)}
        {legal&&["Approved","Registered","Handed over"].includes(r.state)&&<button onClick={()=>agreement(r)}>Print agreement</button>}
        {r.state==="Approved"&&legal&&form("register","Record registration",<>{input("reference","Registration reference")}{due}</>,r.id)}
        {r.state==="Registered"&&form("handover","Complete handover",<>{checks({inspection:"Final inspection",payment:"Payment confirmed",documents:"Documents delivered",keys:"Keys delivered",accepted:"Customer acknowledgement received"})}{input("reference","Signed receipt reference")}</>,r.id)}
      </div>
    </>}</Cards></>;
  }
  if(page==="Team room"){
    const items=group("Office").filter(r=>r.type===channel);
    const department=user.profile?.department;
    panel=<><div className="ops-tools">{["Chat","Announcement","Meeting","Circular"].map(v=><button key={v} aria-pressed={v===channel} onClick={()=>switchTo(v)}>{v}</button>)}<button onClick={refresh}>Refresh posts</button></div>
      <div className="ops-tools"><strong>{channel==="Chat"?department||"Set your department in Employees":"Branch-wide"}</strong>
      {(channel==="Chat"?department:manager||user.role==="HR")&&form("office",channel==="Chat"?"Post message":"New "+channel.toLowerCase(),<>
        {notes("title",channel)}{channel==="Meeting"&&<>{due}{input("hour","Time (IST)","time")}</>}
      </>,null,{type:channel})}</div>
      <Cards items={items}>{r=><><small>{r.name} · {dateTime(r.time)} IST</small><p>{r.title}</p>{r.due&&<strong>{r.due} · {r.hour} IST</strong>}</>}</Cards></>;
  }
  if(page==="Service desk"){
    const tickets=group("Service");
    panel=<><div className="ops-tools">{client&&form("service","Open ticket",<>{choose("type","Type",["Complaint","After-sales"])}{input("title","Subject")}{notes("note","Details")}</>)}</div>
      <Metrics items={{Open:tickets.filter(t=>t.state==="Open").length,"In progress":tickets.filter(t=>t.state==="In progress").length,Resolved:tickets.filter(t=>t.state==="Resolved").length}}/>
      <Cards items={tickets}>{r=><><small>{r.name} · {r.type} · {r.state}</small><h3>{r.title}</h3><p>{r.note}</p>{r.response&&<p>{r.reviewer} · {r.response}</p>}
        {manager&&r.state!=="Resolved"&&form("respond","Update ticket",<>{choose("state","Status",["In progress","Resolved"])}{notes("response","Response to customer")}</>,r.id)}
        {r.rating?<strong>{r.rating}/5 · {r.comment}</strong>:client&&r.state==="Resolved"&&form("rate","Rate support",<>{input("rating","Rating (1–5)","number",{min:1,max:5})}{notes("comment","Feedback")}</>,r.id)}
      </>}</Cards></>;
  }
  if(page==="Financial overview"){
    const summary=data.branches.map(b=>{
      const ledger=data.rows.filter(r=>r.branch===b.id&&visible(r)&&(r.paidOn||r.created)?.startsWith(month));
      const sum=(kind,state)=>ledger.filter(r=>r.kind===kind&&r.state===state).reduce((n,r)=>n+r.cents,0);
      const income=sum("Payment","Paid"),cost=sum("Expense","Paid")+sum("Commissions","Paid");
      return {id:b.id,name:b.name,income,cost,net:income-cost,unmatched:ledger.filter(r=>r.kind==="Payment"&&!r.matched).length,budget:data.operations.find(r=>r.kind==="Budget"&&r.branch===b.id&&r.month===month)?.cents};
    });
    const current=summary.find(b=>b.id===branch);
    if(!current)return <p>Select a branch to view financial records.</p>;
    panel=<Financials key={branch} {...{data,branch,month,setMonth,hideDemo,save,refresh}}><div className="ops-tools"><input type="month" aria-label="Reporting month" value={month} onChange={e=>setMonth(e.target.value||today().slice(0,7))}/>
      {money&&form("budget","Set branch budget",<>{input("month","Month","month",{defaultValue:month})}{amount}</>)}
      <button onClick={()=>printTable(company.name+" · Cash flow "+month,["Branch","Receipts","Outflows","Net"],summary.map(b=>[b.name,...[b.income,b.cost,b.net].map(rupees)]))}>Print cash flow</button></div>
      <Metrics items={{Receipts:rupees(current.income),Outflows:rupees(current.cost),"Net cash":rupees(current.net),"Budget left":current.budget?rupees(current.budget-current.cost):"—"}}/>
      <small>Cash basis · Recorded payments less paid expenses and commissions. Excludes booking transfers and payroll unless posted separately. Unmatched receipts are included.</small>
      <Cards items={summary}>{b=><><h3>{b.name}</h3><strong>{rupees(b.net)} net</strong><p>{rupees(b.income)} in · {rupees(b.cost)} out</p><small>{b.unmatched} unmatched receipts</small></>}</Cards></Financials>;
  }
  return <section className="ops-board">{panel}</section>;
}
