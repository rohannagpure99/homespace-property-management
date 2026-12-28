import { useState } from "react";
import { businessRequest, submitBusiness } from "./businessApi";
import BusinessAccess from "./BusinessAccess";

export default function LiveServices({tab,data,work,company,onRefresh}) {
  const [result,setResult]=useState(null);
  const [busy,setBusy]=useState(false);
  const {connections}=data;
  async function run(action) {
    setBusy(true);
    setResult(null);
    try { setResult(await action()); }
    catch(err) {setResult({message:err.message});}
    finally {setBusy(false);}
  }
  function button(label,route,id) {
    return <button className="btn btn-outline-primary m-1" disabled={busy} onClick={()=>run(()=>submitBusiness(route,{id}))}>{label}</button>;
  }
  return <>
    {tab==="Security" && <BusinessAccess enabled={data.factor} onSuccess={onRefresh}/>}
    {tab==="Documents" && <>
      <p>PDF, JPEG or PNG · 5 MB maximum · One attachment per document. Only Super Admin can retrieve files.</p>
      {!work.some(row=>row.kind==="Document") && <p>Add a document register entry first.</p>}
      {work.filter(row=>row.kind==="Document").map(row=><form key={row.id} onSubmit={e=>{
        e.preventDefault();
        const body=new FormData(e.currentTarget).get("upload");
        run(()=>businessRequest("file/"+row.id,{method:"POST",body}));
      }}>
        <label>{row.title}<input type="file" name="upload" accept=".pdf,.png,.jpg,.jpeg" required/></label>
        <button className="btn btn-primary m-1" disabled={busy}>Attach</button>
        <button type="button" className="btn btn-outline-primary" disabled={busy} onClick={()=>run(()=>businessRequest("file/"+row.id))}>Download</button>
      </form>)}
    </>}
    {tab==="Payments" && connections.checkout && <>
      <p>Stripe test checkout only. Verify after returning, then refresh for the receipt.</p>
      {work.filter(row=>["Invoice","Rent"].includes(row.kind) && ["Due","Issued"].includes(row.status)).map(row=>
        <div key={row.id}>{row.title}{button("Test checkout","checkout",row.id)}{button("Verify","verify",row.id)}</div>)}
    </>}
    {tab==="Plans" && (connections.plans ? <p>{company.title} · Test monthly subscription
      {button("Start checkout","subscription",company.id)}{button("Check status","verify",company.id)}</p> :
      <p>Billing is disconnected. Configure a Stripe test key and monthly price on the Business server.</p>)}
    {tab==="Messages" && (connections.email || connections.whatsapp ? <form onSubmit={e=>{
      e.preventDefault();
      const fields=new FormData(e.currentTarget);
      run(()=>submitBusiness(fields.get("channel"),{id:Number(fields.get("id")),consent:true,to:fields.get("to")}));
    }}>
      <label>Reminder<select required name="id">{work.filter(row=>row.dueDate && ["Task","Ticket","Lead","Invoice","Rent"].includes(row.kind)).map(row=>
        <option key={row.id} value={row.id}>{row.title} · {row.dueDate}</option>)}</select></label>
      <label>Channel<select name="channel">{connections.email && <option value="email">Email</option>}{connections.whatsapp && <option value="whatsapp">WhatsApp</option>}</select></label>
      <label>Recipient<input required name="to" placeholder="Email or phone including country code"/></label>
      <p><input type="checkbox" required/> I have permission to send this reminder.</p>
      <button className="btn btn-primary" disabled={busy}>Send reminder now</button>
    </form> : <p>Sending is disabled until an email or WhatsApp provider is connected.</p>)}
    {result && <p role="status">{result.message} {result.url && <a href={result.url} target="_blank" rel="noreferrer">Open Stripe test checkout</a>}</p>}
  </>;
}
