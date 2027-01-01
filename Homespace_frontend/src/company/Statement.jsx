import {useState} from "react";
import {rupees} from "./api";

export default function Statement({rows,save}){
  const [lines,setLines]=useState([]);
  const [error,report]=useState("");
  async function load(e){
    const file=e.target.files[0];
    e.target.value="";
    if(!file)return;
    setLines([]);report("");
    if(file.size>500000)return report("Choose a CSV smaller than 500 KB.");
    try{
      const [header,...records]=(await file.text()).trim().split(/\r?\n/);
      if(header.toLowerCase()!=="reference,amount,receipt"||!records.length||records.length>500)return report("Use the three columns shown and 1–500 rows.");
      const parsed=records.map(line=>{
        const [reference,amount,receipt,...extra]=line.split(",").map(s=>s.trim());
        if(!reference||!receipt||extra.length||!/^\d{1,9}(\.\d{1,2})?$/.test(amount))throw Error();
        return {reference,amount,receipt};
      });
      setLines(parsed);
    }catch{report("Check the file. Use plain values and decimal amounts without thousands separators.");}
  }
  const receipts=new Map(rows.filter(r=>r.kind==="Payment").map(r=>[r.id,r]));
  const references=new Set(rows.flatMap(r=>[r.reference,...(r.transfers||[]).map(v=>v.reference)]).filter(Boolean).map(v=>v.toLowerCase()));
  const seen=new Set(),duplicates=new Set();
  for(const line of lines)for(const key of ["ref:"+line.reference.toLowerCase(),"id:"+line.receipt]){
    if(seen.has(key))duplicates.add(key);
    seen.add(key);
  }
  return <details className="co-card wf-panel"><summary>Match bank statement</summary>
    <p>CSV header · reference,amount,receipt</p>
    <small>Use the receipt ID shown below. Only confirmed matches are saved.</small>
    <input type="file" aria-label="Statement CSV" accept=".csv" onChange={load}/>
    {error&&<p role="alert">{error}</p>}
    <div className="wf-scroll">{lines.map(({reference,amount,receipt},i)=>{
      const r=receipts.get(receipt);
      const issue=!r?"Unknown receipt":r.matched?"Already reconciled":r.cents!==Math.round(Number(amount)*100)?"Amount mismatch":
        references.has(reference.toLowerCase())?"Reference in use":
        duplicates.has("ref:"+reference.toLowerCase())||duplicates.has("id:"+receipt)?"Duplicate line":"";
      return <div className="wf-line" key={i}><span>{reference} · {rupees(Math.round(Number(amount)*100))}<small>{r?.title||receipt}</small></span>
        {issue||<button onClick={()=>save({action:"matchPayment",id:r.id,branch:r.branch,reference,amount},report)}>Confirm match</button>}</div>;
    })}</div>
  </details>;
}
