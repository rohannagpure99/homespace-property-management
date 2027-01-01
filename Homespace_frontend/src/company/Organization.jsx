import ViewButtons from "./ViewButtons";
import {Totals} from "./Workforce";
import {ChangePassword} from "./PasswordFields";
import {useEffect,useRef,useState} from "react";
import {X,Building2,UserPlus} from "lucide-react";
import {allowed,belongs} from "../../business-server/companyPolicy.mjs";
import {outsiders,titles} from "../../business-server/companyRules.mjs";
import {Fields} from "./BusinessPanels";
import {useText} from "./language";
import "./organization.css";

export function FormDialog({title,close,children,error,drawer=false,trackChanges=true}){
  const ref=useRef(null);
  const [dirty,change]=useState(false);
  const t=useText();
  useEffect(()=>{
    const panel=ref.current;
    panel.showModal();
    return ()=>panel.close();
  },[]);
  function cancel(){
    if(!dirty||window.confirm(t("Discard unsaved changes?")))close();
  }
  return <dialog ref={ref} aria-label={title} className={"hs-dialog"+(drawer?" drawer":"")}
    onChange={()=>{if(trackChanges)change(true);}} onCancel={e=>{e.preventDefault();cancel();}}>
    <header><h2>{title}</h2><button type="button" aria-label={t("Close")} onClick={cancel}><X size={18}/></button></header>
    {children(cancel)}
    {error&&<p role="alert">{error}</p>}
  </dialog>;
}

export function FormButton({label,title,save,build,children,primary,drawer,submit="Save",icon,steps}){
  const [open,toggle]=useState(false);
  const [step,setStep]=useState(0);
  const [review,setReview]=useState([]);
  const [sending,setSending]=useState(false);
  const next=steps&&step<steps.length;
  const [error,setError]=useState("");
  const t=useText();
  async function send(e){
    e.preventDefault();
    if(next){
      const fields=[...e.currentTarget.querySelectorAll("input,select,textarea")];
      if(fields.some(el=>!el.closest("[hidden]")&&!el.reportValidity()))return;
      setReview(fields.filter(el=>el.value).map(el=>[el.labels[0]?.firstChild.textContent||el.name,el.selectedOptions?.[0]?.textContent||el.value]));
      setStep(step+1);
      e.currentTarget.querySelector(".hs-form-content").scrollTop=0;
      return;
    }
    const form=new FormData(e.currentTarget);
    if(sending)return;
    setSending(true);
    try{
      if(await save(build(Object.fromEntries(form),form),setError))toggle(false);
    }finally{setSending(false);}
  }
  return <>
    <button type="button" className={primary?"co-primary":""} onClick={()=>{setStep(0);setError("");toggle(true);}}>{icon}{t(label)}</button>
    {open&&<FormDialog title={t(title||label)} close={()=>toggle(false)} error={error} drawer={drawer}>
      {cancel=><form noValidate={!!steps} onSubmit={send}><div className="hs-form-content">
        {steps?<><strong>{step+1} / {steps.length+1} · {steps[step]||"Review invitation"}</strong>
          {children.map((part,i)=><div className="org-step" hidden={step!==i} key={i}>{part}</div>)}
          {!next&&<>{review.map(([k,v])=><div className="org-line" key={k}><strong>{k}</strong>{v}</div>)}
            <small>Staff set a password before HR or Super Admin approves access.</small></>}
        </>:children}</div>
        <footer><button type="button" disabled={sending} onClick={cancel}>{t("Cancel")}</button>{steps&&step>0&&<button type="button" disabled={sending} onClick={()=>setStep(step-1)}>{t("Back")}</button>}<button className="co-primary" disabled={sending} aria-busy={sending}>{t(sending?"Saving…":next?"Continue":submit)}</button></footer>
      </form>}
    </FormDialog>}
  </>;
}

export function Invite({jobs,office,people,user,save,clientRole,mail,candidate}){
  const t=useText();
  if(!allowed(user,"Create employee")||office.enabled===false||(clientRole&&user.role!=="Admin"))return null;
  const roles=user.role==="Manager"?["Agent"]:["Manager","Agent","Team Leader","Telecaller","Accountant",...(user.role==="Admin"?["HR"]:[]),...(user.role==="Admin"&&user.id===people[0]?.id?["Admin"]:[])];
  const managers=people.filter(p=>belongs(p,office.id)&&p.enabled&&p.role==="Manager");
  return <FormButton label={candidate?"Invite hire":clientRole?"Add "+clientRole:"Add Employee"} drawer primary icon={<UserPlus size={16}/>}
    steps={clientRole?null:["Contact details","Employment","Territory and sales"]}
    submit={mail?"Send invitation":"Create invitation"} save={save}
    build={({name,email,role,...profile})=>({action:"invite",candidate:candidate?.id,branch:office.id,name,email,role:clientRole||role,profile,delivery:mail?"email":"manual"})}>
    <><p className="hs-location"><Building2 size={18}/>{t("Branch")} · {office.name}</p>
    <Fields defaults={candidate||{}} schema={[["name",t("Full name"),"text",true],["email",t("Email"),"email",true]]}/>
    {clientRole&&<small>{mail?"An invitation will be emailed automatically.":"Share the private invitation after saving."}</small>}</>
    {!clientRole&&<>
      <Fields defaults={{joined:candidate?.start}} schema={[["role",t("Role"),roles.filter(id=>!candidate||id!=="Admin").map(id=>({id,name:t(id==="Admin"?"Company Super Admin":id)})),true],["phone","Mobile","tel"],
        ["manager","Reporting manager",managers],["joined","Joining date","date"],
        ["photo","Photo URL (HTTPS)","url"]]}/>
      <JobFields candidate={candidate} jobs={jobs}/>
      <small>Staff create a password from the invitation. HR or Super Admin then approves access.</small>
    </>}
    {!clientRole&&<>
      <Fields schema={[["territory","Cities and areas"]]}/>
      <h3>Sales goals</h3>
      <Fields schema={[["target","Monthly target (₹)","number"],["commission","Commission (%)","number"]]}/>
      <small>Employee ID is generated automatically.</small>
      <small>{mail?t("An invitation will be emailed automatically."):"Share the private invitation after saving."}</small>
    </>}
  </FormButton>;
}

export function BranchForm({defaultState,office,people,user,save}){
  if(user.role!=="Admin")return null;
  const managers=people.filter(p=>p.enabled&&p.role==="Manager"&&belongs(p,office?.id));
  return <FormButton drawer primary={!office} label={office?"Edit branch":"Add branch"} save={save} submit="Save branch"
    build={values=>({...values,enabled:values.status!=="inactive",action:"branch",id:office?.id})}>
    <Fields defaults={{state:defaultState,...office,status:office?.enabled===false?"inactive":"active"}} schema={[
      ["name","Branch name","text",true],["city","City"],["state","State"],["locality","Locality"],["postcode","PIN code"],["address","Office address"],["phone","Phone","tel"],["email","Email","email"],
      ...(office?[["manager","Branch manager",managers]]:[]),
      ["status","Status",[{id:"active",name:"Active"},{id:"inactive",name:"Inactive"}],true]
    ]}/>
    <h3>Office schedule · IST</h3>
    <Fields defaults={office||{}} schema={[["opens","Opening time","time"],["closes","Closing time","time"],["weeklyOff","Weekly holiday",["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"].map(id=>({id,name:id}))],["target","Monthly target (₹)","number"]]}/>
    <h3>Office check-in area</h3><small>Optional. Leave all three fields empty to allow office check-in without location.</small>
    <div className="co-fields">{["latitude","longitude","radius"].map(k=><label key={k}>{k==="radius"?"Radius (m)":k==="latitude"?"Latitude":"Longitude"}<input type="number" name={k} step="any" defaultValue={office?.[k]}/></label>)}</div>
    <small>{office?"Inactive branches are read-only and hidden from staff.":"After saving, add employees and select a branch manager."}</small>
  </FormButton>;
}

export function Membership({person,branches,save}){
  if(!person.branch||person.demo||!["Agent","Manager","Team Leader","Telecaller","Accountant"].includes(person.role))return null;
  const active=branches.filter(b=>b.enabled!==false);
  return <FormButton label="Branch access" title={"Branch access · "+person.name} save={save}
    build={({branch},form)=>({action:"membership",id:person.id,branch,additional:form.getAll("additional")})}>
    <Fields defaults={person} schema={[["branch","Primary branch",active,true]]}/>
    <h3>Additional access</h3>
    {active.map(b=><label key={b.id} className="hs-demo"><input name="additional" type="checkbox" value={b.id} defaultChecked={person.additional?.includes(b.id)}/>{b.name}</label>)}
    <small>Changing the primary branch clears the reporting manager. Existing work stays in its original branch.</small>
  </FormButton>;
}

export function Offices({offices,defaultState,jobs,branches,data,user,people,save,mail,hideDemo,select,go}){
  const t=useText();
  const [query,search]=useState("");
  const [status,filter]=useState("");
  const [list,setList]=useState(false);
  const inOffice=(p,id)=>belongs(p,id)||(!p.branch&&id===data.branches[0]?.id);
  const employees=people.filter(p=>!outsiders.includes(p.role)&&(!hideDemo||!p.demo));
  const shown=branches.filter(b=>(!status||(b.enabled===false?"Inactive":"Active")===status)&&
    [b.name,b.city,b.locality,b.code,offices.get(b.id)].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const visibleIds=new Set(shown.map(b=>b.id));
  return <>
    <Totals values={{Branches:shown.length,Active:shown.filter(b=>b.enabled!==false).length,
      Employees:employees.filter(p=>shown.some(b=>inOffice(p,b.id))).length,
      Properties:data.rows.filter(r=>visibleIds.has(r.branch)&&r.kind==="Property"&&(!hideDemo||!r.demo)).length}}/>
    <div className="co-actions org-tools">
      <BranchForm {...{defaultState,people,user,save}}/>
      <input type="search" aria-label="Find branch" placeholder="Search branch, city, state or code" value={query} onChange={e=>search(e.target.value)}/>
      <select aria-label="Branch status" value={status} onChange={e=>filter(e.target.value)}><option value="">All statuses</option><option>Active</option><option>Inactive</option></select>
      <ViewButtons list={list} onChange={setList}/>
    </div>
    {!shown.length&&<p>No branches match your filters.</p>}
    <div className={"co-grid hs-offices"+(list?" org-list":"")}>{shown.map(b=>{
    const staff=employees.filter(p=>inOffice(p,b.id));
    const manager=staff.find(p=>p.id===b.manager&&p.enabled);
    const rows=data.rows.filter(r=>r.branch===b.id&&(!hideDemo||!r.demo));
    return <article key={b.id} className="co-card">
      <div className="co-heading"><h3>{b.name}</h3><span className="co-badge" data-status={b.enabled===false?"Inactive":"Active"}>{b.enabled===false?"Inactive":"Active"}</span></div>
      <small>{[b.code||"BR-"+b.id.slice(0,6).toUpperCase(),b.address,b.city,offices.get(b.id)||t("State not set")].filter(Boolean).join(" · ")}</small>
      <p>Manager · {manager?.name||"Unassigned"}</p>
      <div className="hs-counts">{["Employees","Property","Lead","Visit"].map(kind=><span key={kind}>
        <strong>{kind==="Employees"?staff.length:rows.filter(r=>r.kind===kind).length}</strong>{t(titles[kind]||kind)}</span>)}</div>
      <div className="hs-office-actions">
        <Invite jobs={jobs} {...{office:b,user,people,save,mail}}/>
        <button onClick={()=>{select(b.id);go("People");}}>{t("View employees")}</button>
        <button onClick={()=>{select(b.id);go("Overview");}}>{t("Open branch")}</button>
        {b.enabled!==false&&<><button onClick={()=>{select(b.id);go("Property");}}>{t("Properties")}</button>
          <button onClick={()=>{select(b.id);go("Attendance");}}>{t("Attendance")}</button></>}
        <BranchForm {...{office:b,user,people,save}}/>
      </div>
    </article>;
  })}</div></>;
}

const standardJobs={
  Management:["Director","General Manager"],Legal:["Legal Advisor"],"Property Management":["Property Manager"],"Customer Support":["Support Executive"],
  Sales:["Team Leader","Telecaller","Sales Executive","Sales Manager","Property Advisor","Real Estate Agent"],
  Leasing:["Leasing Agent","Leasing Manager"],
  Operations:["Branch Manager","Operations Executive","Site Coordinator"],
  Finance:["Accountant","Finance Manager"],
  "Human Resources":["HR Executive","HR Manager","Recruiter"],
  Administration:["Company Administrator","Director"],
  Marketing:["Marketing Executive","Marketing Manager"]
};

function JobFields({jobs=[],candidate}){
  const departments=new Map(Object.entries(standardJobs));
  for(const {department,designation} of candidate?[...jobs,{department:candidate.department,designation:candidate.job}]:jobs)departments.set(department,[...new Set([...(departments.get(department)||[]),designation])]);
  const [department,choose]=useState(candidate?.department||"");
  return <div className="co-fields">
    <label>Department<select required name="department" value={department} onChange={e=>choose(e.target.value)}>
      <option value="">Select department</option>{[...departments.keys()].map(d=><option key={d}>{d}</option>)}
    </select></label>
    <label>Designation<select key={department} name="designation" disabled={!department} required defaultValue={candidate?.job||""}>
      <option value="">Select designation</option>{departments.get(department)?.map(d=><option key={d}>{d}</option>)}
    </select></label>
  </div>;
}

export function Review({user,person:p,save,mail}){
  if(!p.onboarding||!["Admin","HR"].includes(user.role))return null;
  const canReview=!user.readOnly&&(user.role==="Admin"||["Manager","Agent","Team Leader","Telecaller","Accountant"].includes(p.role));
  function review(decision){
    if(window.confirm((decision==="approve"?"Approve access for ":"Reject registration for ")+p.name+"?"))
      save({action:"reviewStaff",decision,id:p.id,delivery:mail?"email":"manual"});
  }
  return <>
    <p>{[p.profile?.department,p.profile?.designation].filter(Boolean).join(" · ")}</p>
    {canReview&&p.onboarding==="Verify email"&&<button onClick={()=>save({action:"resend",id:p.id,delivery:mail?"email":"manual"})}>Resend invitation</button>}
    {canReview&&p.onboarding==="Awaiting approval"&&<div className="co-actions">
      <button className="co-primary" onClick={()=>review("approve")}>Approve access</button>
      <button onClick={()=>review("reject")}>Reject</button>
    </div>}
  </>;
}

export function Account({user,office,language,switchLanguage,hideDemo,setHideDemo,logout}){
  const [panel,show]=useState("");
  const box=useRef(null);
  const t=useText();
  useEffect(()=>{
    function dismiss(event){
      if(event.key==="Escape"||!box.current?.contains(event.target))show(current=>current==="menu"?"":current);
    }
    document.addEventListener("pointerdown",dismiss);
    document.addEventListener("keydown",dismiss);
    return ()=>{document.removeEventListener("pointerdown",dismiss);document.removeEventListener("keydown",dismiss);};
  },[]);
  const initials=user.name.split(/\s+/).slice(0,2).map(word=>word[0]).join("").toUpperCase();
  return <div className="hs-account" ref={box}>
    <button className="hs-circle" aria-label="Account menu" aria-expanded={panel==="menu"} onClick={()=>show(panel==="menu"?"":"menu")}>{initials}</button>
    {panel==="menu"&&<div className="hs-dropdown">
      <strong>{user.name}</strong><small>{user.email}</small>
      <button onClick={()=>show("View profile")}>{t("View profile")}</button>
      <button onClick={()=>show("Settings")}>{t("Settings")}</button>
      <button onClick={logout}>{t("Logout")}</button>
    </div>}
    {panel&&panel!=="menu"&&<FormDialog trackChanges={false} title={t(panel)} close={()=>show("")}>{()=> <div className="hs-form-content">
      {panel==="Settings"?<>
        <label>{t("Language")}<select value={language} onChange={switchLanguage}><option value="en">English</option><option value="hi">हिन्दी</option><option value="mr">मराठी</option></select></label>
        <label className="hs-demo"><input type="checkbox" checked={!hideDemo} onChange={()=>setHideDemo(!hideDemo)}/>{t("Show demo records")}</label>
        <small>Changes take effect immediately.</small>
      </>:Object.entries({Name:user.name,Email:user.email,Role:user.role,Branch:office.name,"Employee ID":user.profile?.employeeId,Department:user.profile?.department,Designation:user.profile?.designation,Mobile:user.profile?.phone,"Last login":user.lastLogin&&new Date(user.lastLogin).toLocaleString()}).map(([key,value])=>value&&<div key={key}><small>{key}</small><div>{value}</div></div>)}
      {panel==="View profile" && !outsiders.includes(user.role) && <ChangePassword/>}
      <button onClick={()=>show("")}>Done</button>
    </div>}</FormDialog>}
  </div>;
}
