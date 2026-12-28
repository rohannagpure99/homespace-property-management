import { useEffect, useState } from "react";
import { adminRequest } from "./adminApi";

import { Metrics, Status, Person } from "./RecordUI";

const examples = [
  ["Aditi Rao", "Green Valley Villa", "Nagpur", "PENDING", 72],
  ["Kabir Shah", "Lake View House", "Ahmedabad", "IN_PROGRESS", 30],
  ["Neha Das", "Skyline Towers", "Bengaluru", "PENDING", 6],
  ["Riya Jain", "Sunrise Bungalow", "Nagpur", "CLOSED", 96],
  ["Arjun Roy", "Green Park Residence", "Lucknow", "IN_PROGRESS", 54],
];

function sampleEnquiries() {
  return examples.map(([name, propertyName, city, status, hours], id) => ({
    id, name, propertyName, city, status,
    manager: id % 2 ? "Meera Singh" : "Dev Sharma",
    agent: id % 2 ? "Anil Kumar" : "Sara Joshi",
    date: new Date(Date.now() - hours * 3600000).toISOString(),
  }));
}

function sampleOperations() {
  const enquiries = sampleEnquiries();
  // Local calendar dates keep visit times and the upcoming count in sync.
  const schedule = [
    [1, 10, "CONFIRMED"],
    [2, 14, "SCHEDULED"],
    [3, 16, "RESCHEDULED"],
    [-3, 11, "COMPLETED"],
    [-1, 15, "PENDING"],
  ];
  const visits = schedule.map(([offset, hour, status], index) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    date.setHours(hour, 0, 0, 0);
    return { ...enquiries[index], status, date: day(date) + "T" + hour + ":00:00" };
  });
  return { enquiries, visits };
}

const fields = ["city", "manager", "agent", "status"];
const day = (now = new Date()) => {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
};
const openVisit = (row) => ["SCHEDULED", "RESCHEDULED", "CONFIRMED", "PENDING"].includes(row.status?.toUpperCase());

export default function Operations({ onOpenProperty, initialView = "enquiries" }) {
  const [data, setData] = useState(null);
  const [view, setView] = useState(initialView);
  const [filters, setFilters] = useState({});
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    adminRequest("/operations", { signal: controller.signal }).then(setData).catch((err) => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, []);

  const [samples] = useState(sampleOperations);
  const [preview, setPreview] = useState({});
  const [query, setQuery] = useState("");
  const enquiries = view === "enquiries";
  const demo = preview[view] ?? (Boolean(error) || data?.[view]?.length === 0);
  const records = demo ? samples[view] : data?.[view] || [];
  const matches = (row) => [row.name, row.propertyName, row.city, row.agent, row.manager]
    .some(value => value?.toLowerCase().includes(query.trim().toLowerCase()));
  function reset() {
    setFilters({});
    setQuery("");
  }
  const visible = records.filter((row) => matches(row) && fields.every((field) => !filters[field] || row[field] === filters[field]));
  const today = day();
  const [now,setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const followUpCutoff = now - 48 * 60 * 60 * 1000;
  const awaitingFollowUp = records.filter((row) =>
    ["PENDING", "IN_PROGRESS"].includes(row.status?.toUpperCase())
    && row.date && new Date(row.date).getTime() < followUpCutoff).length;
  const upcoming = records.filter((row) => openVisit(row) && row.date?.slice(0, 10) >= today).length;
  const overdue = records.filter((row) => openVisit(row) && row.date && row.date.slice(0, 10) < today).length;

  return (
    <section className="sa-records">
      <header>
        <div><h2>{enquiries ? "Enquiries" : "Site Visits"}</h2>
        <p>{enquiries ? "Review enquiries and follow up with your team." : "Track scheduled and past-due property visits."}</p></div>
        <div className="d-flex flex-wrap gap-2 mb-3">
        {["enquiries", "visits"].map((type) => (
          <button key={type} type="button" className={view === type ? "btn btn-primary" : "btn btn-outline-primary"}
            aria-pressed={view === type} onClick={() => { setView(type); reset(); }}>
            {type === "visits" ? "Site Visits" : "Enquiries"}
          </button>
        ))}
      </div>
      </header>
      <div className="sa-source">
        <strong>{demo ? "Sample" : "Live"} {enquiries ? "enquiries" : "site visits"}{demo && " · Preview only"}</strong>
        <button type="button" className="btn btn-outline-primary" onClick={() => { setPreview({ ...preview, [view]: !demo }); reset(); }}>
          {demo ? "Show live records" : "View sample data"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p role="status">Loading operations…</p>}
      {(data || demo) && (
        <>
          <Metrics items={enquiries ? [
            ["Total enquiries", records.length],
            ["Pending", records.filter(row => row.status?.toUpperCase() === "PENDING").length],
            ["Open over 48 hours", awaitingFollowUp],
          ] : [["Total visits", records.length], ["Upcoming", upcoming], ["Past due", overdue]]} />
          <div className="sa-tools">
            <label>Search<input type="search" placeholder="Contact or property" value={query} onChange={e => setQuery(e.target.value)} /></label>
            {fields.map((field) => (
              <label key={field} className="text-capitalize">{field}
                <select className="form-select" value={filters[field] || ""}
                  onChange={(event) => setFilters({ ...filters, [field]: event.target.value })}>
                  <option value="">All</option>
                  {[...new Set(records.map((row) => row[field]).filter(Boolean))].sort().map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
            ))}
            <button type="button" className="btn btn-outline-primary" onClick={reset}>Reset</button>
          </div>
          <p role="status">{visible.length} of {records.length} records</p>
          <div className="superadmin-properties-table-wrap">
            <table className="superadmin-properties-table">
              <thead><tr>{["Contact", "Property", "City", "Manager", "Agent", "Status", "Date"].map((heading) => (
                <th key={heading} scope="col">{heading}</th>
              ))}</tr></thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td><Person name={row.name} /></td>
                    <td>{row.propertyId ? (
                      <button type="button" className="btn btn-link p-0 text-start" onClick={() => onOpenProperty(row.propertyId)}>
                        {row.propertyName}
                      </button>
                    ) : row.propertyName || "—"}</td>
                    <td>{row.city || "—"}</td><td>{row.manager || "—"}</td><td>{row.agent || "—"}</td>
                    <td><Status value={row.status} /></td><td>{demo ? new Date(row.date).toLocaleString("en-IN") : row.date?.replace("T", " ").slice(0, 16) || "—"}</td>
                  </tr>
                ))}
                {!visible.length && <tr><td colSpan={7}>No matching records.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
