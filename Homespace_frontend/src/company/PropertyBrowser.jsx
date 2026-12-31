import Comparison from "./Comparison";
import Paged from "./Paged";
import ViewButtons from "./ViewButtons";
import {useRef, useState, useMemo} from "react";
import {FormDialog} from "./Organization";
import {MapPin,Building2,ArrowRight,RotateCcw} from "lucide-react";
import {rupees} from "./api";
import {useText} from "./language";
import "./propertyBrowser.css";

function category(row) {
  const intent = row.intent || row.legacy?.intent || "";
  if (intent.includes("COMMERCIAL") || row.type === "Commercial") return "Commercial";
  if (row.type === "PG") return "PG / Co-living";
  return ({BUY_HOME:"Buy home",RENT_HOME:"Rent home",BUY_LAND:"Buy land",PG_COLIVING:"PG / Co-living"})[intent] || intent || "Unspecified";
}

function Flats({property, units}) {
  const dialog = useRef(null);
  const [opened,open]=useState(false);
  const t = useText();
  const available = units.filter(u => u.state === "Available").length;
  return <>
    <button className="pb-flats" onClick={() => {open(true);dialog.current.showModal();}}>
      {t("View flats")} ({units.length}) · {available} {t("Available")}
    </button>
    <dialog className="pb-dialog" onClose={()=>open(false)} ref={dialog} aria-label={property.title}>
      <div className="co-heading"><h3>{property.title} · {t("Apartment flats")}</h3>
        <button onClick={() => dialog.current.close()}>{t("Close")}</button></div>
      <div className="pb-counts">
        <b>{t("Total flats")} · {units.length}</b>
        {[...new Set(["Available","Sold","Rented",...units.map(u => u.state)])].map(status =>
          <span key={status}>{t(status)} · {units.filter(u => u.state === status).length}</span>)}
      </div>
      {opened && (units.length ? <div className="pb-scroll"><table>
        <thead><tr>{["Flat number","Purpose","Price","Status"].map(label => <th key={label}>{t(label)}</th>)}</tr></thead>
        <tbody>{units.map(u => <tr key={u.id}>
          <td>{u.title}</td><td>{u.purpose || u.legacy?.purpose || "—"}</td>
          <td>{u.cents == null ? "—" : rupees(u.cents)}</td><td>{t(u.state)}</td>
        </tr>)}</tbody>
      </table></div> : <p>{t("No flats linked to this property.")}</p>)}
    </dialog>
  </>;
}

export default function PropertyBrowser({headerState=false, records, rows, people, children}) {
  const t = useText();
  const [ids,choose]=useState([]);
  const [filters, setFilters] = useState({});
  const [list, setList] = useState(false);
  const {staff,items,byId}=useMemo(()=>{
    const staff = new Map(people.map(p => [p.id,p]));
    const projects = new Map(rows.filter(r => r.kind === "Project").map(r => [r.id,r.property]));
    const units = new Map();
    for (const row of rows) {
      if (row.kind !== "Unit") continue;
      const id = row.property || projects.get(row.project);
      if (!id) continue;
      if (!units.has(id)) units.set(id,[]);
      units.get(id).push(row);
    }
    const items = records.map(row => {
      const person = staff.get(row.assignee);
      const agent = person?.role === "Agent" ? person.id : "";
      const manager = person?.role === "Manager" ? person.id : person?.profile?.manager;
      return {row, category:category(row), type:row.type, region:row.region || row.legacy?.state,
        city:row.city, status:row.state, manager:manager || "-", agent:agent || "-",
        flats:/^apartment$/i.test(row.type) ? (units.get(row.id) || []).filter(u => u.branch === row.branch) : null};
    });
    const byId=new Map(items.map(item=>[item.row.id,item]));
    return {staff,items,byId};
  },[records,rows,people]);
  const selected=ids.filter(id=>byId.has(id));
  function compare(row){
    const checked=selected.includes(row.id);
    return <label className="pb-pick">
      <input type="checkbox" checked={checked} disabled={!checked&&selected.length>=4}
        aria-label={t("Compare")+" "+row.title}
        onChange={()=>choose(checked?selected.filter(id=>id!==row.id):[...selected,row.id])}/>
      {t("Compare")}
    </label>;
  }
  const fields = [
    ["category","Category","All categories"],["type","Type","All types"],
    ["region","State","All states"],["city","City","All cities"],
    ["manager","Responsible manager","All managers"],["agent","Assigned agent","All agents"],
    ["status","Status","All statuses"]
  ];
  const update = (key,value) => setFilters({...filters,[key]:value});
  const query = filters.search?.trim().toLowerCase();
  const matches = items.filter(item => fields.every(([key]) => !filters[key] || filters[key] === item[key])
    && (!query || [item.row.title,item.city,item.row.location,item.row.id,item.row.legacy?.id,item.type,item.status]
      .some(value => String(value ?? "").toLowerCase().includes(query))));
  if (filters.sort === "name") matches.sort((a,b) => a.row.title.localeCompare(b.row.title));
  if (["low","high"].includes(filters.sort)) matches.sort((a,b) => (a.row.cents-b.row.cents)*(filters.sort === "low" ? 1 : -1));
  const flats = matches.flatMap(item => item.flats || []);
  function dropdown([key,label,all]) {
    const role = {manager:"Manager",agent:"Agent"}[key];
    const options = role ? ["-",...people.filter(p => p.role === role).map(p => p.id)]
      : [...new Set(items.map(item => item[key]).filter(Boolean))].sort();
    return <label key={key}>{t(label)}
      <select value={filters[key] || ""} onChange={e => update(key,e.target.value)}>
        <option value="">{t(all)}</option>
        {options.map(value => <option key={value} value={value}>
          {role ? (value === "-" ? t("Unassigned") : staff.get(value).name) : t(value)}
        </option>)}
      </select>
    </label>;
  }
  return <div className="pb-browser">
    <div className={headerState?"pb-filters pb-location-header":"pb-filters"}>
      <label className="pb-search">{t("Search")}<input type="search" placeholder={t("Property name, city or ID")}
        value={filters.search || ""} onChange={e => update("search",e.target.value)}/></label>
      {dropdown(fields[6])}
      {fields.slice(0,6).filter(([key])=>!headerState||key!=="region").map(dropdown)}
    </div>
    <div className="pb-bar">
      <b aria-live="polite">{matches.length} / {items.length} {t("Properties")}
        {matches.some(m => m.flats) && " · "+flats.length+" "+t("Flats")+" · "+flats.filter(u => u.state === "Available").length+" "+t("Available")}</b>
      <select aria-label={t("Sort")} value={filters.sort || ""} onChange={e => update("sort",e.target.value)}>
        <option value="">{t("Default order")}</option><option value="name">A – Z</option>
        <option value="low">{t("Price")} ↑</option><option value="high">{t("Price")} ↓</option>
      </select>
      <button aria-label={t("Reset filters")} title={t("Reset filters")} onClick={() => setFilters({})}><RotateCcw size={17}/></button>
      <ViewButtons list={list} onChange={setList}/>
    </div>
    {!!selected.length&&<Comparison items={selected.map(id=>byId.get(id))} choose={choose}/>}
    <Paged items={matches} empty="No matching properties">{part=><div className={list ? "pb-list" : "pb-grid"}>{part.map(({row,flats}) =>
      children(row,flats && <Flats property={row} units={flats}/>,flats?.length,compare(row)))}</div>}</Paged>
  </div>;
}

export function ListingCard({compare,row,assignee,units,link,children}){
  const t=useText();
  const [open,setOpen]=useState(false);
  const [error,report]=useState("");
  const address=(row.location||"").trim();
  const city=row.city?.trim();
  const location=[address,city&&!address.toLowerCase().includes(city.toLowerCase())?city:""].filter(Boolean).join(", ");
  const photo=row.photo||row.photos?.[0];
  const close=()=>setOpen(false);
  return <article className="listing-card">
    <div className="listing-cover">{compare}
      {photo?<img loading="lazy" src={photo} alt="" referrerPolicy="no-referrer"/>:<Building2 size={36}/>}
      <span className="co-badge" data-status={row.state}>{t(row.state)}</span>
    </div>
    <div className="listing-info">
      <div className="listing-type">{[row.type,units!=null&&units+" "+t("Flats"),row.demo&&t("Demo record")].filter(Boolean).join(" · ")}</div>
      <h3 title={row.title}>{row.title}</h3>
      <div className="listing-address"><MapPin size={15}/><span title={location}>{location||"—"}</span></div>
      <div className="listing-value"><strong>{rupees(row.cents)}</strong><span title={assignee}>{assignee}</span></div>
    </div>
    <div className="listing-buttons">{link}<button className="co-primary" onClick={()=>{report("");setOpen(true);}}>{t("View details")} <ArrowRight size={16}/></button></div>
    {open&&<FormDialog title={row.title} close={close} error={error}>
      {()=> <div className="hs-form-content listing-detail">{children(report,close)}</div>}
    </FormDialog>}
  </article>;
}
