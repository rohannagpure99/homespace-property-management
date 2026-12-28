import {useEffect,useState} from "react";
import {request} from "../company/api";

export default function CompanyDirectory() {
  const [companies,setCompanies]=useState([]);
  const [error,setError]=useState("");
  useEffect(()=>{
    let live=true;
    async function refresh() {
      try {
        const result=await request("platform");
        if(live){setCompanies(result.companies);setError("");}
      } catch(err){if(live)setError(err.message);}
    }
    refresh();
    window.addEventListener("focus",refresh);
    return ()=>{live=false;window.removeEventListener("focus",refresh);};
  },[]);
  return <section className="company-summary">
    <strong>Registered companies ({companies.length})</strong>
    <a href="/platform">Review companies · {companies.filter(c=>c.state==="Pending").length} pending</a>
    {error && <span role="alert">{error}</span>}
    {companies.slice(0,4).map(c=><div key={c.id} style={{width:"100%",overflowWrap:"anywhere"}}>
      <strong>{c.name}</strong> · {c.email} · {c.state}
    </div>)}
  </section>;
}
