import {useEffect,useState} from "react";
import {request} from "./api";
import "./company.css";

// Only show a summary when the current company session matches this staff account.
export default function CompanySummary({role}) {
  const [summary,setSummary]=useState(null);
  useEffect(()=>{
    let live=true;
    const refresh=async()=>{
      try {
        const data=await request("workspace");
        if(!live)return;
        const email=localStorage.getItem("email")?.trim().toLowerCase();
        if(data.user.email!==email || data.user.role!==role) return setSummary(null);
        const count=kind=>data.rows.filter(r=>r.kind===kind).length;
        setSummary({name:data.company.name,properties:count("Property"),leads:count("Lead"),visits:count("Visit")});
      } catch { if(live)setSummary(null); }
    };
    refresh();
    window.addEventListener("focus",refresh);
    return ()=>{live=false;window.removeEventListener("focus",refresh);};
  },[role]);
  return <section className="company-summary co-enter">
    <strong>{summary?.name||"Company workspace"}</strong>
    {summary ? <>
      <a href="/company#Property" target="_blank" rel="noopener noreferrer">{summary.properties} properties</a>
      <a href="/company#Lead" target="_blank" rel="noopener noreferrer">{summary.leads} leads</a>
      <a href="/company#Visit" target="_blank" rel="noopener noreferrer">{summary.visits} visits</a>
      {role==="Admin" && <a href="/company#People" target="_blank" rel="noopener noreferrer">Manage employees</a>}
    </> : <a href="/company/login" target="_blank" rel="noopener noreferrer">Company sign in ↗</a>}
  </section>;
}