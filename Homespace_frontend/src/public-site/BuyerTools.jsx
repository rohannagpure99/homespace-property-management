import { readList, useLocalList } from "./useLocalList";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

export function Shortlist({ listings, selected, onRemove, searches, onSave, onApply, onDelete }) {
  const [recent, clearRecent] = useLocalList("hs.recent");
  const viewed = recent.map(id => listings.find(item => item.id === id)).filter(Boolean);
  const homes = listings.filter(item => selected.includes(item.id));
  const [name, setName] = useState("");
  return <section className="bg-white border rounded-4 p-3 my-3 text-dark" aria-label="Personal search tools">
    <details>
      <summary className="fw-semibold">Saved searches ({searches.length}) · Recently viewed ({viewed.length})</summary>
      <p className="small text-secondary mt-2">Saved on this browser. Anyone using this browser can see these choices.</p>
      <form className="d-flex gap-2 flex-wrap mb-3" onSubmit={e => {
        e.preventDefault();
        if (name.trim()) { onSave(name.trim()); setName(""); }
      }}>
        <input className="form-control w-auto" required maxLength={50} value={name} onChange={e => setName(e.target.value)}
          placeholder="Name this search" aria-label="Search name" />
        <button className="btn btn-primary">Save current filters</button>
      </form>
      {searches.map(item => <div key={item.name} className="d-flex gap-2 align-items-center mb-2">
        <button className="btn btn-outline-primary" onClick={() => onApply(item)}>{item.name}</button>
        <button className="btn btn-link" onClick={() => onDelete(item)}>Remove</button>
      </div>)}
      {viewed.length > 0 && <div className="d-flex flex-wrap align-items-center gap-3">
        {viewed.map(home => <Link key={home.id} to={"/properties/"+home.id}>{home.name}</Link>)}
        <button className="btn btn-light" onClick={() => clearRecent([])}>Clear history</button>
      </div>}
    </details>
    {!!homes.length && <div className="table-responsive mt-3">
      <table className="table align-middle">
        <caption className="caption-top">Compare up to three properties</caption>
        <thead><tr><th>Property</th>{homes.map(home => <th key={home.id}>
          <Link to={"/properties/"+home.id}>{home.name}</Link>
          <button className="btn btn-link btn-sm" onClick={() => onRemove(home.id)}>Remove</button>
        </th>)}</tr></thead>
        <tbody>{Object.entries({city:"City", type:"Type", intent:"Purpose", price:"Price", area:"Area (sq ft)", bedrooms:"Beds", bathrooms:"Baths", status:"Status"})
          .map(([key,label]) => <tr key={key}><th>{label}</th>{homes.map(home =>
            <td key={home.id}>{key === "price" ? (home.price > 0 ? "₹" + home.price.toLocaleString("en-IN") : "On request") : home[key] || "—"}</td>
          )}</tr>)}</tbody>
      </table>
    </div>}
  </section>;
}

export function BuyerTools({ property }) {
  const [loan,setLoan] = useState(Math.round(Number(property.price || 0) * 0.8));
  const [rate,setRate] = useState("");
  const [years,setYears] = useState(20);
  useEffect(() => {
    const ids = readList("hs.recent");
    try { localStorage.setItem("hs.recent",JSON.stringify([property.id,...ids.filter(id => id !== property.id)].slice(0,8))); }
    catch { /* Browsing still works without storage. */ }
  }, [property.id]);
  const months = years * 12;
  const monthly = rate / 1200;
  const emi = monthly ? loan * monthly / (1 - (1 + monthly) ** -months) : loan / months;
  const valid = loan > 0 && rate !== "" && rate >= 0 && rate <= 100 && years > 0 && years <= 50 && Number.isInteger(Number(years));
  const address = [property.address,property.city,property.state].filter(Boolean).join(", ");
  return <div className="my-3 d-print-none">
    <div className="d-flex flex-wrap gap-2">
      <button className="btn btn-outline-primary" onClick={() => window.print()}>Print / Save PDF</button>
      {address && <a className="btn btn-outline-primary" href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(address)}
        target="_blank" rel="noreferrer">Find on map</a>}
      <a className="btn btn-outline-success" href={"https://wa.me/?text="+encodeURIComponent(property.propertyName+" "+window.location.href)} target="_blank" rel="noreferrer">Share on WhatsApp</a>
    </div>
    <details className="border rounded-3 p-3 mt-3">
      <summary className="fw-semibold">Estimate monthly EMI</summary>
      <div className="row g-3 mt-1">
        {[[loan,setLoan,"Loan amount (₹)"],[rate,setRate,"Annual interest (%)"],[years,setYears,"Years"]].map(([value,change,label]) =>
          <label key={label} className="col-md-4">{label}<input className="form-control" type="number" min="0" step="any" value={value} onChange={e => change(e.target.value)} /></label>)}
      </div>
      <p className="mt-3 mb-0" aria-live="polite">{valid ? "Estimated monthly payment ₹" + Math.round(emi).toLocaleString("en-IN") + " · Excludes fees and insurance." : "Enter a loan amount, annual rate and whole years (1–50)."}</p>
    </details>
  </div>;
}
