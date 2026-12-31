import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {request,date,rupees} from "./api";
import {Notice} from "./CompanyPortal";

export default function Platform() {
  const [data,setData]=useState(null);
  const [filter,setFilter]=useState("");
  const [result,setResult]=useState(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [revision,reload]=useState(0);
  useEffect(()=>{
    let live=true;
    request("platform").then(value=>{
      if(!Array.isArray(value?.companies)||!Array.isArray(value.events)||!Number.isFinite(value.revenue))throw new Error("Company list unavailable. Please refresh.");
      if(live)setData(value);
    }).catch(err=>{if(live){setData(null);setError(err.message);}});
    return ()=>{live=false;};
  },[revision]);
  async function review(e,org) {
    e.preventDefault();
    const input=Object.fromEntries(new FormData(e.currentTarget));
    setError("");setResult(null);setBusy(true);
    try {
      setResult(await request("review",{...input,id:org.id,action:e.nativeEvent.submitter.value}));
      reload(v=>v+1);
    } catch(err){setError(err.message);}
    finally {setBusy(false);}
  }
  return <>
    <div className="co-heading"><div><span className="co-eyebrow">Platform administration</span><h1>Companies</h1><Link to="/superadmin">Back to Super Admin</Link></div>
      <button onClick={()=>{setError("");reload(v=>v+1);}}>Refresh</button></div>
    {error && <p role="alert">{error} <Link to="/login">Staff login</Link></p>}
    <Notice result={result?.message?result:null}/>
    {!data && !error && <p>Loading…</p>}
    {data && <>
      <div className="co-metrics">
        {["Pending","Active","Suspended","Rejected"].map(state=><button key={state} aria-pressed={filter===state} onClick={()=>setFilter(filter===state?"":state)}>{state}<strong>{data.companies.filter(c=>c.state===state).length}</strong></button>)}
        <article>Test collections<strong>{rupees(data.revenue)}</strong></article>
      </div>
      <div className="co-stack">
        {data.companies.filter(c=>!filter || c.state===filter).map(c=><form className="co-card" key={c.id+c.state} onSubmit={e=>review(e,c)}>
          <div className="co-heading"><h2>{c.name}</h2><span className="co-badge">{c.state}</span></div>
          <p>{c.profile.type} · {c.profile.administrator} · {c.email} · {c.profile.phone}</p>
          <p>{[c.profile.address,c.profile.city,c.profile.state,c.profile.postcode,c.profile.country].join(", ")}</p>
          <p>CIN / reference · {c.profile.reference || "Not provided"}</p>
          <p>Company ID · {c.id}</p>
          <p>Company PAN · {c.profile.pan||"Not provided"} · {c.profile.emailVerified?"Email verified":"Legacy application"}</p>
          <small>Submitted {date(c.submitted)} · Trial ends {date(c.trialEnd)} · Paid through {date(c.paidUntil)}</small>
          {c.reason && <p>{c.reason}</p>}
          {["Pending","Active"].includes(c.state) && <label>Reason for rejection or suspension<input name="reason" maxLength={300}/></label>}
          {c.state!=="Rejected" && <div className="co-actions">
            {data.mail && <p>Approval automatically emails access to the company administrator.</p>}
            {c.state==="Pending" && <button disabled={busy} value="Rejected">Reject</button>}
            {c.state==="Active" && <button disabled={busy} value="Suspended">Suspend</button>}
            <button className="co-primary" disabled={busy} value={c.state==="Active"?"Invite":"Active"}>
              {c.state==="Active"?"Reissue invitation":c.state==="Pending"?"Approve verified company":"Reactivate"}
            </button>
          </div>}
        </form>)}
        {!data.companies.length && <p className="co-card">No company applications yet.</p>}
      </div>
      <h2>Review history</h2>
      {data.events.map(e=><p key={e.id}>{date(e.at)} · {data.companies.find(c=>c.id===e.company)?.name} · {e.action} · {e.actor}</p>)}
    </>}
  </>;
}