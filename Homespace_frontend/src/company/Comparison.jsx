import {useRef,useState} from "react";
import {rupees} from "./api";
import {useText} from "./language";

function range(units,purpose){
  const prices=units?.filter(u=>u.state==="Available"&&(u.purpose||u.legacy?.purpose)===purpose&&u.cents>0)
    .map(u=>u.cents);
  if(!prices?.length)return;
  const min=prices.reduce((a,b)=>Math.min(a,b)),max=prices.reduce((a,b)=>Math.max(a,b));
  return min===max?rupees(min):rupees(min)+" – "+rupees(max);
}

export default function Comparison({items,choose}){
  const dialog=useRef(null);
  const [diff,onlyDifferences]=useState(false);
  const t=useText();
  const fields=[
    ["Price",({row})=>row.cents!=null?rupees(row.cents):null],
    ["Purpose",i=>i.row.purpose||i.row.legacy?.purpose],["Category",i=>t(i.category)],["Type",i=>t(i.type)],["Status",i=>t(i.status)],
    ["City",i=>i.city],["State",i=>i.region],["Location",i=>i.row.location],
    ["Verification",i=>t(i.row.verified?"Verified":"Unverified")],
    ["Area (sq ft)",i=>i.row.area||i.row.legacy?.areaSqFt],
    ["Bedrooms",i=>i.row.bedrooms||i.row.legacy?.bedrooms],
    ["Bathrooms",i=>i.row.bathrooms||i.row.legacy?.bathrooms],
    ["Total flats",i=>i.flats?.length],
    ...["Available","Reserved","Sold","Rented"].map(state=>[state+" flats",i=>i.flats?.filter(u=>u.state===state).length]),
    ["Sale range",i=>range(i.flats,"SALE")],["Rent range",i=>range(i.flats,"RENT")],
    ["Configuration",i=>[...new Set(i.flats?.map(u=>u.bhk).filter(Boolean))].join(", ")]
  ].map(([name,get])=>[name,items.map(i=>get(i)??"")])
    .filter(([,values])=>values.some(v=>v!=="")&&(!diff||new Set(values.map(String)).size>1));
  const remove=id=>choose(items.filter(i=>i.row.id!==id).map(i=>i.row.id));
  return <div className="pb-selection">
    <strong aria-live="polite">{t("Compare")} · {items.length}/4</strong>
    {items.map(({row})=><button key={row.id} aria-label={t("Remove")+" "+row.title} onClick={()=>remove(row.id)}>{row.title} ×</button>)}
    <button onClick={()=>choose([])}>{t("Clear")}</button>
    <button className="co-primary" disabled={items.length<2} onClick={()=>dialog.current.showModal()}>{t("Compare properties")}</button>
    <dialog ref={dialog} className="pb-dialog pb-comparison" aria-label={t("Compare properties")}>
      <div className="co-heading"><h2>{t("Compare properties")}</h2>
        <button onClick={()=>dialog.current.close()}>{t("Close")}</button></div>
      <label className="hs-demo"><input type="checkbox" checked={diff} onChange={e=>onlyDifferences(e.target.checked)}/>{t("Differences only")}</label>
      <div className="pb-scroll" tabIndex={0}><table>
        <thead><tr><th scope="col">{t("Property")}</th>{items.map(({row})=>{
          const photo=row.photo||row.photos?.[0];
          return <th key={row.id} scope="col">{photo&&<img loading="lazy" src={photo} alt="" referrerPolicy="no-referrer"/>}
            {row.title}{row.demo&&" · "+t("Demo")}</th>;
        })}</tr></thead>
        <tbody>{fields.map(([name,values])=><tr key={name}><th scope="row">{t(name)}</th>
          {values.map((v,i)=><td key={items[i].row.id}>{v===""?"—":v}</td>)}</tr>)}</tbody>
      </table></div>
      {!fields.length&&<p>{t("No differences found")}</p>}
    </dialog>
  </div>;
}
