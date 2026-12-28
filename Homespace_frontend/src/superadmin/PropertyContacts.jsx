import { Metrics, Person, Status } from "./RecordUI";
import { useEffect, useState } from "react";

const api = (import.meta.env.VITE_API_URL || "http://localhost:8080") + "/api";

async function readDirectory(path, signal) {
  const headers = { Authorization: "Bearer " + localStorage.getItem("token") };
  const response = await fetch(api + path, { headers, signal });
  if (!response.ok) throw new Error("Could not load records (" + response.status + ").");
  return response.json();
}

export default function PropertyContacts({ kind, onOpenProperty }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const owners = kind === "owners";
  const title = owners ? "Owners" : "Tenants";

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([readDirectory("/" + kind, controller.signal), readDirectory("/properties", controller.signal)])
      .then(([people, properties]) => {
        if (!controller.signal.aborted) setData({ people, properties });
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [kind]);

  const [linkFilter, setLinkFilter] = useState("");
  const term = query.trim().toLowerCase();
  const directory = (data?.people || []).map((person) => {
    const linked = data.properties.filter((property) => owners
      ? property.owner?.id === person.id
      : property.id === person.propertyId);
    return { person, linked, name: owners ? person.name : person.fullName };
  });
  const linkedCount = directory.filter(row => row.linked.length).length;
  const rows = directory.filter(({ person, linked, name }) =>
    (!linkFilter || Boolean(linked.length) === (linkFilter === "linked")) &&
    [name, person.email, person.phone, person.propertyName, ...linked.map((property) => property.propertyName)]
      .some((value) => String(value || "").toLowerCase().includes(term)));

  return (
    <section className="sa-records">
      <header><div><h2>{title}</h2><p>Find contact details and open linked properties.</p></div></header>
      {data && <Metrics items={[[title, directory.length], ["With property", linkedCount], ["Without property", directory.length - linkedCount]]} />}
      <div className="sa-tools">
        <label>Search
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
          aria-label={"Search " + kind} placeholder="Search by name, contact or property" /></label>
        <label>Property link<select value={linkFilter} onChange={e => setLinkFilter(e.target.value)}>
          <option value="">All contacts</option><option value="linked">With property</option><option value="missing">Without property</option>
        </select></label>
        <button type="button" className="btn btn-outline-primary" onClick={() => { setQuery(""); setLinkFilter(""); }}>Reset</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p role="status">Loading {kind}…</p>}
      {data && <div className="superadmin-properties-table-wrap">
        <table className="superadmin-properties-table superadmin-contact-table">
          <thead><tr>
            <th scope="col">Name</th><th scope="col">Email</th><th scope="col">Phone</th>
            <th scope="col">{owners ? "Properties" : "Property"}</th>
            {!owners && <th scope="col">Status</th>}
          </tr></thead>
          <tbody>
            {rows.map(({ person, linked, name }) => (
              <tr key={person.id}>
                <th scope="row"><Person name={name} /></th>
                <td>{person.email || "—"}</td><td>{person.phone || "—"}</td>
                <td>{linked.length ? linked.map((property) => (
                  <button key={property.id} type="button" className="btn btn-link p-0 d-block text-start"
                    onClick={() => onOpenProperty(property.id)}>{property.propertyName}</button>
                )) : person.propertyName || "—"}</td>
                {!owners && <td><Status value={person.status} /></td>}
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={owners ? 4 : 5}>No matching {kind}.</td></tr>}
          </tbody>
        </table>
      </div>}
    </section>
  );
}
