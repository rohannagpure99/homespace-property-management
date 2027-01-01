import {financeDemo} from "../../business-server/financeDemo.mjs";
import Books from "./Books";
import {useEffect,useState} from "react";
import {allowed} from "../../business-server/companyPolicy.mjs";
import {today} from "../../business-server/companyRules.mjs";
import {request,rupees} from "./api";
import {FormButton} from "./Organization";
import Paged from "./Paged";
import {printTable} from "./printTable";

function Profit({branch,month,hideDemo,save,data,edit,demo}){
  const [annual,setAnnual]=useState(false);
  const [result,setResult]=useState(null);
  const [category,setCategory]=useState("");
  useEffect(()=>{
    let active=true;
    request("profit",{branch,month,annual,includeDemo:!hideDemo,demo}).then(r=>{if(active)setResult(r);},e=>{if(active)setResult({error:e.message});});
    return ()=>{active=false;};
  },[branch,month,annual,hideDemo,data.version,demo]);
  if(result?.error)return <p role="alert">{result.error}</p>;
  if(!result)return <p role="status">Preparing profit and loss…</p>;
  const {totals,revenue,gross,operating,beforeTax,net,entries}=result;
  const lines=Object.entries(totals).flatMap(([key,value])=>{
    const subtotal={"Sales returns":["Net revenue",revenue],Commission:["Gross profit",gross],Depreciation:["Operating profit",operating],"Interest expense":["Profit before tax",beforeTax],"Income tax":["Net profit",net]}[key];
    return [[key,value],...(subtotal?[subtotal]:[])];
  });
  const title=data.branches.find(b=>b.id===branch)?.name+" · "+result.period+" – "+result.end+(demo?" · Demo records":hideDemo?"":" · Includes demo");
  return <>
    <div className="ops-tools"><select aria-label="Reporting period" value={annual?"year":"month"} onChange={e=>{setResult(null);setAnnual(e.target.value==="year");}}><option value="month">Selected month</option><option value="year">Financial year · Apr–Mar</option></select>
    {edit&&<FormButton label="Post adjustment" save={save} build={v=>({...v,action:"profitAdjustment",branch})}>
      <p>Posts against Adjustment clearing. Reclassify the counterpart in Books before closing. Use a negative amount to reverse an entry.</p>
      <label>Category<select name="category">{Object.keys(totals).map(k=><option key={k}>{k}</option>)}</select></label>
      <label>Posting date<input type="date" name="date" defaultValue={today().startsWith(month)?today():month+"-01"} max={today()} required/></label>
      <label>Amount (₹)<input type="number" name="amount" step="0.01" required/></label>
      <label>Unique reference<input name="reference" maxLength={60} required/></label>
      <label>Reason<input name="title" maxLength={120} required/></label>
    </FormButton>}
    {allowed(data.user,"Export data")&&<button onClick={()=>printTable("Profit and loss · "+title,["Account","Amount"],lines.map(([k,v])=>[k,rupees(v)]))}>Print P&L</button>}</div>
    <article className="co-card"><h3>{title}</h3>
    <p>Invoices on issue, excluding indirect tax. Owner rent contributes only the settled fee. Gross payroll is charged to the pay month. Commissions count on approval. Expenses count on posting. Deposits and loan principal are excluded.</p>
    <small>Enter returns, direct costs, depreciation, interest and income tax through adjustments. Costs and returns are shown as positive deductions.</small>
    {lines.map(([key,value])=><div key={key} className={"pl-line"+(key in totals?"":" pl-total")}><span>{key}</span><span>{rupees(value)}</span></div>)}</article>
    <article className="co-card"><div className="ops-tools"><h3>Source entries</h3><select aria-label="Account" value={category} onChange={e=>setCategory(e.target.value)}><option value="">All accounts</option>{Object.keys(totals).map(k=><option key={k}>{k}</option>)}</select></div>
    <Paged items={entries.filter(e=>!category||e.key===category)}>{list=>list.map(e=><div className="pl-line" key={e.id}><span>{e.label}{e.demo?" · Demo":""}<br/><small>{e.date} · {e.key}</small></span><strong>{rupees(e.value)}</strong></div>)}</Paged></article>
  </>;
}

function Feed({branch,month,data,refresh,hideDemo}){
  const [feed,setFeed]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  async function load(page=0,line,id){
    setBusy(true);setError("");
    try{
      const r=await request("bank",{branch,month,page,version:data.version,id,transaction:line?.id,reference:line?.reference,amount:line?.amount,credit:line?.credit});
      if(line){setFeed(prev=>({...prev,lines:prev.lines.map(l=>l.id===line.id?{...l,matched:true}:l)}));await refresh();}
      else setFeed({...r,page});
    }catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  return <article className="co-card ops-item"><h3>RazorpayX · {month}</h3>
    <p>Read-only statement in INR. Confirming a match updates HomeSpace only. Select the correct record using the bank reference.</p>
    <div className="ops-tools"><button disabled={busy} onClick={()=>load()}>Load bank statement</button>
    {feed?.page>0&&<button disabled={busy} onClick={()=>load(feed.page-1)}>Previous</button>}
    {feed?.more&&<button disabled={busy} onClick={()=>load(feed.page+1)}>Next</button>}</div>
    {busy&&<span role="status">Checking statement…</span>}{error&&<p role="alert">{error}</p>}
    {feed?.configured===false&&<p>No account connected for this branch. Configure RazorpayX on the server or use CSV reconciliation.</p>}
    {feed?.test&&<strong>Test account · Demo records only</strong>}
    {feed?.lines?.length===0&&<p>No transactions on this page.</p>}
    {feed?.lines?.map(l=>{
      const options=data.rows.filter(r=>r.branch===branch&&!!r.demo===feed.test&&(!hideDemo||!r.demo)&&!r.matched&&r.state==="Paid"&&r.cents===l.amount&&(l.credit?r.kind==="Payment":["Expense","Commissions"].includes(r.kind)));
      return <div key={l.id} className="pl-line"><span>{l.date} · {l.reference}<br/>{l.credit?"Credit":"Debit"} · {rupees(l.amount)}</span>
        {l.matched?"Matched":!l.ready?"Review at bank":!options.length?"No exact match":<form className="ops-tools" onSubmit={e=>{e.preventDefault();load(feed.page,l,new FormData(e.currentTarget).get("record"));}}>
        <select required name="record" aria-label={"Match "+l.reference} defaultValue=""><option value="">Select record</option>{options.map(r=><option key={r.id} value={r.id}>{r.title} · {r.created} · {r.id.slice(0,8)}</option>)}</select><button disabled={busy}>Confirm match</button></form>}
      </div>;
    })}
  </article>;
}

function DemoCashFlow({branch,month}){
  const {rows}=financeDemo(branch,month);
  const paid=rows.filter(r=>r.state==="Paid");
  const sum=items=>items.reduce((total,r)=>total+r.cents,0);
  const receipts=sum(paid.filter(r=>r.kind==="Payment"));
  const outflows=sum(paid.filter(r=>["Expense","Commissions"].includes(r.kind)));
  return <article className="co-card"><h3>Operating cash flow</h3>
    {[["Receipts",receipts],["Outflows",outflows],["Net cash",receipts-outflows]].map(([label,value])=>
      <div key={label} className="pl-line"><span>{label}</span><strong>{rupees(value)}</strong></div>)}
  </article>;
}

export default function Financials(props){
  const {data,branch,month,setMonth,children}=props;
  const [tab,setTab]=useState("Cash flow");
  const [demo,setDemo]=useState(false);
  const edit=allowed(data.user,"Manage payments")&&!data.user.readOnly&&["Accountant","Admin"].includes(data.user.role)&&!data.user.demo;
  if(!branch||!data.branches.some(b=>b.id===branch))return <p>Select a branch to view financial records.</p>;
  return <><div className="ops-tools"><button type="button" aria-pressed={demo} onClick={()=>{if(tab==="Bank feed")setTab("Cash flow");setDemo(!demo);}}>{demo?"Show actual records":"View demo data"}</button>{["Cash flow","Profit & loss","Books","Tax",...(edit&&!demo?["Bank feed"]:[])].map(k=><button key={k} aria-pressed={tab===k} onClick={()=>setTab(k)}>{k}</button>)}
    {(demo||tab!=="Cash flow")&&<input type="month" aria-label="Reporting month" value={month} onChange={e=>setMonth(e.target.value||today().slice(0,7))}/>}</div>
    {demo&&<p className="co-notice">Demo preview · Sample transactions for the selected month.</p>}
    {tab==="Cash flow"?(demo?<DemoCashFlow {...{branch,month}}/>:children):tab==="Profit & loss"?<Profit key={month+data.version+demo} {...props} demo={demo} edit={edit&&!demo}/>:["Books","Tax"].includes(tab)?<Books key={month+data.version+tab+demo} {...props} demo={demo} edit={edit&&!demo} tax={tab==="Tax"}/>:edit&&<Feed key={month} {...props}/>}</>;
}
