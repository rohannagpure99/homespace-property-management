import {useState} from "react";
import {Building2,ArrowLeft,ArrowRight} from "lucide-react";
import {canCreate,generateUnits} from "../../business-server/companyRules.mjs";
import {allowed} from "../../business-server/companyPolicy.mjs";
import {FormDialog,FormButton} from "./Organization";
import {rupees} from "./api";
import {useText} from "./language";
import FloorPlan from "./FloorPlan";

const purpose=u=>String(u.purpose||u.legacy?.purpose||"").toUpperCase();
const unique=values=>[...new Set(values)].sort((a,b)=>String(a).localeCompare(String(b),"en",{numeric:true}));
const states=["Available","Reserved","Sold","Rented"];

function UnitForm({building,owners,save,bulk=false}){
  const [plan,setPlan]=useState({towers:1,floors:1,each:4,start:101});
  let preview=[],warning="";
  try{preview=generateUnits(plan);}catch(e){warning=e.message;}
  return <FormButton drawer primary={!bulk} label={bulk?"Bulk add units":"+ Add Unit"} save={save}
    submit={bulk?"Create units":"Save unit"}
    build={values=>({...values,branch:building.branch,project:building.id,action:bulk?"bulkUnits":"create",kind:"Unit"})}>
    <h3 className="inventory-strip">{building.title}</h3>
    <div className="co-fields">
      {bulk?[["towers","Towers",26],["floors","Floors per tower",250],["each","Units per floor",99],["start","First number",9999]].map(([name,label,max])=>
        <label key={name}>{label}<input type="number" min="1" max={max} name={name} value={plan[name]} required onChange={e=>setPlan({...plan,[name]:e.target.value})}/></label>):
        <><label>Flat number<input name="title" required placeholder="A-101"/></label>
          <label>Tower<input name="tower" required placeholder="A"/></label>
          <label>Floor<input name="floor" required placeholder="1"/></label>
          <label>Owner<select name="owner"><option value="">Unassigned</option>{owners.map(o=><option value={o.id} key={o.id}>{o.name}</option>)}</select></label></>}
      <label>Purpose<select name="purpose"><option value="SALE">Sale</option><option value="RENT">Rent</option></select></label>
      <label>Price or monthly rent (₹)<input name="amount" type="number" min="0.01" step="0.01" required/></label>
      <label>Configuration<input name="bhk" maxLength={30} placeholder="2 BHK"/></label>
      <label>Carpet area (sq ft)<input name="area" type="number" min="0.01" max="1000000" step="0.01"/></label>
    </div>
    {bulk&&<section className="unit-preview">
      <strong>Preview · {preview.length} units</strong>
      {warning?<p role="alert">{warning}</p>:<><p>Each floor starts 100 numbers higher. Duplicates cancel the entire batch.</p>
      {preview.map(u=><span key={u.title}>{u.title}</span>)}</>}
    </section>}
  </FormButton>;
}

function UnitDetails({unit,building,people,user,rows,events,save,close,record}){
  const [error,report]=useState("");
  const name=id=>people.find(p=>p.id===id)?.name;
  const staff=["Admin","Manager","Agent"].includes(user.role)&&!user.readOnly;
  const customers=people.filter(p=>p.branch===unit.branch&&p.role==="Customer"&&p.enabled);
  const review=staff&&allowed(user,"Approve bookings");
  const links=rows.filter(r=>r.unit===unit.id||r.unitId===unit.id);
  const history=events.filter(e=>e.ref===unit.id);
  async function update(action,fields={}){
    const saved=await save({action,id:unit.id,...fields},report);
    if(saved)close();
    return saved;
  }
  return <FormDialog title={building.title+" · "+unit.title} close={close} error={error}>
    {()=> <div className="hs-form-content unit-details">
      <div className="unit-summary">{record(unit,(input)=>update(input.action,input))}</div>
      <div className="unit-actions">
      <section className="unit-facts"><strong>Unit details</strong>
      <div className="unit-location">Tower {unit.tower} · Floor {unit.floor} · {purpose(unit)||"Purpose unspecified"}</div>
      <div className="co-tags">{[unit.bhk,unit.area&&unit.area+" sq ft",name(unit.owner)&&"Owner · "+name(unit.owner),name(building.assignee)&&"Project lead · "+name(building.assignee)].filter(Boolean).map(label=><span key={label}>{label}</span>)}</div>
      </section>
      {unit.hold?<section><strong>Booking awaiting approval {name(unit.hold.client)}</strong>
        {review&&<div className="co-actions"><button onClick={()=>update("declineUnit")}>Decline</button>
        <button className="co-primary" onClick={()=>update("stage",{state:"Reserved",client:unit.hold.client})}>Approve booking</button></div>}</section>
      :staff&&unit.state==="Available"&&<>
        {customers.length?<form onSubmit={e=>{e.preventDefault();update("requestUnit",{client:e.currentTarget.elements.client.value});}}>
          <label>Booking request<select name="client" required><option value="">Select customer</option>{customers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <button>Request booking</button></form>:<small className="unit-note">Add a customer to this branch to request a booking.</small>}
        {allowed(user,"Change unit price")&&<form onSubmit={e=>{e.preventDefault();update("unitPrice",{amount:e.currentTarget.elements.amount.value});}}>
          <label>{purpose(unit)==="RENT"?"New monthly rent (₹)":"New price (₹)"}<input placeholder={String(unit.cents/100)} type="number" name="amount" min="0.01" step="0.01" required/></label><button>Update price</button></form>}
      </>}
      {links.length>0&&<strong>Linked records</strong>}
      {links.map(r=><p key={r.id}>{r.kind} · {r.title} · {r.state} {r.cents!=null&&rupees(r.cents)} {r.kind==="Documents"&&r.url&&<a href={r.url} target="_blank" rel="noreferrer">Open document</a>}</p>)}
      {history.length>0&&<details><summary>Recent activity</summary>{history.map(e=><p key={e.id}>{e.action} · {new Date(e.time).toLocaleString()}</p>)}</details>}
      </div>
    </div>}
  </FormDialog>;
}

export default function Buildings({rows,selected,choose,user,people,save,events,record,floorView,metrics}){
  const t=useText();
  const [query,search]=useState("");
  const [filters,set]=useState({});
  const [opened,open]=useState("");
  const projects=rows.filter(r=>r.kind==="Project");
  const all=rows.filter(r=>r.kind==="Unit");
  const building=projects.find(p=>p.id===selected);
  const matches=(...values)=>values.join(" ").toLowerCase().includes(query.toLowerCase().trim());
  if(!building){
    const visible=projects.filter(p=>matches(p.title,p.location,...all.filter(u=>u.project===p.id).map(u=>u.title)));
    return <>
      <input type="search" aria-label="Find building" placeholder="Search building, address or flat number" value={query} onChange={e=>search(e.target.value)}/>
      <div className="co-grid">{visible.map(p=>{
        const units=all.filter(u=>u.project===p.id);
        const photo=p.photo||rows.find(r=>r.id===p.property)?.photo||units.find(u=>u.photo)?.photo;
        return <article className="co-card building-card" key={p.id}>
          {photo?<img className="hs-photo" src={photo} alt=""/>:<div className="building-icon"><Building2 size={34}/></div>}
          <h3>{p.title}</h3><small>{p.location} · {unique(units.map(u=>u.tower)).length} towers</small>
          <div className="building-counts">{states.map(s=><span key={s}><b>{units.filter(u=>u.state===s).length}</b>{t(s)}</span>)}</div>
          <button className="co-primary" onClick={()=>choose(p.id)}>View units ({units.length}) <ArrowRight size={16}/></button>
        </article>;
      })}</div>
      {!visible.length&&<p>{projects.length?"No matching buildings.":"Create a building in Projects to begin."}</p>}
    </>;
  }
  const units=all.filter(u=>u.project===building.id);
  const unit=units.find(u=>u.id===opened);
  const choices={tower:unique(units.map(u=>u.tower)),floor:unique(units.filter(u=>!filters.tower||u.tower===filters.tower).map(u=>u.floor)),purpose:["SALE","RENT"],status:states};
  const visible=units.filter(u=>matches(u.title,u.bhk)&&Object.entries(filters).every(([k,v])=>!v||v===String(k==="status"?u.state:k==="purpose"?purpose(u):u[k])));
  const edit=canCreate(user,"Unit")&&!user.readOnly;
  return <>
    <div className="co-heading"><button onClick={()=>choose("")}><ArrowLeft size={16}/> Buildings</button><h3>{building.title}</h3>
      {edit&&<div className="co-actions">{[false,true].map(bulk=><UnitForm key={String(bulk)} bulk={bulk} building={building} save={save} owners={people.filter(p=>p.role==="Owner"&&p.enabled&&p.branch===building.branch)}/>)}</div>}
    </div>
    {metrics([["Units",units.length],...states.map(s=>[s,units.filter(u=>u.state===s).length])])}
    <div className="building-filters">
      <input type="search" placeholder="Flat number or BHK" aria-label="Search units" value={query} onChange={e=>search(e.target.value)}/>
      {Object.entries(choices).map(([key,options])=><select key={key} aria-label={key} value={filters[key]||""} onChange={e=>set({...filters,...(key==="tower"?{floor:""}:{}),[key]:e.target.value})}>
        <option value="">All {key==="status"?"statuses":key+"s"}</option>
        {options.map(v=><option key={v} value={v}>{["floor","tower"].includes(key)?t(key==="floor"?"Floor":"Tower")+" ":""}{t(v)}</option>)}
      </select>)}
      <button onClick={()=>{set({});search("");}}>Reset</button>
    </div>
    {!visible.length?<p>{units.length?"No matching units.":"No units in this building yet."}</p>:floorView?
      <FloorPlan projects={[building]} units={visible} open={open}/>:
      <div className="unit-table">{visible.sort((a,b)=>a.title.localeCompare(b.title,"en",{numeric:true})).map(u=>
        <button key={u.id} onClick={()=>open(u.id)}><strong>{u.title}</strong><span>Tower {u.tower} · Floor {u.floor}</span>
          <span>{purpose(u)||"—"}</span><b>{rupees(u.cents)}</b><span className="co-badge" data-status={u.state}>{u.hold?"Booking pending":t(u.state)}</span><ArrowRight size={16}/></button>)}</div>}
    {unit&&<UnitDetails {...{unit,building,people,user,rows,events,save,record}} close={()=>open("")}/>}
  </>;
}
