import { useEffect, useState } from "react";
import { adminRequest } from "../adminApi";

export default function PropertyOversight({ propertyId }) {
  const [view, setView] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!view) return;
    const controller = new AbortController();
    const path = view === "history" ? "/property-assignments/" + propertyId + "/history"
      : "/operations/properties/" + propertyId + "/contacts";
    adminRequest(path, { signal: controller.signal }).then(setData).catch((err) => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [propertyId, view]);

  function select(next) {
    if (next === view) return;
    setData(null);
    setError("");
    setView(next);
  }

  const contacts = view === "owner" ? [data?.owner].filter(Boolean) : data?.tenants;
  return (
    <section className="mt-3" aria-label="Property oversight">
      <div className="d-flex flex-wrap gap-2">
        {[["owner", "Owner"], ["tenants", "Tenants"], ["history", "Assignment history"]].map(([key, text]) => (
          <button key={key} type="button" aria-pressed={view === key} className="btn btn-outline-primary"
            onClick={() => select(key)}>{text}</button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {view && !data && !error && <p role="status">Loading…</p>}
      {data && view === "history" && (data.length ? <ul className="my-2">{data.map((entry) => (
        <li key={entry.id}>{new Date(entry.occurredAt).toLocaleString()} · {entry.actor} ·
          {" "}{entry.previousAssignee || "Unassigned"} → {entry.newAssignee || "Unassigned"}
        </li>
      ))}</ul> : <p>No direct assignment changes recorded yet.</p>)}
      {data && view !== "history" && (contacts.length ? <ul className="my-2">{contacts.map((person, index) => (
        <li key={index}>{[person.name, person.email, person.phone].filter(Boolean).join(" · ")}</li>
      ))}</ul> : <p>No linked {view === "owner" ? "owner" : "tenants"}.</p>)}
    </section>
  );
}
