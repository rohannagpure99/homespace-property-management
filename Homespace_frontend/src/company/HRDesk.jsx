import {useState} from "react";
import {FormButton,Invite} from "./Organization";
import {printTable} from "./printTable";
import {today,outsiders} from "../../business-server/companyRules.mjs";
import Paged from "./Paged";
import "./hr.css";

function Hierarchy({staff,office,teams}){
  const root=office.manager;
  const managers=staff.filter(p=>p.role==="Manager");
  const groups=new Map(managers.map(m=>[m.id,[]]));
  groups.set("",[]);
  for(const p of staff.filter(p=>p.role!=="Manager")){
    const manager=p.profile?.manager||p.reportingManager;
    groups.get(groups.has(manager)?manager:"").push(p);
  }
  return <section className="hr-tree">
    <div className="hr-root"><strong>{office.name}</strong><span>{staff.length} employees · {managers.length} managers</span></div>
    <div className="co-grid">{[...groups].map(([key,list])=>{
      const manager=managers.find(m=>m.id===key);
      if(!key&&!list.length&&managers.length)return null;
      return <article className="co-card" key={key}><small>{key&&key===root?"Branch manager":key?"Manager":"Reporting manager"}</small>
        <h3>{manager?.name||"Unassigned"}</h3>
        <ul>{list.map(p=><li key={p.id}><strong>{p.name}</strong><small>{p.profile?.designation||p.role} {p.profile?.department}</small></li>)}</ul>
        {!list.length&&<small>No direct reports</small>}
      </article>;
    })}</div>
    {teams.filter(t=>!t.demo).map(t=><article className="co-card" key={t.id}><h3>{t.name}</h3>
      <p>Team leader · {staff.find(p=>p.id===t.leader)?.name||"Unassigned"}</p>
      {staff.filter(p=>t.members.includes(p.id)).map(p=><span key={p.id} className="hr-tag">{p.name}</span>)}</article>)}
  </section>;
}
function Letter({row:r,company,office,appointment}){
  const title=appointment?"Appointment letter":"Offer letter";
  return <button onClick={()=>printTable(company.name+" · "+title,["Dear "+r.name,appointment?"We confirm your appointment as "+r.job+".":"We are pleased to offer you the position of "+r.job+"."],
    [["Date",appointment?r.appointed:r.offered],["Department",r.department],["Work location",office.name],["Joining date",r.start],["Monthly salary","₹"+r.salary.toLocaleString("en-IN")],["Terms",r.terms],["Issued by",appointment?r.signer:r.issuer],["Employee signature","________________________"]])}>{title} · PDF</button>;
}
const field=(key,label,type="text",options={})=><label>{label}<input name={key} required type={type} maxLength={120} {...options}/></label>;
const note=(key,label)=><label>{label}<textarea name={key} required rows={3} maxLength={600}/></label>;
export default function HRDesk({page,data,branch,people,office,save,go,mail}){
  const {user,company}=data;
  const admin=user.role==="Admin",manage=admin||user.role==="HR";
  const staff=people.filter(p=>p.enabled&&p.role!=="Admin"&&!outsiders.includes(p.role));
  const reports=staff.filter(p=>p.id!==user.id&&(manage||user.role==="Manager"&&p.reportingManager===user.id));
  const [query,search]=useState("");
  const [status,filter]=useState("");
  if(page==="Hierarchy")return <Hierarchy {...{office,staff}} teams={data.calling?.find(b=>b.branch===branch)?.teams||[]}/>;
  const reviews=page==="Appraisals",exits=page==="Exits",letters=page==="Letters";
  const list=(data.hr||[]).filter(r=>r.branch===branch&&r.kind===(reviews?"review":exits?"exit":"candidate")&&(!letters||r.offered));
  const activeStatus=list.some(r=>r.state===status)?status:"";
  const results=list.filter(r=>(!activeStatus||r.state===activeStatus)&&[r.name,r.job,r.department,r.period,r.email].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const form=(op,label,children,id)=>!user.readOnly&&<FormButton primary={!id} label={label} submit={label} save={save} build={values=>({...values,action:"hr",op,branch,id})}>{children}</FormButton>;
  const candidate=r=><>
    {r.offered&&<Letter {...{company,office}} row={r}/>}
    {r.appointed&&<Letter {...{company,office}} row={r} appointment/>}
    {["Applied","Interview"].includes(r.state)&&form("interview",r.when?"Reschedule":"Schedule interview",<>
      {field("when","Interview time (IST)","datetime-local",{defaultValue:r.when})}{field("interviewer","Interviewer","text",{defaultValue:r.interviewer})}{field("venue","Venue or meeting link","text",{defaultValue:r.venue})}</>,r.id)}
    {r.state==="Interview"&&form("select","Select candidate",note("feedback","Interview feedback"),r.id)}
    {["Applied","Interview","Selected"].includes(r.state)&&form("reject","Reject",note("reason","Reason"),r.id)}
    {r.state==="Selected"&&form("offer","Issue offer",<>
      {field("start","Joining date","date",{min:today()})}{field("salary","Monthly salary (₹)","number",{min:1,max:999999999})}{note("terms","Employment terms")}</>,r.id)}
    {r.state==="Offered"&&<>{form("accept","Record acceptance",<p>Confirm that {r.name} accepted this offer.</p>,r.id)}
      {form("decline","Record decline",<p>Confirm that {r.name} declined this offer.</p>,r.id)}</>}
    {r.state==="Accepted"&&form("appoint","Issue appointment",<p>Confirm {r.name} as {r.job} from {r.start}. Account setup is a separate step.</p>,r.id)}
    {r.state==="Appointed"&&<Invite jobs={company.jobs} {...{office,people,user,save,mail}} candidate={r}/>}
  </>;
  const exit=r=>r.employee===user.id?r.state==="Submitted"&&form("withdraw","Withdraw",<p>Withdraw your resignation?</p>,r.id):manage&&<>
    {r.state==="Submitted"&&["approve","reject"].map(op=><span key={op}>{form(op,op==="approve"?"Approve":"Reject",note("decision","Review comments"),r.id)}</span>)}
    {r.state==="Approved"&&form("clear","Confirm clearance",<>
      {Object.entries({handover:"Work handed over",assets:"Assets returned",settlement:"Final settlement verified"}).map(([k,v])=><label key={k} className="hr-check"><input name={k} type="checkbox" required/>{v}</label>)}
      {note("clearance","Handover and settlement reference")}</>,r.id)}
    {admin&&r.state==="Cleared"&&form("finish","Complete exit",<p>This disables {r.name} across all branches and revokes active sessions and invitation links immediately.</p>,r.id)}
  </>;
  return <section className="hr-board">
    <div className="hr-bar">
      <div><strong>{office.name} · {results.length} of {list.length}</strong><small>{reviews?"Published reviews are visible to employees.":exits?"Resignation, handover and access closure":letters?"Print or save as PDF. Share letters manually.":"Interviews use India time."}</small></div>
      {page==="Recruitment"&&form("apply","Add candidate",<div className="co-fields">{field("name","Full name")}{field("email","Email","email")}{field("department","Department")}{field("job","Position")}</div>)}
      {letters&&<button onClick={()=>go("Recruitment")}>Open recruitment</button>}
      {reviews&&!!reports.length&&form("review","Publish appraisal",<>
        <label>Employee<select name="employee" required defaultValue=""><option value="">Choose employee</option>{reports.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <div className="co-fields">{field("period","Review quarter","text",{pattern:"[0-9]{4}-Q[1-4]",placeholder:"2026-Q4"})}{field("rating","Rating out of 5","number",{min:1,max:5})}</div>
        {note("feedback","Performance feedback")}{note("goals","Next quarter goals")}</>)}
      {exits&&!admin&&user.branch===branch&&form("resign","Submit resignation",<>{field("last","Last working day","date",{min:today()})}{note("reason","Reason")}</>)}
    </div>
    <div className="hr-filters"><input type="search" aria-label="Search records" placeholder="Search by name or keyword" value={query} onChange={e=>search(e.target.value)}/>
      <select aria-label="Status" value={activeStatus} onChange={e=>filter(e.target.value)}><option value="">All statuses</option>{[...new Set(list.map(r=>r.state))].map(s=><option key={s}>{s}</option>)}</select></div>
    <Paged items={results} empty={"No matching "+page.toLowerCase()+" records."}>{part=><div className="co-grid">{part.map(r=><article key={r.id} className="co-card hr-item">
      <div className="hr-bar"><h3>{r.name}</h3><span className="hr-tag">{r.state}</span></div>
      <strong>{reviews?r.period+" · "+r.rating+"/5 · "+r.reviewer:exits?"Last day · "+r.last:r.department+" · "+r.job}</strong>
      {r.email&&<small>{r.email}</small>}
      {r.when&&<p>{r.when.replace("T"," ")} IST · {r.interviewer} · {r.venue}</p>}
      {Object.entries({feedback:"Feedback",goals:"Goals",response:"Response",reason:"Reason",decision:"Review",clearance:"Clearance"}).map(([k,v])=>r[k]&&<p key={k}><b>{v}</b> · {r[k]}</p>)}
      <details><summary>Activity · {r.history.length}</summary>{r.history.map((h,i)=><small key={i}>{h.state} · {h.by} · {new Date(h.time).toLocaleDateString("en-IN")}</small>)}</details>
      <div className="hr-actions">{reviews?r.state==="Published"&&r.employee===user.id&&form("acknowledge","Acknowledge",note("response","Your response"),r.id):exits?exit(r):candidate(r)}</div>
    </article>)}</div>}</Paged>
  </section>;
}
