import { useEffect, useState } from "react";
import { adminRequest } from "./adminApi";

const key = ({ state, city, locality }) => JSON.stringify([state, city, locality]);
const label = ({ state, city, locality }) => state + " / " + city + " / " + (locality || "All areas");

export default function Territories({ managerId }) {
  const [locations, setLocations] = useState([]);
  const [grants, setGrants] = useState([]);
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const path = "/" + managerId + "/territories";

  useEffect(() => {
    const controller = new AbortController();
    adminRequest(path, { signal: controller.signal }).then((data) => {
      setLocations(data.locations);
      setGrants(data.grants);
      setLoaded(true);
    }).catch((err) => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [path]);

  function addGrant() {
    const location = locations.find((entry) => key(entry) === choice);
    if (!location) return;
    const sameCity = (grant) => grant.state === location.state && grant.city === location.city;
    setGrants((previous) => [...previous.filter((grant) => !sameCity(grant) ||
      (location.locality && grant.locality && key(grant) !== choice)), location]);
    setChoice("");
    setNotice("");
  }

  async function saveGrants() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const data = await adminRequest(path, { method: "PUT", body: JSON.stringify(grants) });
      setGrants(data.grants);
      setLocations(data.locations);
      setNotice("Territories saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="my-3" aria-label="Manager territories">
      <h3>Territories</h3>
      <p>Choose a city for all areas, or add individual localities.</p>
      {error && <p role="alert">{error}</p>}
      {!loaded && !error && <p role="status">Loading territories…</p>}
      {loaded && (
        <>
          <div className="d-flex flex-wrap gap-2">
            <select aria-label="Location to grant" value={choice} onChange={(event) => setChoice(event.target.value)} disabled={busy}>
              <option value="">Select a location</option>
              {[...locations].sort((a, b) => label(a).localeCompare(label(b))).map((entry) => (
                <option value={key(entry)} key={key(entry)}>{label(entry)}</option>
              ))}
            </select>
            <button type="button" className="btn btn-outline-primary" disabled={!choice || busy} onClick={addGrant}>Add territory</button>
          </div>
          {grants.length > 0 && <ul className="my-2">{grants.map((grant) => (
            <li key={key(grant)} className="mb-1">{label(grant)}{" "}
              <button type="button" className="btn btn-sm btn-outline-secondary" disabled={busy} aria-label={"Remove " + label(grant)}
                onClick={() => { setGrants((previous) => previous.filter((item) => key(item) !== key(grant))); setNotice(""); }}>
                Remove
              </button>
            </li>
          ))}</ul>}
          <button type="button" className="btn btn-primary mt-2" disabled={busy} onClick={saveGrants}>Save territories</button>
          {notice && <p role="status">{notice}</p>}
        </>
      )}
    </section>
  );
}
