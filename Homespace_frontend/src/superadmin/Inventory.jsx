import { useEffect, useState } from "react";
import { adminRequest } from "./adminApi";
import { Metrics, Status } from "./RecordUI";

export default function Inventory() {
  const [data,setData] = useState(null);
  const [project,setProject] = useState("");
  const [status,setStatus] = useState("");
  const [active,setActive] = useState(null);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [revision,reload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    adminRequest("/inventory", {signal:controller.signal}).then(setData).catch(err => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  },[revision]);

  function refresh() {
    setActive(null);
    setData(null);
    setError("");
    reload(value => value + 1);
  }

  const units = data?.units || [];
  const projects = new Map(units.map(unit => [String(unit.projectId),unit.project]));
  const flats = units.filter(unit => !project || String(unit.projectId) === project);
  const visible = flats.filter(unit => !status || unit.status === status);
  const booking = data?.bookings.find(entry => entry.unitId === active?.id && !entry.releasedAt);
  const history = data?.bookings.filter(entry => entry.unitId === active?.id) || [];

  async function submit(event) {
    event.preventDefault();
    const reference = new FormData(event.currentTarget).get("reference");
    setBusy(true);
    setError("");
    try {
      await adminRequest("/inventory/" + active.id + (booking ? "/release/" + booking.id : ""), {
        method:"POST", body: booking ? undefined : JSON.stringify({reference})
      });
      refresh();
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  }

  return <section className="sa-records hs-business">
    <header><div><h2>Flat inventory</h2><p>Reserve available flats. Release a reservation before completing a transaction.</p></div>
      <button className="btn btn-outline-primary" disabled={busy} onClick={refresh}>Refresh</button>
    </header>
    {error && <p role="alert">{error}</p>}
    {!data && !error && <p role="status">Loading flats…</p>}
    {data && <>
      <div className="hs-fields">
        <label>Project<select disabled={busy} value={project} onChange={e => {setProject(e.target.value); setActive(null);}}>
          <option value="">All projects</option>
          {[...projects].map(([id,name]) => <option key={id} value={id}>{name} · #{id}</option>)}
        </select></label>
        <label>Status<select disabled={busy} value={status} onChange={e => {setStatus(e.target.value); setActive(null);}}>
          <option value="">All statuses</option>
          {["AVAILABLE","RESERVED","SOLD","RENTED"].map(value => <option key={value}>{value}</option>)}
        </select></label>
      </div>
      <Metrics items={["Available","Reserved","Sold","Rented"].map(label => [label,flats.filter(unit => unit.status === label.toUpperCase()).length])}/>
      {active && <form key={active.id} onSubmit={submit}>
        <h3>{active.project} · Flat {active.number}</h3>
        {booking && <p>Reserved by {booking.createdBy} · {booking.reference}</p>}
        {active.status === "AVAILABLE" && <label className="mt-3">Booking reference
          <input required name="reference" maxLength={120} placeholder="Customer or lead reference"/></label>}
        <footer>
          <button type="button" className="btn btn-outline-primary" disabled={busy} onClick={() => setActive(null)}>Close</button>
          {(booking || active.status === "AVAILABLE") && <button className="btn btn-primary" disabled={busy}>
            {booking ? "Release reservation" : "Reserve flat"}</button>}
        </footer>
        {!!history.length && <details><summary>Reservation history</summary>{history.map(entry =>
          <p key={entry.id}>{entry.reference} · {entry.createdBy} · {new Date(entry.createdAt).toLocaleString()}
            {entry.releasedAt && " · Released by " + entry.releasedBy + " on " + new Date(entry.releasedAt).toLocaleString()}</p>)}</details>}
      </form>}
      {!visible.length && <p>No matching flats.</p>}
      <div className="hs-fields">
        {visible.map(unit => <button key={unit.id} disabled={busy} className="btn btn-light text-start border p-3"
          onClick={() => {setActive(unit);setError("");}}>
          <Status value={unit.status}/><strong className="d-block my-2">{unit.project} · {unit.number}</strong>
          <small>{unit.purpose} · ₹{Number(unit.price).toLocaleString("en-IN")}</small>
        </button>)}
      </div>
    </>}
  </section>;
}
