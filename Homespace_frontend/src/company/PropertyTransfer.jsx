import {request} from "./api";
import {useText} from "./language";
import {useState} from "react";
import Papa from "papaparse";

const columns=["title","type","location","city","amount","status"];
const samples=[
  ["Green Valley Villa","Villa","Civil Lines","Nagpur",8500000,"Available"],
  ["Lake View","Apartment","Lake Road","Pune",6900000,"Rented"],
  ["Sunrise House","House","Park Street","Mumbai",9500000,"Sold"]
];
function download(name,data) {
  const csv=Papa.unparse({fields:columns,data},{escapeFormulae:true});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));
  a.download=name+".csv";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

export default function PropertyTransfer({rows,branch,save,editable,canExport}) {
  const t=useText();
  const [items,setItems]=useState([]);
  const [error,setError]=useState("");
  async function preview(event) {
    const file=event.target.files[0];
    event.target.value="";
    setItems([]);setError("");
    if(!file)return;
    try {
      if(file.size>100000)throw Error("Choose a CSV under 100 KB.");
      const parsed=Papa.parse(await file.text(),{header:true,skipEmptyLines:"greedy",transformHeader:s=>s.trim().toLowerCase()});
      if(parsed.errors.length || parsed.meta.fields.length!==columns.length || !columns.every(c=>parsed.meta.fields.includes(c)))
        throw Error("Use the column headings in the sample CSV.");
      if(!parsed.data.length || parsed.data.length>250)throw Error("Choose 1 to 250 properties.");
      parsed.data.forEach((item,i)=>{
        if(!item.title?.trim()||!item.type?.trim()||!item.location?.trim()||!item.city?.trim()||
           !/^\d{1,10}(\.\d{1,2})?$/.test(item.amount)||Number(item.amount)<=0||
           (item.status&&!["Available","Sold","Rented"].includes(item.status)))
          throw Error("Check row "+(i+2)+" for missing fields, price or status.");
      });
      setItems(parsed.data);
    } catch(err){setError(err.message);}
  }
  if(!editable&&!canExport)return null;
  return <details className="co-card inventory-transfer">
    <summary>{editable?"Import / export CSV":"Export CSV"} · {rows.length} {t("Properties")}</summary>
    <div className="co-actions">
      <button disabled={!canExport||!rows.length} onClick={async()=>{
        try{
          const result=await request("export",{ids:rows.map(r=>r.id)});
          download("properties",result.rows.map(r=>[r.title,r.type,r.location,r.city,r.cents/100,r.state]));
        }catch(err){setError(err.message);}
      }}>{t(branch==="all"?"Export all properties CSV":"Export branch CSV")}</button>
      {editable && <><button onClick={()=>download("sample-properties",samples)}>{t("Download sample CSV")}</button>
      <button onClick={()=>{setError("");setItems(samples.map(row=>Object.fromEntries(columns.map((key,i)=>[key,row[i]]))));}}>{t("Preview 3 demo properties")}</button>
      <label>{t("Import CSV")}<input type="file" accept=".csv" onChange={preview}/></label></>}
    </div>
    {error && <p role="alert">{error}</p>}
    {items.length>0 && <>
      <p>Preview · {items.length} properties. Prices are in rupees. Duplicates cancel the whole import.</p>
      <div className="co-preview"><table><thead><tr>{columns.map(c=><th key={c}>{c}</th>)}</tr></thead>
        <tbody>{items.map((r,i)=><tr key={i}>{columns.map(c=><td key={c}>{r[c]}</td>)}</tr>)}</tbody></table></div>
      <div className="co-actions"><button onClick={()=>setItems([])}>{t("Cancel")}</button>
      <button className="co-primary" onClick={async()=>{if(await save({action:"importProperties",branch,items}))setItems([]);}}>{t("Confirm import")}</button></div>
    </>}
  </details>;
}
