import {useState} from "react";
import {Building2} from "lucide-react";
import {belongs} from "../../business-server/companyPolicy.mjs";
import {canAssign} from "../../business-server/companyRules.mjs";
import {FormDialog} from "./Organization";
import {useText} from "./language";

function AssignmentRow({row,people,user,save,details}){
  const [next,setNext]=useState("");
  const [open,show]=useState(false);
  const [error,report]=useState("");
  const t=useText();
  const current=people.find(p=>p.id===row.assignee);
  const staff=people.filter(p=>p.enabled&&belongs(p,row.branch)&&["Manager","Agent"].includes(p.role)&&p.id!==row.assignee);
  const photo=row.photo||row.photos?.[0];
  return <article className="assignment-row">
    <div className="assignment-title">
      {photo?<img loading="lazy" src={photo} alt=""/>:<Building2 size={24}/>}
      <div><button type="button" onClick={()=>{report("");show(true);}}>{row.title}</button>
        <small>{[row.type,row.location||row.city,row.demo&&t("Demo record")].filter(Boolean).join(" · ")}</small></div>
    </div>
    <span className="co-badge" data-status={row.state}>{t(row.state)}</span>
    <div>{current?<><strong>{current.name}</strong><small>{t(current.role)}</small></>:<small>{t("Unassigned")}</small>}</div>
    {canAssign(user,row)&&staff.length>0?<form onSubmit={async e=>{
      e.preventDefault();
      if(await save({action:"assign",id:row.id,assignee:next}))setNext("");
    }}>
      <select required aria-label={"Assign staff to "+row.title} value={next} onChange={e=>setNext(e.target.value)}>
        <option value="">{t("Select staff")}</option>
        {staff.map(p=><option key={p.id} value={p.id}>{p.name} · {t(p.role)}</option>)}
      </select>
      <button className="co-primary" disabled={!staff.some(p=>p.id===next)}>{t(current?"Reassign":"Assign")}</button>
    </form>:<small>{canAssign(user,row)?"No other active staff":"View only"}</small>}
    {open&&<FormDialog title={row.title} close={()=>show(false)} error={error}>
      {()=> <div className="hs-form-content listing-detail">{details(row,async input=>{
        const saved=await save(input,report);
        if(saved)show(false);
        return saved;
      })}</div>}
    </FormDialog>}
  </article>;
}

export default function Assignments({records,people,user,save,details}){
  const [filter,setFilter]=useState("");
  const [query,search]=useState("");
  const t=useText();
  const matches=records.filter(row=>{
    const name=people.find(p=>p.id===row.assignee)?.name;
    return (!filter||filter===(row.assignee?"assigned":"free"))&&
      [row.title,row.location,row.city,row.type,row.state,name].join(" ").toLowerCase().includes(query.trim().toLowerCase());
  });
  return <section className="assignment-board">
    <div className="assignment-bar">
      <input type="search" aria-label="Search assignments" placeholder="Search property, city or staff" value={query} onChange={e=>search(e.target.value)}/>
      <select aria-label="Assignment status" value={filter} onChange={e=>setFilter(e.target.value)}>
        <option value="">All assignments</option><option value="free">{t("Unassigned")}</option><option value="assigned">{t("Assigned")}</option>
      </select>
      <button onClick={()=>{search("");setFilter("");}}>{t("Reset")}</button>
    </div>
    <div className="assignment-row assignment-head"><span>{t("Property")} ({matches.length})</span><span>{t("Status")}</span><span>Assigned to</span><span>Staff assignment</span></div>
    {matches.map(row=><AssignmentRow key={row.id} {...{row,people,user,save,details}}/>)}
    {!matches.length&&<p>No matching properties in this branch.</p>}
  </section>;
}
