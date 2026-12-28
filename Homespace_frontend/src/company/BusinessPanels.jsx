
import {FormButton} from "./Organization";
import {belongs,allowed,controls,operations} from "../../business-server/companyPolicy.mjs";
import {outsiders,today} from "../../business-server/companyRules.mjs";
import {rupees} from "./api";
import {useText} from "./language";
import "./businessPanels.css";

export function Fields({schema,defaults={}}){
  return <div className="co-fields">{schema.map(([key,label,type="text",required=false])=>
    <label key={key}>{label}
      {Array.isArray(type)?<select name={key} required={required} defaultValue={defaults[key]||""}>
        <option value="">Choose…</option>{type.map(p=><option value={p.id} key={p.id}>{p.name||p.title}</option>)}
      </select>:<input name={key} type={type} required={required} defaultValue={defaults[key]??""} step={type==="number"?"0.01":undefined}/>}
    </label>)}</div>;
}
const values=e=>Object.fromEntries(new FormData(e.currentTarget));
export function Employee({person,people,save,user}){
  const p=person.profile||{};
  const managers=people.filter(m=>m.role==="Manager"&&m.id!==person.id&&belongs(m,person.branch));
  return <details><summary>Employee profile</summary>
    {p.photo&&<img width="80" height="80" src={p.photo} alt={person.name} referrerPolicy="no-referrer"/>}
    {user.role==="Admin"&&<form className="co-stack" onSubmit={e=>{e.preventDefault();save({...values(e),action:"profile",id:person.id});}}>
      <Fields defaults={{...p,employeeId:p.employeeId||person.id.slice(0,8)}} schema={[
        ["employeeId","Employee ID","text",true],["photo","Photo URL","url"],["phone","Mobile","tel"],
        ["designation","Designation"],["department","Department"],["manager","Reporting manager",managers],
        ["territory","Additional branches, cities and areas (profile only)"],["joined","Joining date","date"],
        ["target","Monthly target ₹","number"],["commission","Commission %","number"]
      ]}/>
      <button>Save profile</button>
    </form>}
  </details>;
}

export function Permissions({people,save}){
  return <div className="co-grid">{people.filter(p=>controls[p.role]).map(p=>
    <form className="co-card" key={p.id} onSubmit={e=>{
      e.preventDefault();const fields=values(e);
      save({action:"permissions",id:p.id,grants:Object.fromEntries(controls[p.role].map(key=>[key,fields[key]==="on"]))});
    }}>
      <h3>{p.name}</h3><small>{p.role} {p.demo?"· Demo":""}</small>
      {controls[p.role].map(key=><label className="hs-demo" key={key}><input type="checkbox" name={key} defaultChecked={allowed(p,key)}/>{key}</label>)}
      <button>Save permissions</button>
    </form>)}</div>;
}

export function Operations({page,rows,people,branch,user,save,company}){
  const t=useText();
  const base=page==="Rent collection"?"Agreements":page;
  const staff=people.filter(p=>p.enabled&&belongs(p,branch));
  const items=rows.filter(r=>r.kind===base);
  if(page==="Company settings")return <form className="co-card" onSubmit={e=>{e.preventDefault();save({...values(e),action:"settings"});}}>
    <Fields defaults={company.settings} schema={[["phone","Business phone"],["website","Website","url"],["address","Registered office"],["target","Monthly company target ₹","number"]]}/>
    <button>Save company settings</button>
  </form>;
  if(page==="Roles & permissions")return <Permissions people={people} save={save}/>;
  if(!operations[base])return null;
  const schema=[["title","Name or reference","text",true],["details","Description / contact"],["due",base==="Agreements"?"Lease expiry / move-out":"Date","date",true]];
  if(["Bookings","Agreements","Maintenance"].includes(base))schema.push(["property","Property",rows.filter(r=>r.kind==="Property"),true]);
  if(["Attendance","Commissions"].includes(base))schema.push(["employee","Employee",staff.filter(p=>!outsiders.includes(p.role)),true]);
  if(["Commissions","Bookings","Agreements"].includes(base))schema.push(["amount",base==="Agreements"?"Monthly rent ₹":"Amount ₹","number",true]);
  if(base==="Leave"){
    schema[2][1]="Through";
    schema.splice(2,0,["start","First day","date",true]);
  }
  if(base==="Documents")schema.push(["url","Private document link","url",true]);
  if(base==="Agreements")schema.push(["start","Lease start / move-in","date",true],["deposit","Deposit ₹","number"],["client","Tenant",staff.filter(p=>p.role==="Tenant"),true],["owner","Owner",staff.filter(p=>p.role==="Owner"),true]);
  const rent=page==="Rent collection";
  const shift=items.find(r=>r.employee===user.id&&r.due===today());
  const edit=!user.readOnly&&(base!=="Attendance"||["Admin","Manager","HR"].includes(user.role))&&(base!=="Commissions"||allowed(user,"Manage payments"));
  const bills=rows.filter(r=>r.kind==="Invoice"&&r.agreement);
  const sum=(list)=>rupees(list.reduce((s,r)=>s+r.cents,0));
  return <>
    {base==="Attendance"&&!user.readOnly&&<div className="co-actions">
      <strong>Today · {today()}</strong>
      {!shift?<button className="co-primary" onClick={()=>save({action:"clock",branch,direction:"in"})}>Check in</button>:
        shift.checkIn&&!shift.checkOut?<button onClick={()=>save({action:"clock",branch,direction:"out"})}>Check out</button>:<span>Attendance recorded</span>}
    </div>}
    {rent && <div className="co-card"><h3>Owner statements</h3>
      {people.filter(p=>p.role==="Owner").map(p=>{
        const list=bills.filter(r=>r.owner===p.id);
        return <div key={p.id}>{p.name} · Collected {sum(list.filter(r=>r.state==="Paid"))} · Outstanding {sum(list.filter(r=>r.state==="Due"))}</div>;
      })}
      <p>Generate one invoice per month per agreement. Record payments in Invoices.</p>
    </div>}
    {!rent&&edit&&<FormButton primary drawer={["Agreements","Documents"].includes(base)} label={"+ "+t(page)} save={save}
      build={values=>({...values,action:"operation",branch,kind:base})}>
      <Fields schema={schema} defaults={{due:today()}}/>
    </FormButton>}
    <div className="co-grid">{items.map(r=><article className="co-card" key={r.id}>
      <div className="co-heading"><h3>{r.title}</h3><span className="co-badge">{t(r.state)}</span></div>
      <span>{r.start&&r.start+" → "}{r.due} {r.demo&&"· Demo"}</span>
      <p>{[r.requester,r.details,rows.find(x=>x.id===r.property)?.title,...people.filter(p=>[r.employee,r.client,r.owner].includes(p.id)).map(p=>p.name)].filter(Boolean).join(" · ")}</p>
      {r.checkIn&&<small>In · {new Date(r.checkIn).toLocaleTimeString()} {r.checkOut&&" / Out · "+new Date(r.checkOut).toLocaleTimeString()}</small>}
      {r.cents!=null&&<strong>{rupees(r.cents)} {r.deposit!=null&&" · Deposit "+rupees(r.deposit)}</strong>}
      {r.url&&<a href={r.url} target="_blank" rel="noreferrer">Open document</a>}
      {rent?r.state==="Active"&&allowed(user,"Manage payments")&&<form className="co-stack" onSubmit={e=>{e.preventDefault();save({action:"rent",id:r.id,...values(e)});}}>
        <label>Rent due date<input type="date" name="due" min={r.start} max={r.due} required/></label><button>Generate rent invoice</button>
      </form>:edit&&(base!=="Leave"||(["Admin","Manager","HR"].includes(user.role)&&r.assignee!==user.id&&r.state==="Pending"))&&(base!=="Bookings"||allowed(user,"Approve bookings"))&&(base!=="Support"||["Manager","Admin"].includes(user.role))&&
        <select aria-label={"Status for "+r.title} value={r.state} onChange={e=>save({action:"transition",id:r.id,state:e.target.value})}>
          {operations[base].map(state=><option key={state} value={state}>{t(state)}</option>)}
        </select>}
    </article>)}</div>
    {!items.length&&<p>{rent?"Create a lease in Agreements to collect rent.":t("No matching records in this branch.")}</p>}
  </>;
}

export {Pipeline} from "./Pipeline";
