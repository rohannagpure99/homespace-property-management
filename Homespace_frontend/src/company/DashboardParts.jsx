import Paged from "./Paged";
import ViewButtons from "./ViewButtons";
import {useText} from "./language";
import {useState} from "react";
import {roles} from "../../business-server/companyRules.mjs";
import {rupees} from "./api";
import "./dashboard.css";

export function Directory({people,children}) {
  const t=useText();
  const [list,layout]=useState(false);
  const [department,filter]=useState("");
  const departments=[...new Set(people.map(p=>p.profile?.department).filter(Boolean))];
  const [role,setRole]=useState("");
  const [search,setSearch]=useState("");
  const results=people.filter(p=>(!department||p.profile?.department===department)&&(!role || role===p.role) && [p.name,p.email,p.phone,p.address].some(s=>s?.toLowerCase().includes(search.trim().toLowerCase())));
  return <>
    <div className="hs-search">
      <input type="search" placeholder={t("Search names or emails")} aria-label="Search team" value={search} onChange={e=>setSearch(e.target.value)}/>
      <select aria-label={t("Filter by role")} value={role} onChange={e=>setRole(e.target.value)}>
        <option value="">{t("All roles")} ({people.length})</option>
        {["Admin",...roles].filter(r=>people.some(p=>p.role===r)).map(r=><option key={r} value={r}>{t(r==="Admin"?"Company Super Admin":r)} ({people.filter(p=>p.role===r).length})</option>)}
      </select>
    </div>
    <div className="co-actions">
      <strong>{results.length} / {people.length}</strong>
      {departments.length>0&&<select aria-label="Department" value={department} onChange={e=>filter(e.target.value)}><option value="">All departments</option>{departments.map(d=><option key={d}>{d}</option>)}</select>}
      <ViewButtons list={list} onChange={layout}/>
    </div>
    <Paged items={results}>{part=><div className={"co-grid"+(list?" hs-list":"")}>{part.map(children)}</div>}</Paged>
    {!results.length && <p>{t("No matching members in this branch.")}</p>}
  </>;
}

function status(p) {
  if(p.legacyOwnerId&&!p.enabled)return "Contact only";
  if(p.demo)return "Demo profile · No login";
  if(p.suspended)return "Suspended";
  if(p.onboarding==="Verify email"){
    if(p.invitationExpires===0)return "Resend required";
    if(p.invitationExpires===undefined)return "Invited";
    return p.invitationExpires<=Date.now()?"Invitation expired":"Invitation sent";
  }
  if(p.onboarding==="Awaiting approval")return "Pending approval";
  if(p.onboarding==="Rejected")return "Rejected";
  if(!p.enabled)return "Disabled";
  if(p.needsPassword)return "Password setup required";
  return p.joined || p.onboarding==="Approved" ? "Active" : "Invited";
}

export function Profile({person:p}) {
  const t=useText();
  return <>
    <div className="co-heading">
      {p.profile?.photo?<img className="hs-avatar" style={{objectFit:"cover"}} alt="" referrerPolicy="no-referrer" src={p.profile.photo}/>:<span className={"hs-avatar hs-"+p.role}>{p.name.split(" ").slice(0,2).map(s=>s[0]).join("")}</span>}
      <span className="co-badge">{t(p.role==="Admin"?"Company Super Admin":p.role)}</span>
    </div>
    <div><h3>{p.name}</h3><p>{p.email}</p></div>
    <small className="hs-status" data-state={status(p)}>{t(status(p))}</small>
    {p.lastLogin && <small>Last login · {new Date(p.lastLogin).toLocaleString()}</small>}
  </>;
}

export function Showcase({properties,go}) {
  const t=useText();
  const photos=properties.filter(p=>p.photo);
  if(!photos.length)return null;
  return <section className="hs-highlights">
    <div className="co-heading"><h2>{t("Property highlights")}</h2><button onClick={()=>go("Property")}>{t("All properties")} ({properties.length}) →</button></div>
    <div className="hs-gallery">{photos.slice(0,4).map(p=>
      <article key={p.id}>
        <img key={p.photo} src={p.photo} alt={p.title} onError={e=>{e.currentTarget.hidden=true;}}/>
        <span>{t(p.state)} {p.demo?"· "+t("Demo"):""}</span>
        <div><strong>{p.title}</strong><br/>{p.location} · {rupees(p.cents)}</div>
      </article>)}</div>
  </section>;
}
