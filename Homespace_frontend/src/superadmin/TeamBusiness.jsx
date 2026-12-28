import { useEffect, useState } from "react";
import { businessRequest, submitBusiness } from "./businessApi";
import { createDemo, stages } from "./businessDemo";
import BusinessAccess from "./BusinessAccess";
import "./RecordUI.css";
import "./Business.css";

export default function TeamBusiness({manager=false,preview=false}) {
  const [demo,setDemo]=useState(preview);
  const [version,setVersion]=useState(0);
  const [result,setResult]=useState(null);
  const [error,setError]=useState(null);
  const [busy,setBusy]=useState(false);

  function load(preview) {
    setError(null);
    setResult(null);
    setDemo(preview);
    setVersion(v=>v+1);
  }
  useEffect(()=>{
    const controller=new AbortController();
    async function read() {
      if(!demo) return businessRequest("team",{signal:controller.signal});
      const {records}=createDemo();
      return {records:records.filter(row=>row.parentId===2 && ["Lead","Task","Ticket","Target"].includes(row.kind) && (manager || row.staffId===2))
        .map(row=>({...row,company:"Cedar Homes",branch:"Nagpur",editable:true}))};
    }
    read().then(data=>{if(!controller.signal.aborted)setResult(data);})
      .catch(err=>{if(!controller.signal.aborted)setError(err);});
    return ()=>controller.abort();
  },[demo,version,manager]);

  async function change(row,status) {
    if(demo) {
      setResult({records:result.records.map(item=>item.id===row.id?{...row,status}:item)});
      return;
    }
    setBusy(true);
    try {await submitBusiness("team/"+row.id,{status,revision:row.revision});load(false);}
    catch(err){setError(err);if(err.status===428)setResult(null);}
    finally {setBusy(false);}
  }

  return <section className="sa-records hs-business">
    <header><h2>{manager?"Branch work":"My business assignments"}</h2>
      {!preview && <button className="btn btn-outline-primary" disabled={busy} onClick={()=>load(!demo)}>{demo?"Return to live":"Explore demo"}</button>}
      <button className="btn btn-primary" disabled={busy} onClick={()=>load(demo)}>Refresh</button>
    </header>
    {demo && <p>Demo only · Changes reset when you leave.</p>}
    {error?.status===428 ? <BusinessAccess locked onSuccess={()=>load(false)}/> : error && <p role="alert">{error.message}</p>}
    {result && !demo && <BusinessAccess enabled={result.factor} onSuccess={()=>load(false)}/>}
    {!result && !error && <p>Loading assignments…</p>}
    {result?.records.length===0 && <p>No branch assignments. A Super Admin can grant access under Business → Team.</p>}
    <div className="hs-fields">{result?.records.map(row=><article className="p-3 border rounded" key={row.id}>
      <small>{row.company} · {row.branch}</small><h3>{row.title}</h3>
      <p>{row.kind} · {row.dueDate || "No due date"}</p><p>{row.notes}</p>
      {row.editable ? <label>Progress<select disabled={busy} value={row.status} onChange={e=>change(row,e.target.value)}>
        {stages[row.kind].filter(s=>s!=="Lost" || row.status==="Lost").map(s=><option key={s}>{s}</option>)}</select></label> : <strong>{row.status} · View only</strong>}
    </article>)}</div>
  </section>;
}
