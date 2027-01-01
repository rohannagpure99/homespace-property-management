import {today,openLead} from "../../business-server/companyRules.mjs";
import {useState} from "react";
import {Fields} from "./BusinessPanels";
import {allowed} from "../../business-server/companyPolicy.mjs";
import {rupees} from "./api";

function mapLink(r){
  const url=r.lat!=null&&r.lon!=null?"https://www.openstreetmap.org/?mlat="+r.lat+"&mlon="+r.lon:
    "https://www.openstreetmap.org/search?query="+encodeURIComponent([r.location,r.city].filter(Boolean).join(", "));
  return <a href={url} target="_blank" rel="noreferrer">Open in OpenStreetMap ↗</a>;
}

export function PropertyMap({properties}){
  const [selected,set]=useState([]);
  const [map,open]=useState(null);
  const [query,search]=useState("");
  const chosen=properties.filter(r=>selected.includes(r.id));
  const listings=(chosen.length?chosen:properties).filter(r=>[r.title,r.location,r.city,r.type].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <div className="inventory-filters"><input type="search" placeholder="Search by address, name or city" aria-label="Search map" value={query} onChange={e=>search(e.target.value)}/><button onClick={()=>{set([]);search("");open(null);}}>Clear filters</button></div>
    <details className="co-card"><summary>Compare listings ({chosen.length})</summary>
      {properties.map(r=><label key={r.id} className="hs-demo"><input type="checkbox" checked={selected.includes(r.id)}
        onChange={e=>set(e.target.checked?[...selected,r.id]:selected.filter(id=>id!==r.id))}/>{r.title}</label>)}
    </details>
    {chosen.length>1&&<div className="staff-report"><div><table>
      <thead><tr><th>Compare</th>{chosen.map(p=><th key={p.id}>{p.title}</th>)}</tr></thead>
      <tbody>{[["Price",p=>rupees(p.cents)],["Location",p=>p.location],["Type",p=>p.type],["Status",p=>p.state],["Verification",p=>p.verified?"Verified":"Pending"],["Nearby",p=>p.nearby]].map(([label,read])=>
        <tr key={label}><th>{label}</th>{chosen.map(p=><td key={p.id}>{read(p)||"—"}</td>)}</tr>)}</tbody>
    </table></div></div>}
    <div className="co-grid">{listings.map(r=><article className="co-card" key={r.id}>
      <h3>{r.title}</h3><p>{r.type} · {rupees(r.cents)} · {r.state}</p><p>{r.location} {r.city}</p>{mapLink(r)}
      <p>{r.nearby}</p>
      <div className="listing-links">{["Schools","Hospitals","Metro stations"].map(place=><a key={place} target="_blank" rel="noreferrer"
        href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(place+" near "+(r.lat!=null&&r.lon!=null?[r.lat,r.lon]:[r.location,r.city].filter(Boolean).join(", ")))}>{place} ↗</a>)}</div>{r.lat!=null&&r.lon!=null&&<>
        <button onClick={()=>open(map===r.id?null:r.id)}>{map===r.id?"Close map":"Load OpenStreetMap"}</button>
        {map===r.id&&<iframe title={r.title+" map"} width="100%" height="280" referrerPolicy="no-referrer"
          src={"https://www.openstreetmap.org/export/embed.html?layer=mapnik&bbox="+[r.lon-.01,r.lat-.01,Number(r.lon)+.01,Number(r.lat)+.01].join(",")+"&marker="+r.lat+","+r.lon}/>}
      </>}
    </article>)}</div>
    {!listings.length&&<p>No matching listings.</p>}
  </>;
}

export function RecordTools({row:r,user,save,canEdit}){
  const [qr,setQR]=useState("");
  if(r.kind==="Unit")return null;
  if(r.kind==="Lead")return <details><summary>Communication history ({r.notes?.length||0})</summary>
    <p>{r.location} {r.expected? " · Expected "+rupees(r.expected):""}</p>
    {r.notes?.map(n=><p key={n.time}>{n.author} · {new Date(n.time).toLocaleString()}<br/>{n.text}</p>)}
    {canEdit&&<form onSubmit={async e=>{
      e.preventDefault();const form=e.currentTarget;
      if(await save({action:"note",id:r.id,text:form.elements.note.value,followUp:form.elements.followUp?.value}))form.reset();
    }}><label>Call, message or meeting notes<input name="note" required maxLength={800}/></label>{openLead(r)&&<label>Next follow-up (optional)<input type="date" name="followUp" min={today()}/></label>}<button>Add note</button></form>}
  </details>;
  if(r.kind!=="Property")return null;
  const address=[r.location,r.city&&!r.location?.toLowerCase().includes(r.city.toLowerCase())?r.city:""].filter(Boolean).join(", ");
  const gallery=[...new Set(r.photos||[])].filter(url=>url&&url!==r.photo);
  async function brochure(print){
    const {toDataURL}=await import("qrcode");
    const src=await toDataURL([r.title,address,rupees(r.cents)].filter(Boolean).join(" · "));
    const image=new Image();
    image.src=src;
    await image.decode();
    setQR(src);
    if(print){
      const panel=document.getElementById("listing-"+r.id);
      panel.querySelector("img.hs-code").src=src;
      panel.querySelector("img.hs-code").hidden=false;
      panel.classList.add("hs-print");
      try{await panel.querySelector("img.hs-code").decode();window.print();}
      finally{panel.classList.remove("hs-print");}
    }
  }
  return <details className="listing-section"><summary>Media & pricing <span className="co-badge" data-status={r.verified?"Verified":"Pending"}>{r.verified?"Verified":"Unverified"}</span></summary>
    <div className="media-content">
      {r.reviewedBy&&<small>Last verification change · {r.reviewedBy} · {r.reviewedOn}</small>}
    <section id={"listing-"+r.id}>
      <div className="brochure-heading"><h3>{r.title}</h3><small>{r.verified?"Verified listing":"Verification pending"} · {today()}</small><p>{address} · {rupees(r.cents)}</p>
      {r.photo&&<img width="100%" alt={r.title} src={r.photo}/>}</div>
      {gallery.length>0&&<div className="listing-gallery">{gallery.map((url,i)=><a href={url} key={url} target="_blank" rel="noreferrer"><img alt={r.title+" · "+(i+1)} src={url} referrerPolicy="no-referrer"/></a>)}</div>}
      {r.nearby&&<p>{r.nearby}</p>}<div className="listing-links">{mapLink(r)}
      {Object.entries({Video:r.video,"360° tour":r.tour,"Floor plan":r.floorPlan}).map(([label,url])=>url&&<p key={label}><a href={url} target="_blank" rel="noreferrer">{label}</a></p>)}
      </div><img className="hs-code" alt="Property details QR" hidden={!qr} src={qr||undefined}/>
    </section>
    <div className="co-actions"><button onClick={()=>brochure(false)}>QR code</button><button onClick={()=>brochure(true)}>Print / Save PDF</button></div>
    {!!r.history?.length&&<strong>Price history</strong>}
    {r.history?.map((h,i)=><p key={i}>{h.date} · {rupees(h.from)} → {rupees(h.to)}</p>)}
    {canEdit&&<form className="co-stack" onSubmit={e=>{
      e.preventDefault();save({...Object.fromEntries(new FormData(e.currentTarget)),action:"listing",id:r.id});
    }}>
      <Fields defaults={{...r,price:r.cents/100}} schema={[["price","Price (₹)","number",true],["video","Video","url"],["tour","360° tour","url"],["floorPlan","Floor plan","url"],["nearby","Schools, hospitals & transport"],["lat","Latitude"],["lon","Longitude"]]}/>
      <label>Photos · one HTTPS URL per line (up to 8)<textarea name="photos" defaultValue={r.photos?.join("\n")}/></label>
      {user.role==="Admin"&&<label className="hs-demo"><input type="checkbox" name="verified" defaultChecked={r.verified}/>Verified</label>}
      <div className="listing-save"><button className="co-primary">Save listing</button>
      {allowed(user,"Delete property")&&<button type="button" onClick={()=>window.confirm("Delete "+r.title+"?")&&save({action:"removeProperty",id:r.id})}>Delete property</button>}</div>
    </form>}
    </div>
  </details>;
}
