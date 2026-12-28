import { useCallback, useEffect, useMemo, useState } from "react";
import "./ListingPlans.css";

// API configuration: Spring Boot runs on port 8080 by default.
// These are Super Admin endpoints, not the public pricing endpoints.
const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";
const ADMIN_API = `${API_BASE}/api/admin/listing-plans`;

// Default values used when the Super Admin creates a new plan.
const emptyForm = {
  name: "",
  description: "",
  price: "",
  durationDays: "30",
  listingLimit: "1",
};

// Suggested packages are examples only; they are NOT saved to Supabase.
const suggestedPlans = [
  { name: "Basic", price: 0, durationDays: 30, listingLimit: 1 },
  { name: "Standard", price: 499, durationDays: 30, listingLimit: 3 },
  { name: "Premium", price: 1499, durationDays: 90, listingLimit: 10 },
  { name: "Business", price: 4999, durationDays: 90, listingLimit: 50 },
];

// Display prices in Indian rupees on plan cards and detail screens.
function formatPrice(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

// Read the JWT saved after login.
function getToken() {
  return localStorage.getItem("token");
}

// Shared API helper: attaches the login token and reports backend errors.
async function apiRequest(url, options = {}) {
  const token = getToken();
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try {
      const data = await response.json();
      message = data.message || data.error || message;
    } catch {
      // Some Spring Boot errors have no JSON body.
    }
    if (response.status === 404 || response.status === 405) {
      message = "The management API endpoint is not available yet. Check your Spring Boot controller.";
    }
    if (response.status === 401 || response.status === 403) {
      message = "You are not authorized. Please sign in as Super Admin and check backend permissions.";
    }
    throw new Error(message);
  }

  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

// Main Listing Plans screen shown inside the Super Admin dashboard.
export default function ListingPlans() {
  // Page data and loading / success / error messages.
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // Search, filter, and popup form state.
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [modal, setModal] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [form, setForm] = useState(emptyForm);

  // Fetch every plan, including inactive plans, from the admin API.
  const loadPlans = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // The admin endpoint must return BOTH active and inactive plans.
      const result = await apiRequest(ADMIN_API);
      if (!Array.isArray(result)) {
        throw new Error("Expected a list of listing plans from the backend.");
      }
      setPlans(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load listing plans when the Listing Plans page opens.
  // The API request runs asynchronously.
  useEffect(() => {
    const timer = setTimeout(() => {
      loadPlans();
    }, 0);

    // Clear the timer when the component unmounts.
    return () => clearTimeout(timer);
  }, [loadPlans]);

  // Search and status filters only affect the visible cards.
  const filteredPlans = useMemo(() => {
    const term = search.trim().toLowerCase();
    return plans.filter((plan) => {
      const matchesText =
        String(plan.name || "").toLowerCase().includes(term) ||
        String(plan.description || "").toLowerCase().includes(term);
      const matchesStatus =
        filter === "ALL" || (filter === "ACTIVE" ? plan.active : !plan.active);
      return matchesText && matchesStatus;
    });
  }, [plans, search, filter]);

  const activeCount = plans.filter((plan) => plan.active).length;

  // Open a blank form for a new property listing package.
  function openCreate() {
    setForm({ ...emptyForm });
    setSelectedPlan(null);
    setError("");
    setModal("create");
  }

  // Fill the form with the selected plan before editing it.
  function openEdit(plan) {
    setSelectedPlan(plan);
    setForm({
      name: plan.name || "",
      description: plan.description || "",
      price: String(plan.price ?? ""),
      durationDays: String(plan.durationDays ?? ""),
      listingLimit: String(plan.listingLimit ?? ""),
    });
    setError("");
    setModal("edit");
  }

  function openDetails(plan) {
    setSelectedPlan(plan);
    setModal("details");
  }

  function closeModal() {
    if (!saving) setModal(null);
  }

  function changeField(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  // Validate the form and call POST (create) or PUT (edit).
  async function savePlan(event) {
    event.preventDefault();
    const price = Number(form.price);
    const durationDays = Number(form.durationDays);
    const listingLimit = Number(form.listingLimit);

    if (!form.name.trim()) return setError("Plan name is required.");
    if (form.price === "" || !Number.isFinite(price) || price < 0)
      return setError("Enter a valid non-negative price.");
    if (!Number.isInteger(durationDays) || durationDays <= 0)
      return setError("Duration must be a positive whole number.");
    if (!Number.isInteger(listingLimit) || listingLimit <= 0)
      return setError("Listing limit must be a positive whole number.");

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      price,
      durationDays,
      listingLimit,
    };

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const editing = modal === "edit";
      await apiRequest(editing ? `${ADMIN_API}/${selectedPlan.id}` : ADMIN_API, {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      setModal(null);
      setNotice(editing ? "Listing plan updated successfully." : "Listing plan created successfully.");
      await loadPlans();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // Confirm and update a plan’s active/inactive status.
  
  // Activate or deactivate a listing plan.
  // Send the new status to Spring Boot using a URL parameter.
  async function changeStatus(plan) {

    // Check whether the plan is currently active.
    const action = plan.active ? "deactivate" : "activate";

    // Ask the Super Admin to confirm the action.
    const confirmed = window.confirm(
      `Are you sure you want to ${action} the ${plan.name} plan?`
    );

    if (!confirmed) {
      return;
    }

    // Calculate the new status.
    const newStatus = !plan.active;

    // Disable the selected button while saving.
    setBusyId(plan.id);
    setError("");
    setNotice("");

    try {

      // Send the status as a query parameter.
      // Example: /api/admin/listing-plans/3/status?active=false
      await apiRequest(
        `${ADMIN_API}/${plan.id}/status?active=${newStatus}`,
        {
          method: "PATCH"
        }
      );

      // Show a success message after the API succeeds.
      setNotice(
        `${plan.name} plan ${newStatus ? "activated" : "deactivated"} successfully.`
      );

      // Reload the plans from Supabase through Spring Boot.
      await loadPlans();

    } catch (err) {

      // Show an error if the update fails.
      setError(err.message);

    } finally {

      // Enable the button again.
      setBusyId(null);
    }
  }


  return (
    <section className="home-listing-plans">
      {/* Page heading and Add Plan button */}
      <div className="home-listing-header">
        <div>
          <h1>Listing Plan Management</h1>
          <p>Manage property advertising packages, prices, and listing limits.</p>
        </div>
        <button type="button" className="home-listing-primary" onClick={openCreate}>
          + Add New Plan
        </button>
      </div>

      {/* Dashboard summary: total, active, and inactive plans */}
      <div className="home-listing-stats">
        <div className="home-listing-stat"><span>Total Plans</span><strong>{plans.length}</strong></div>
        <div className="home-listing-stat"><span>Active Plans</span><strong>{activeCount}</strong></div>
        <div className="home-listing-stat"><span>Inactive Plans</span><strong>{plans.length - activeCount}</strong></div>
      </div>

      {notice && <div className="home-listing-notice" role="status">{notice}</div>}
      {error && <div className="home-listing-error" role="alert">{error}</div>}

      {/* Searchable listing plan cards loaded from the backend */}
      <div className="home-listing-panel">
        <div className="home-listing-toolbar">
          <div>
            <h2>Property Listing Plans</h2>
            <p>All packages configured for HomeSpace</p>
          </div>
          <div className="home-listing-controls">
            <input
              type="search"
              aria-label="Search plans"
              placeholder="Search plans..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <select aria-label="Filter plans" value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
            <button type="button" className="home-listing-outline" onClick={loadPlans}>Refresh</button>
          </div>
        </div>

        {loading ? (
          <div className="home-listing-empty">Loading listing plans...</div>
        ) : filteredPlans.length === 0 ? (
          <div className="home-listing-empty">
            <h3>No listing plans found</h3>
            <p>Try a different filter, or add your first property listing plan.</p>
          </div>
        ) : (
          <div className="home-listing-grid">
            {filteredPlans.map((plan) => (
              <article className="home-listing-card" key={plan.id}>
                <div className="home-listing-card-top">
                  <span className="home-listing-card-label">PROPERTY LISTING</span>
                  <span className={`home-listing-status ${plan.active ? "is-active" : "is-inactive"}`}>
                    {plan.active ? "Active" : "Inactive"}
                  </span>
                </div>
                <h3>{plan.name}</h3>
                <div className="home-listing-price">{formatPrice(plan.price)}</div>
                <p className="home-listing-description">{plan.description || "Property advertising package"}</p>
                <div className="home-listing-benefits">
                  <div><span>Duration</span><strong>{plan.durationDays} days</strong></div>
                  <div><span>Property Listings</span><strong>Up to {plan.listingLimit}</strong></div>
                </div>
                <div className="home-listing-card-actions">
                  <button type="button" className="home-listing-outline" onClick={() => openDetails(plan)}>View</button>
                  <button type="button" className="home-listing-outline" onClick={() => openEdit(plan)}>Edit</button>
                  <button
                    type="button"
                    className={plan.active ? "home-listing-danger" : "home-listing-primary"}
                    disabled={busyId === plan.id}
                    onClick={() => changeStatus(plan)}
                  >
                    {busyId === plan.id ? "Saving..." : plan.active ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Example pricing; this section does not create database records */}
      <div className="home-listing-suggestions">
        <h2>Suggested HomeSpace Packages</h2>
        <p>Reference pricing only. These packages are not added automatically to your database.</p>
        <div className="home-listing-suggestion-grid">
          {suggestedPlans.map((plan) => (
            <div className="home-listing-suggestion" key={plan.name}>
              <strong>{plan.name}</strong>
              <span>{formatPrice(plan.price)}</span>
              <small>{plan.durationDays} days · {plan.listingLimit} listings</small>
            </div>
          ))}
        </div>
      </div>

      {/* Shared popup for View Details, Add Plan, and Edit Plan */}
      {modal && (
        <div className="home-listing-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeModal();
        }}>
          <div className="home-listing-modal" role="dialog" aria-modal="true" aria-labelledby="home-listing-modal-title">
            <div className="home-listing-modal-header">
              <div>
                <h2 id="home-listing-modal-title">
                  {modal === "create" ? "Add Listing Plan" : modal === "edit" ? "Edit Listing Plan" : "Listing Plan Details"}
                </h2>
                <p>{modal === "details" ? "Review the package configuration" : "Set up a property listing package"}</p>
              </div>
              <button type="button" className="home-listing-close" onClick={closeModal} aria-label="Close">×</button>
            </div>

            {modal === "details" ? (
              <div className="home-listing-details">
                <div><span>Plan Name</span><strong>{selectedPlan.name}</strong></div>
                <div><span>Price</span><strong>{formatPrice(selectedPlan.price)}</strong></div>
                <div><span>Duration</span><strong>{selectedPlan.durationDays} days</strong></div>
                <div><span>Listing Limit</span><strong>{selectedPlan.listingLimit} properties</strong></div>
                <div><span>Status</span><strong>{selectedPlan.active ? "Active" : "Inactive"}</strong></div>
                <div className="home-listing-details-full"><span>Description</span><p>{selectedPlan.description || "No description provided."}</p></div>
                <div className="home-listing-modal-actions">
                  <button type="button" className="home-listing-outline" onClick={closeModal}>Close</button>
                  <button type="button" className="home-listing-primary" onClick={() => openEdit(selectedPlan)}>Edit Plan</button>
                </div>
              </div>
            ) : (
              <form onSubmit={savePlan} className="home-listing-form">
                <label>Plan Name <span>*</span>
                  <input name="name" value={form.name} onChange={changeField} maxLength={100} required placeholder="e.g. Premium" />
                </label>
                <label>Description
                  <textarea name="description" value={form.description} onChange={changeField} maxLength={1000} rows={4} placeholder="Describe the plan benefits..." />
                </label>
                <div className="home-listing-form-grid">
                  <label>Price (₹) <span>*</span>
                    <input type="number" name="price" value={form.price} onChange={changeField} min="0" step="0.01" required />
                  </label>
                  <label>Duration (days) <span>*</span>
                    <input type="number" name="durationDays" value={form.durationDays} onChange={changeField} min="1" step="1" required />
                  </label>
                </div>
                <label>Maximum Property Listings <span>*</span>
                  <input type="number" name="listingLimit" value={form.listingLimit} onChange={changeField} min="1" step="1" required />
                </label>
                {error && <div className="home-listing-error" role="alert">{error}</div>}
                <div className="home-listing-modal-actions">
                  <button type="button" className="home-listing-outline" disabled={saving} onClick={closeModal}>Cancel</button>
                  <button type="submit" className="home-listing-primary" disabled={saving}>
                    {saving ? "Saving..." : modal === "edit" ? "Save Changes" : "Create Plan"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
