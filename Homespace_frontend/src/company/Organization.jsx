import {ChangePassword} from "./PasswordFields";
import {useEffect,useRef,useState} from "react";
import {X,Building2,UserPlus} from "lucide-react";
import {allowed,belongs} from "../../business-server/companyPolicy.mjs";
import {outsiders,titles} from "../../business-server/companyRules.mjs";
import {Fields} from "./BusinessPanels";
import {useText} from "./language";
import "./organization.css";

export function FormDialog({title,close,children,error,drawer=false}){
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
    onChange={()=>{change(true);}} onCancel={e=>{e.preventDefault();cancel();}}>
    <header><h2>{title}</h2><button type="button" aria-label={t("Close")} onClick={cancel}><X size={18}/></button></header>
    {children(cancel)}
    {error&&<p role="alert">{error}</p>}
  </dialog>;
}

export function FormButton({label,title,save,build,children,primary,drawer,submit="Save",icon}){
  const [open,toggle]=useState(false);
  const [error,setError]=useState("");
  const t=useText();
  async function send(e){
    e.preventDefault();
    const form=new FormData(e.currentTarget);
    if(await save(build(Object.fromEntries(form),form),setError))toggle(false);
  }
  return <>
    <button type="button" className={primary?"co-primary":""} onClick={()=>{setError("");toggle(true);}}>{icon}{t(label)}</button>
    {open&&<FormDialog title={t(title||label)} close={()=>toggle(false)} error={error} drawer={drawer}>
      {cancel=><form onSubmit={send}><div className="hs-form-content">{children}</div>
        <footer><button type="button" onClick={cancel}>{t("Cancel")}</button><button className="co-primary">{t(submit)}</button></footer>
      </form>}
    </FormDialog>}
  </>;
}

export function Invite({office,people,user,save,clientRole,mail}){
  const t=useText();
  if(!allowed(user,"Create employee")||office.enabled===false||(clientRole&&user.role!=="Admin"))return null;
  const roles=user.role==="Manager"?["Agent"]:["Manager","Agent","Accountant",...(user.role==="Admin"?["HR"]:[]),...(user.id===people[0]?.id?["Admin"]:[])];
  const managers=people.filter(p=>belongs(p,office.id)&&p.enabled&&p.role==="Manager");
  return <FormButton label={clientRole?"Add "+clientRole:"Add Employee"} drawer primary icon={<UserPlus size={16}/>}
    submit={mail?"Send invitation":"Create invitation"} save={save}
    build={({name,email,role,...profile})=>({action:"invite",branch:office.id,name,email,role:clientRole||role,profile,delivery:mail?"email":"manual"})}>
    <p className="hs-location"><Building2 size={18}/>{t("Branch")} · {office.name}</p>
    <Fields schema={[["name",t("Full name"),"text",true],["email",t("Email"),"email",true]]}/>
    {!clientRole&&<>
      <Fields schema={[["role",t("Role"),roles.map(id=>({id,name:t(id==="Admin"?"Company Super Admin":id)})),true],["phone","Mobile","tel"],
        ["manager","Reporting manager",managers],["joined","Joining date","date"],
        ["photo","Photo URL (HTTPS)","url"],["territory","Cities and areas"] ]}/>
      <JobFields/>
      <small>Staff create a password from the invitation. HR or Super Admin then approves access.</small>
      <h3>Sales goals</h3>
      <Fields schema={[["target","Monthly target (₹)","number"],["commission","Commission (%)","number"]]}/>
      <small>Employee ID is generated automatically.</small>
    </>}
    <small>{mail?t("An invitation will be emailed automatically."):"Share the private invitation after saving."}</small>
  </FormButton>;
}

export function BranchForm({office,people,user,save}){
  if(user.role!=="Admin")return null;
  const managers=people.filter(p=>p.enabled&&p.role==="Manager"&&belongs(p,office?.id));
  return <FormButton primary={!office} label={office?"Edit branch":"Add branch"} save={save} submit="Save branch"
    build={values=>({...values,enabled:values.status!=="inactive",action:"branch",id:office?.id})}>
    <Fields defaults={{...office,status:office?.enabled===false?"inactive":"active"}} schema={[
      ["name","Branch name","text",true],["city","City"],["state","State"],["address","Office address"],["phone","Phone","tel"],["email","Email","email"],
      ...(office?[["manager","Branch manager",managers]]:[]),
      ["status","Status",[{id:"active",name:"Active"},{id:"inactive",name:"Inactive"}],true]
    ]}/>
    <small>{office?"Inactive branches are read-only and hidden from staff.":"After saving, add employees and select a branch manager."}</small>
  </FormButton>;
}

export function Membership({person,branches,save}){
  if(!person.branch||person.demo||person.role==="Admin")return null;
  const active=branches.filter(b=>b.enabled!==false);
  return <FormButton label="Branch access" title={"Branch access · "+person.name} save={save}
    build={({branch},form)=>({action:"membership",id:person.id,branch,additional:form.getAll("additional")})}>
    <Fields defaults={person} schema={[["branch","Primary branch",active,true]]}/>
    <h3>Additional access</h3>
    {active.map(b=><label key={b.id} className="hs-demo"><input name="additional" type="checkbox" value={b.id} defaultChecked={person.additional?.includes(b.id)}/>{b.name}</label>)}
    <small>Changing the primary branch clears the reporting manager. Existing work stays in its original branch.</small>
  </FormButton>;
}

export function Offices({branches,data,user,people,save,mail,hideDemo,select,go}){
  const t=useText();
  return <div className="co-grid hs-offices">{branches.map((b,index)=>{
    const staff=people.filter(p=>!outsiders.includes(p.role)&&(belongs(p,b.id)||(!p.branch&&!index))&&(!hideDemo||!p.demo));
    const manager=staff.find(p=>p.id===b.manager&&p.enabled);
    const rows=data.rows.filter(r=>r.branch===b.id&&(!hideDemo||!r.demo));
    return <article key={b.id} className="co-card">
      <div className="co-heading"><h3>{b.name}</h3><span className="co-badge">{b.enabled===false?"Inactive":"Active"}</span></div>
      <small>{[b.code||"BR-"+b.id.slice(0,6).toUpperCase(),b.address,b.city,b.state].filter(Boolean).join(" · ")}</small>
      <p>Manager · {manager?.name||"Unassigned"}</p>
      <div className="hs-counts">{["Employees","Property","Lead","Visit"].map(kind=><span key={kind}>
        <strong>{kind==="Employees"?staff.length:rows.filter(r=>r.kind===kind).length}</strong>{t(titles[kind]||kind)}</span>)}</div>
      <div className="hs-office-actions">
        <Invite {...{office:b,user,people,save,mail}}/>
        <button onClick={()=>{select(b.id);go("People");}}>{t("View employees")}</button>
        <button onClick={()=>{select(b.id);go("Overview");}}>{t("Open branch")}</button>
        <BranchForm {...{office:b,user,people,save}}/>
      </div>
    </article>;
  })}</div>;
}

const departments={
  Sales:["Sales Executive","Sales Manager","Property Advisor","Real Estate Agent"],
  Leasing:["Leasing Agent","Leasing Manager"],
  Operations:["Branch Manager","Operations Executive","Site Coordinator"],
  Finance:["Accountant","Finance Manager"],
  "Human Resources":["HR Executive","HR Manager","Recruiter"],
  Administration:["Company Administrator","Director"],
  Marketing:["Marketing Executive","Marketing Manager"]
};

function JobFields(){
  const [department,choose]=useState("");
  return <div className="co-fields">
    <label>Department<select required name="department" value={department} onChange={e=>choose(e.target.value)}>
      <option value="">Select department</option>{Object.keys(departments).map(d=><option key={d}>{d}</option>)}
    </select></label>
    <label>Designation<select key={department} name="designation" disabled={!department} required defaultValue="">
      <option value="">Select designation</option>{departments[department]?.map(d=><option key={d}>{d}</option>)}
    </select></label>
  </div>;
}

export function Review({user,person:p,save,mail}){
  if(!p.onboarding||!["Admin","HR"].includes(user.role))return null;
  const canReview=user.role==="Admin"||["Manager","Agent","Accountant"].includes(p.role);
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
    {panel&&panel!=="menu"&&<FormDialog title={t(panel)} close={()=>show("")}>{()=> <div className="hs-form-content">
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
