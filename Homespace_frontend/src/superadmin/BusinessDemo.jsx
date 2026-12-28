import { useState } from "react";
import Business from "./Business";
import TeamBusiness from "./TeamBusiness";

export default function BusinessDemo() {
  const [role,setRole]=useState("Super Admin");
  return <main className="superadmin-layout" style={{display:"block",padding:"clamp(8px,3vw,40px)"}}>
    <div className="mx-auto" style={{maxWidth:1250}}>
      <header className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <h1 className="h4 me-auto" style={{color:"#142e50"}}>HomeSpace · Demo</h1>
        {["Super Admin","Manager","Agent"].map(value=>
          <button key={value} className={role===value?"btn btn-primary":"btn btn-outline-primary"}
            aria-pressed={role===value} onClick={()=>setRole(value)}>{value}</button>)}
      </header>
      {role==="Super Admin" ? <Business preview/> : <TeamBusiness key={role} manager={role==="Manager"} preview/>}
    </div>
  </main>;
}
