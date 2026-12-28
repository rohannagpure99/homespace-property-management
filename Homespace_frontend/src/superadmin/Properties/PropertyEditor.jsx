import { useEffect, useState } from "react";

const fields = [
  ["propertyName", "Property name", 100], ["propertyType", "Property type", 100],
  ["address", "Address", 255], ["state", "State", 255], ["city", "City", 255],
  ["locality", "Locality", 255], ["imageUrl", "Image URL", 2048],
];
const purposes = [
  ["BUY_HOME", "Buy home"], ["RENT_HOME", "Rent home"], ["BUY_LAND", "Buy land"],
  ["PG_COLIVING", "PG / co-living"], ["BUY_COMMERCIAL", "Buy commercial"],
  ["LEASE_COMMERCIAL", "Lease commercial"],
];
const details = ["areaSqFt", "bedrooms", "bathrooms", "balconies", "parkingSpaces", "furnishing",
  "floorNumber", "totalFloors", "yearBuilt", "amenities", "totalUnits"];

export default function PropertyEditor({ property, request, onClose, onSaved }) {
  const [draft, setDraft] = useState(() => ({
    propertyType: "Apartment", status: "Available", ...property,
    ownerId: property?.owner?.id ?? "", secretaryId: property?.secretary?.id ?? "",
  }));
  const [owners, setOwners] = useState([]);
  const [loadingOwners, setLoadingOwners] = useState(true);
  const [ownerError, setOwnerError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const apartment = draft.propertyType?.trim().toLowerCase().includes("apartment");

  useEffect(() => {
    const controller = new AbortController();
    request("/owners", { signal: controller.signal }).then(setOwners).catch((err) => {
      if (!controller.signal.aborted) setOwnerError(err.message);
    }).finally(() => {
      if (!controller.signal.aborted) setLoadingOwners(false);
    });
    return () => controller.abort();
  }, [request, attempt]);

  useEffect(() => {
    const onKey = (event) => { if (event.key === "Escape" && !saving) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, saving]);

  function setField(event) {
    const { name, value } = event.target;
    setDraft((previous) => ({ ...previous, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const payload = Object.fromEntries(fields.map(([name]) => [name, draft[name]?.trim() || null]));
      for (const name of details) payload[name] = draft[name] ?? null;
      payload.totalUnits = apartment && draft.totalUnits !== "" && draft.totalUnits != null ? Number(draft.totalUnits) : null;
      payload.price = Number(draft.price);
      payload.status = draft.status;
      payload.intent = draft.intent || null;
      if (draft.ownerId) payload.owner = { id: Number(draft.ownerId) };
      if (apartment && draft.secretaryId) payload.secretary = { id: Number(draft.secretaryId) };
      const saved = await request(property ? "/properties/" + property.id : "/properties", {
        method: property ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      onSaved(saved);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function ownerField(name, label, existing) {
    return (
      <label>{label}
        <select name={name} value={draft[name]} onChange={setField} required
          disabled={saving || loadingOwners || Boolean(ownerError)}>
          <option value="">{loadingOwners ? "Loading owners…" : "Select an owner"}</option>
          {existing && !owners.some((owner) => owner.id === existing.id) && (
            <option value={existing.id}>{existing.name}</option>
          )}
          {owners.map((owner) => <option key={owner.id} value={owner.id}>{owner.name}{owner.email ? " · " + owner.email : ""}</option>)}
        </select>
      </label>
    );
  }

  return (
    <div className="superadmin-properties-modal-backdrop">
      <section className="superadmin-properties-modal admin-property-editor" role="dialog" aria-modal="true" aria-labelledby="property-editor-title">
        <div className="superadmin-properties-modal-head">
          <h3 id="property-editor-title">{property ? "Edit Property" : "Add Property"}</h3>
          <button type="button" aria-label="Close editor" disabled={saving} onClick={onClose}>×</button>
        </div>
        <form onSubmit={submit}>
          <fieldset disabled={saving} className="admin-property-fields">
            {fields.map(([name, label, limit], index) => (
              <label key={name}>{label}
                <input name={name} maxLength={limit} value={draft[name] ?? ""} onChange={setField} required={index < 5} autoFocus={index === 0} />
              </label>
            ))}
            <label>Price (₹)<input name="price" type="number" min="0" step="0.01" required value={draft.price ?? ""} onChange={setField} /></label>
            <label>Status<select name="status" value={draft.status} onChange={setField}>
              {[...new Set(["Available", "Rented", "Sold", draft.status])].map((status) => <option key={status}>{status}</option>)}
            </select></label>
            <label>Purpose<select name="intent" value={draft.intent || ""} onChange={setField}>
              <option value="">Select purpose</option>
              {draft.intent && !purposes.some(([value]) => value === draft.intent) && <option>{draft.intent}</option>}
              {purposes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            {ownerField("ownerId", "Owner", property?.owner)}
            {apartment && ownerField("secretaryId", "Apartment secretary", property?.secretary)}
            {apartment && <label>Total units<input name="totalUnits" type="number" min="0" step="1" value={draft.totalUnits ?? ""} onChange={setField} /></label>}
          </fieldset>
          {ownerError && <p role="alert">{ownerError}{" "}
            <button type="button" className="superadmin-properties-view" onClick={() => {
              setOwnerError(""); setLoadingOwners(true); setAttempt((previous) => previous + 1);
            }}>Retry owners</button>
          </p>}
          {error && <p className="superadmin-properties-error" role="alert">{error}</p>}
          <div className="superadmin-properties-modal-actions">
            <button type="button" className="superadmin-properties-cancel" disabled={saving} onClick={onClose}>Cancel</button>
            <button type="submit" className="superadmin-properties-save" disabled={saving || loadingOwners || Boolean(ownerError)}>
              {saving ? "Saving…" : property ? "Save changes" : "Add property"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
