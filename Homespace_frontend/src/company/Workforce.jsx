import {fieldModes} from "../../business-server/operations.mjs";
import {BranchCalendar,AttendanceReport} from "./BranchCalendar";
import {useState} from "react";
import {allowed,controls,workModes,hoursWorked,leaveDefaults,leaveDays} from "../../business-server/companyPolicy.mjs";
import {today,outsiders} from "../../business-server/companyRules.mjs";
import {FormButton} from "./Organization";
import {Fields} from "./BusinessPanels";
import {useText} from "./language";
import "./workforce.css";

const choices=list=>list.map(id=>({id,name:id}));
const time=value=>value?new Date(value).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit"}):"—";
export function Totals({values}){
  const t=useText();
  return <div className="co-metrics org-totals">{Object.entries(values).map(([key,value])=>
    <article key={key}>{t(key)}<strong>{value}</strong></article>)}</div>;
}

export function StaffSummary({people,rows,save,user,children}){
  const staff=people.filter(p=>!outsiders.includes(p.role));
  const active=staff.filter(p=>p.enabled);
  return <>
    <Totals values={{Employees:staff.length,Active:active.length,"Awaiting approval":staff.filter(p=>p.onboarding==="Awaiting approval").length,
      "On leave":staff.filter(p=>onLeave(rows,p.id,today())).length}}/>
    <div className="co-actions org-actions">
      {children}
      {user.role==="Admin"&&<FormButton label="Add designation" save={save} build={v=>({...v,action:"job"})}>
        <Fields schema={[["department","Department","text",true],["designation","Designation","text",true]]}/>
        <small>Available to all branches when adding employees.</small>
      </FormButton>}
    </div>
    <div className="co-actions org-departments">
      {[...new Set(staff.map(p=>p.profile?.department).filter(Boolean))].map(d=>
        <span className="co-badge" key={d}>{d} · {staff.filter(p=>p.profile?.department===d).length}</span>)}
    </div>
  </>;
}

export function AccessMatrix({people,save}){
  const [filter,setFilter]=useState("");
  const [role,setRole]=useState("");
  const staff=people.filter(p=>!outsiders.includes(p.role)&&(!role||role===p.role)&&
    [p.name,p.email,p.profile?.designation].join(" ").toLowerCase().includes(filter.toLowerCase()));
  return <section className="co-card org-panel">
    <div className="co-heading"><h3>Employee access · {staff.length}</h3><span className="co-badge">Individual permissions</span></div>
    <p>Changes apply to this employee across their assigned branches. Branch access is managed under Employees.</p>
    <div className="co-fields"><input aria-label="Search employees" placeholder="Search name, email or designation" value={filter} onChange={e=>setFilter(e.target.value)}/>
      <select aria-label="Filter role" value={role} onChange={e=>setRole(e.target.value)}><option value="">All roles</option>{["Admin",...Object.keys(controls)].map(r=><option key={r}>{r}</option>)}</select></div>
    {staff.map(p=><div className="org-line" key={p.id}>
      <div><strong>{p.name}</strong><small>{p.role} · {p.enabled?p.readOnly?"Read only":"Active":"Inactive"}</small></div>
      {controls[p.role]?<FormButton drawer label="Edit permissions" title={p.name+" · "+p.role} save={save}
        build={v=>({action:"permissions",id:p.id,grants:Object.fromEntries(controls[p.role].map(k=>[k,v[k]==="on"]))})}>
        <p>Choose the actions available to this employee. Read-only and inactive status override editing rights.</p>
        {controls[p.role].map(k=><label className="org-switch" key={k}>{k}<input type="checkbox" name={k} defaultChecked={allowed({...p,readOnly:false},k)}/></label>)}
      </FormButton>:<span className="co-badge">Full administrator access</span>}
    </div>)}
    {!staff.length&&<p>No employees match these filters.</p>}
  </section>;
}

function onLeave(rows,id,day){
  return rows.some(r=>r.kind==="Leave"&&r.state==="Approved"&&r.assignee===id&&r.start<=day&&r.due>=day);
}

function Clock({rows,office,save,shift}){
  const [mode,setMode]=useState("Office");
  const [error,setError]=useState("");
  const [waiting,setWaiting]=useState(false);
  const visits=rows.filter(r=>r.kind==="Visit"&&r.due===today()&&!["Completed","Cancelled"].includes(r.state));
  async function punch(direction,visit){
    const input={action:"clock",direction,branch:office.id,mode,visit};
    setError("");setWaiting(true);
    try{
      if(direction==="in"&&(fieldModes.includes(mode)||mode==="Office"&&office.radius)){
        const {coords}=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{timeout:10000,enableHighAccuracy:true}));
        input.accuracy=coords.accuracy;input.latitude=coords.latitude;input.longitude=coords.longitude;
      }
      await save(input,setError);
    }catch{setError("Location unavailable. Allow location access and try again.");}
    finally{setWaiting(false);}
  }
  return <section className="co-card org-panel">
    <div className="co-heading"><h3>My shift</h3><span className="co-badge">{shift?.due||today()} · IST</span></div>
    {shift?<div className="co-actions"><strong>{shift.mode||shift.state} · {time(shift.checkIn)} – {time(shift.checkOut)}</strong>
      {shift.checkIn&&!shift.checkOut&&<>
        <button disabled={waiting} onClick={()=>punch(shift.breakStart?"resume":"break")}>{shift.breakStart?"End break":"Start break"}</button>
        <button className="co-primary" disabled={waiting||!!shift.breakStart} onClick={()=>punch("out")}>Check out</button></>}
    </div>:<form className="co-actions" onSubmit={e=>{e.preventDefault();punch("in",new FormData(e.currentTarget).get("visit"));}}>
      <select aria-label="Work location" value={mode} onChange={e=>setMode(e.target.value)}>{workModes.map(m=><option key={m}>{m}</option>)}</select>
      {mode==="Site visit"&&<select required name="visit" aria-label="Today's site visit"><option value="">{visits.length?"Choose visit":"No visits today"}</option>{visits.map(v=><option key={v.id} value={v.id}>{v.title}</option>)}</select>}
      <button className="co-primary" disabled={waiting}>Check in</button>
      {fieldModes.includes(mode)&&<small>Check-in saves a rounded GPS point and accuracy for your attendance record.</small>}
      {mode==="Office"&&!!office.radius&&<small>Checks your location within {office.radius} m. Coordinates are not saved.</small>}
    </form>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}

function MonthGrid({month,rows,user,office}){
  if(!month)return null;
  const first=new Date(month+"-01T00:00:00Z");
  const length=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
  const days=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  return <details className="co-card"><summary>My attendance calendar · {month}</summary>
    <div className="org-month">{days.map(d=><strong key={d}>{d.slice(0,3)}</strong>)}
      {Array.from({length},(_,i)=>{
        const date=month+"-"+String(i+1).padStart(2,"0");
        const record=rows.find(r=>r.kind==="Attendance"&&r.due===date&&r.employee===user.id);
        const holiday=office.holidays?.find(h=>h.day===date);
        const status=onLeave(rows,user.id,date)?"Leave":record?.state||(holiday?"Holiday":"")||(office.weeklyOff===days[(first.getUTCDay()+i)%7]?"Off":"");
        return <div key={date} title={[date,status,holiday?.title].filter(Boolean).join(" · ")} data-state={status} style={i===0?{gridColumnStart:first.getUTCDay()+1}:undefined}>{i+1}<small>{status.slice(0,3)}</small></div>;
      })}
    </div>
    <small>Pre · Present / Abs · Absent / Lea · Leave / Off · Weekly holiday / Hol · Branch holiday</small>
  </details>;
}

export function TimeDesk({page,rows,people,branch,user,save,company,office}){
  const [month,setMonth]=useState(today().slice(0,7));
  const [query,setQuery]=useState("");
  const [status,setStatus]=useState("");
  const leave=page==="Leave";
  const owner=user.role==="Admin";
  const staff=people.filter(p=>p.role!=="Admin"&&!outsiders.includes(p.role)&&p.enabled);
  const name=r=>people.find(p=>p.id===r.employee)?.name||r.requester||r.title;
  const items=rows.filter(r=>r.kind===page);
  const visible=items.filter(r=>(!month||((r.start||r.due).slice(0,7)<=month&&r.due.slice(0,7)>=month))&&(!status||r.state===status)&&
    [name(r),r.title,r.mode].join(" ").toLowerCase().includes(query.toLowerCase()));
  const shifts=items.filter(r=>r.due===today());
  const shift=items.find(r=>r.employee===user.id&&r.checkIn&&!r.checkOut)||shifts.find(r=>r.employee===user.id);
  const policy=company.leavePolicy||leaveDefaults;
  const types=[...Object.keys(policy),"Half day","Unpaid"];
  const year=month.slice(0,4)||today().slice(0,4);
  const totals=owner&&leave?Object.fromEntries(["Pending","HR review","Approved","Rejected"].map(state=>[state,visible.filter(r=>r.state===state).length])):leave?Object.fromEntries(Object.entries(policy).map(([k,n])=>[k,n-(company.leaveUsed?.[year]?.[k]||0)])):
    {...(owner?{"Active employees":staff.length,"Absent today":shifts.filter(r=>r.state==="Absent").length,"Pending corrections":items.filter(r=>r.correction?.state==="Pending").length}:{}),"Present today":shifts.filter(r=>r.state==="Present").length,"Late arrivals":shifts.filter(r=>r.late).length,
    "Field work":shifts.filter(r=>["Site visit","Client meeting","Field marketing"].includes(r.mode)).length,"On leave":staff.filter(p=>onLeave(rows,p.id,today())).length};
  return <>
    {leave&&!owner&&<h3>My leave balance · {year}</h3>}
    <Totals values={totals}/>
    {!leave&&!owner&&!user.readOnly&&<Clock {...{rows,office,save,shift}}/>}
    <div className="co-actions org-actions">
      {leave&&!owner&&!user.readOnly&&<FormButton drawer primary label="Apply for leave" save={save} submit="Submit request" build={v=>({...v,title:v.leaveType+" leave",action:"operation",kind:"Leave",branch})}>
        <Fields defaults={{start:today(),due:today()}} schema={[["leaveType","Leave type",choices(types),true],["start","First day","date",true],["due","Through","date",true],["details","Reason","text",true]]}/>
        <small>Days include weekends. Half days are tracked separately. Split requests across calendar years.</small>
      </FormButton>}
      {leave&&user.role==="Admin"&&<FormButton label="Annual allowances" save={save} build={v=>({...v,action:"leavePolicy"})}>
        <Fields defaults={policy} schema={Object.keys(policy).map(k=>[k,k+" (days)","number",true])}/>
        <small>Applies to all branches and calendar years.</small>
      </FormButton>}
      {!leave&&!owner&&!user.readOnly&&<FormButton label="Correct missed punch" save={save} build={v=>({...v,action:"correction",branch})}>
        <Fields schema={[["due","Shift date","date",true],["start","Check-in (IST)","time",true],["end","Check-out (IST)","time",true],["reason","Reason","text",true]]}/>
      </FormButton>}
      {!leave&&allowed(user,"Record attendance")&&<FormButton label="Record attendance" save={save} build={v=>({...v,title:staff.find(p=>p.id===v.employee)?.name,action:"operation",kind:"Attendance",branch})}>
        <Fields defaults={{due:today()}} schema={[["employee","Employee",staff.filter(p=>p.branch),true],["due","Date","date",true],["state","Status",choices(["Present","Absent"]),true]]}/>
      </FormButton>}
    </div>
    {!leave&&<BranchCalendar {...{office,user,save,month}}/>}
    {!leave&&!owner&&<MonthGrid {...{month,rows,user,office}}/>}
    <section className="co-card org-panel">
      <h3>{leave?"Leave requests":"Attendance register"} · {visible.length}</h3>
      <div className="co-fields"><input placeholder="Search records" aria-label="Search records" value={query} onChange={e=>setQuery(e.target.value)}/>
        <input type="month" aria-label="Month" value={month} onChange={e=>setMonth(e.target.value)}/>
        <select aria-label="Filter status" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{[...new Set(items.map(r=>r.state))].map(s=><option key={s}>{s}</option>)}</select></div>
      {!leave&&<AttendanceReport rows={visible} month={month} user={user}/>}
      {!visible.length&&<p>No matching records. Clear the month to see all dates.</p>}
      {visible.map(r=><div className="org-line" key={r.id}>
        <div><strong>{name(r)}</strong><small>{leave?r.title:r.mode||"Manual entry"} · {r.start&&r.start+" → "}{r.due}</small>
          {leave&&<small>{leaveDays(r)} days · {r.details}</small>}
          {r.reviews?.map((v,i)=><small key={i}>{v.by} · {v.state} · {v.comment}</small>)}
          {r.correction&&<small>Correction · {time(r.correction.checkIn)} – {time(r.correction.checkOut)} · {r.correction.reason} · {r.correction.state}</small>}
          {r.checkIn&&<small>{time(r.checkIn)} – {time(r.checkOut)} · {hoursWorked(r)} {r.late&&" · Late"}{r.early&&" · Early departure"}{r.breakStart&&" · On break"}</small>}
        </div>
        <span className="co-badge" data-status={r.state}>{r.state}</span>
        {r.correction?.state==="Pending"&&r.employee!==user.id&&allowed(user,"Record attendance")&&<FormButton label="Review correction" save={save} build={v=>({...v,action:"reviewCorrection",id:r.id})}>
          <Fields schema={[["state","Decision",choices(["Approved","Rejected"]),true]]}/>
        </FormButton>}
        {leave&&user.role==="HR"&&r.waitingForManager&&<small>Reporting manager review pending</small>}
        {leave&&allowed(user,"Review leave")&&r.assignee!==user.id&&["Pending","HR review"].includes(r.state)&&
          (user.role!=="Manager"||r.state==="Pending"&&[undefined,"",user.id].includes(people.find(p=>p.id===r.assignee)?.reportingManager))&&
          <FormButton label="Review" title={name(r)+" · "+r.title} save={save} build={v=>({...v,action:"transition",id:r.id})}>
            <Fields schema={[["state","Decision",choices(r.waitingForManager?["Rejected"]:["Approved","Rejected"]),true],["comment","Review comment"]]}/>
          </FormButton>}
      </div>)}
    </section>
  </>;
}
