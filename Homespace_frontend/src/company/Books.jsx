import {useEffect,useState} from "react";
import {allowed} from "../../business-server/companyPolicy.mjs";
import {today} from "../../business-server/companyRules.mjs";
import {companyTax,propertyTds} from "../../business-server/indianTax.mjs";
import {request,rupees} from "./api";
import {FormButton} from "./Organization";
import {printTable} from "./printTable";
import Paged from "./Paged";

function Line({name,value,total}){
  return <div className={"pl-line"+(total?" pl-total":"")}><span>{name}</span><span>{rupees(value)}</span></div>;
}
function Voucher({branch,month,save,accounts}){
  const [count,setCount]=useState(2);
  return <FormButton label="New journal" save={save} submit="Post journal" build={v=>({
    action:"postJournal",branch,reason:v.reason,reference:v.reference,date:v.date,
    lines:Array.from({length:count},(_,i)=>({account:v["account"+i],side:v["side"+i],amount:v["amount"+i]}))
  })}>
    <label>Posting date<input type="date" name="date" min={month+"-01"} max={month===today().slice(0,7)?today():new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).toISOString().slice(0,10)} defaultValue={month===today().slice(0,7)?today():month+"-01"} required/></label>
    <label>Reference<input required maxLength={60} name="reference"/></label>
    <label>Narration<input required maxLength={140} name="reason"/></label>
    <p>Use each account once. Debits must equal credits. Correct posted entries with a reversing journal.</p>
    {Array.from({length:count},(_,i)=><fieldset className="book-entry" key={i}><legend>Line {i+1}</legend>
      <label>Account<select name={"account"+i} required defaultValue=""><option value="">Select account</option>{accounts.map(k=><option key={k}>{k}</option>)}</select></label>
      <label>Side<select name={"side"+i} defaultValue={i?"Credit":"Debit"}><option>Debit</option><option>Credit</option></select></label>
      <label>Amount (₹)<input required name={"amount"+i} type="number" min="0.01" step="0.01"/></label>
    </fieldset>)}
    <button type="button" disabled={count>=30} onClick={()=>setCount(count+1)}>Add line</button>
    <button type="button" disabled={count<=2} onClick={()=>setCount(count-1)}>Remove last line</button>
  </FormButton>;
}
function Taxes({report}){
  const [income,setIncome]=useState("");
  const [price,setPrice]=useState(""),[stamp,setStamp]=useState("");
  const tds=propertyTds(price,stamp);
  const tax=companyTax(income);
  const {movement:m}=report;
  return <>
    <article className="co-card"><h3>GST activity · selected month</h3>
      <p>Output tax and recorded input credits before utilisation. Check eligibility and place of supply before posting credits.</p>
      {["CGST","SGST","IGST"].map(k=><div key={k}><Line name={k+" output"} value={-m["Output "+k]}/><Line name={k+" input"} value={m["Input "+k]}/></div>)}
      <Line name="Unclassified GST" value={-m["Unclassified GST"]} total/>
      <small>Includes journal corrections and settlements. Reclassify outstanding unclassified tax before closing.</small>
    </article>
    <article className="co-card"><h3>Property purchase TDS · FY 2025–26</h3>
      <p>Section 194-IA · Single full payment for qualifying non-agricultural property purchased from a resident seller with valid PAN. Use aggregate consideration including incidental charges across all parties.</p>
      <label>Total consideration (₹)<input type="number" min="0.01" step="0.01" value={price} onChange={e=>setPrice(e.target.value)}/></label>
      <label>Stamp duty value (₹)<input type="number" min="0.01" step="0.01" value={stamp} onChange={e=>setStamp(e.target.value)}/></label>
      {tds!==null&&<Line total name="Estimated withholding" value={tds}/>}
      <small>1% of the higher value once either reaches ₹50 lakh. Estimate only. Excludes compulsory acquisition and instalments.</small>
    </article>
    <article className="co-card"><h3>Company tax estimate · AY 2026–27 only</h3>
      <p>Section 115BAA · FY 2025–26. For eligible domestic companies that elected this regime. Use company-wide taxable income after adjustments, excluding special-rate income. Independent of the selected branch and month.</p>
      <label>Annual taxable income (₹)<input type="number" min="0" step="0.01" value={income} onChange={e=>setIncome(e.target.value)}/></label>
      {tax?<><Line name="Rounded taxable income" value={tax.taxable}/><Line name="Income tax · 22%" value={tax.base}/><Line name="Surcharge · 10%" value={tax.surcharge}/><Line name="Health and education cess · 4%" value={tax.cess}/><Line total name="Rounded liability before credits" value={tax.total}/></>:income&&<p role="alert">Enter up to 12 digits and two decimal places.</p>}
      <small>Estimate only. No posting, payment or filing. <a href="https://www.incometax.gov.in/iec/foportal/help/company/return-applicable" target="_blank" rel="noreferrer">Income Tax Department guidance</a></small>
    </article>
  </>;
}
export default function Books({branch,month,data,save,edit,tax,demo}){
  const [report,setReport]=useState(null),[account,setAccount]=useState("");
  useEffect(()=>{
    let active=true;
    request("books",{branch,month,demo}).then(r=>{if(active)setReport(r);},e=>{if(active)setReport({error:e.message});});
    return ()=>{active=false;};
  },[branch,month,demo]);
  if(!report)return <p role="status">Preparing books…</p>;
  if(report.error)return <p role="alert">{report.error}</p>;
  const {groups,balances,assets,liabilities,equity,earnings,entries,closed,history}=report;
  const accounts=Object.keys(balances);
  const title=data.branches.find(b=>b.id===branch)?.name+" · "+month;
  const locked=month<=closed;
  const sheet=["Assets","Liabilities","Equity"].flatMap(k=>[
    ...groups[k].filter(a=>balances[a]).map(a=>[a,balances[a]*(k==="Assets"?1:-1)]),
    ...(k==="Equity"?[["Accumulated earnings",earnings]]:[]),
    [k,{Assets:assets,Liabilities:liabilities,Equity:equity}[k],true]
  ]);
  const debit=accounts.reduce((v,k)=>v+Math.max(0,balances[k]),0);
  return <>
    <div className="ops-tools"><strong>{title} · {demo?"Demo records":"Actual records only"}</strong><small>{demo?"Sample balances":closed?"Locked through "+closed:"Open periods"}</small></div>
    {tax?<Taxes report={report}/>:<>
      <div className="ops-tools">
        {edit&&!locked&&month<=today().slice(0,7)&&<Voucher {...{save,month,branch,accounts}}/>}
        {edit&&data.user.role==="Admin"&&month<=today().slice(0,7)&&(!locked||month===closed)&&<FormButton label={locked?"Reopen period":"Close period"} save={save} submit={locked?"Reopen":"Lock balances"} build={v=>({...v,branch,month,action:locked?"reopenBooks":"closeBooks"})}>
          <p>{locked?"Restore the previous closing boundary for this branch.":"Freeze all actual postings through "+month+", including earlier months and any remaining days of this month."}</p>
          <label>Reason<input name="reason" required maxLength={140}/></label><label>Type {month} to confirm<input name="confirm" required/></label>
        </FormButton>}
        {allowed(data.user,"Export data")&&<button onClick={()=>printTable("Balance sheet · "+title,["Account","Balance"],sheet.map(([k,v])=>[k,rupees(v)]))}>Print balance sheet</button>}
      </div>
      <article className="co-card"><h3>Balance sheet · month end</h3>
        {sheet.map(([name,value,total])=><Line key={name} {...{name,value,total}}/>)}
        <Line total name="Liabilities + equity" value={liabilities+equity}/>
        {balances["Adjustment clearing"]!==0&&<p role="alert">Reclassify legacy P&L adjustments against their actual counterpart accounts.</p>}
      </article>
      <details className="co-card"><summary>Trial balance · cumulative</summary>
        {accounts.filter(k=>balances[k]).map(k=><Line key={k} name={k+(balances[k]>0?" · Dr":" · Cr")} value={Math.abs(balances[k])}/>)}
        <Line total name="Total debits" value={debit}/><Line total name="Total credits" value={accounts.reduce((v,k)=>v+Math.max(0,-balances[k]),0)}/>
      </details>
      <article className="co-card"><h3>Journal · selected month</h3>
        <select aria-label="Ledger account" value={account} onChange={e=>setAccount(e.target.value)}><option value="">All accounts</option>{accounts.map(k=><option key={k}>{k}</option>)}</select>
        <Paged items={entries.filter(e=>!account||e.lines.some(([k])=>k===account))}>{list=>list.map(e=><section key={e.id}><h4>{e.date} · {e.label}</h4>{e.lines.map(([k,v])=><Line key={k} name={k+(v>0?" · Dr":" · Cr")} value={Math.abs(v)}/>)}</section>)}</Paged>
      </article>
      <details className="co-card"><summary>Recent closing history</summary>{history.map(h=><p key={h.time}>{h.time.slice(0,10)} · {h.actor} · {h.prior||"Open"} → {h.after||"Open"} · {h.reason}</p>)}</details>
    </>}
  </>;
}
