
import { useEffect, useState } from "react";
import "./MyLeads.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8080";

// Empty site visit form
const emptyVisitForm = {
  visitorName: "",
  phone: "",
  email: "",
  visitDate: "",
  visitTime: "",
  notes: "",
};

// Format Indian currency
function formatPrice(price) {
  if (price === null || price === undefined || price === "") {
    return "-";
  }

  const amount = Number(price);

  if (!Number.isFinite(amount)) {
    return String(price);
  }

  return `₹${amount.toLocaleString("en-IN")}`;
}

// Format enquiry date
function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleDateString("en-IN");
}

// Current date in local time
function getToday() {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function MyLeads() {
  const [properties, setProperties] = useState([]);
  const [leads, setLeads] = useState([]);

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");
  const [leadsError, setLeadsError] = useState("");
  const [success, setSuccess] = useState("");

  const [selectedProperty, setSelectedProperty] =
    useState(null);

  const [modalMode, setModalMode] = useState("");

  const [visitForm, setVisitForm] = useState({
    ...emptyVisitForm,
  });

  const [saving, setSaving] = useState(false);

  // Load assigned properties and customer enquiries
  useEffect(() => {
    const controller = new AbortController();

    async function loadData() {
      try {
        setLoading(true);
        setError("");
        setLeadsError("");

        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error("Please log in again.");
        }

        const headers = {
          Authorization: `Bearer ${token}`,
        };

        // Load properties assigned by Super Admin
        const propertyResponse = await fetch(
          `${API_URL}/api/agent/properties`,
          {
            method: "GET",
            headers,
            signal: controller.signal,
          }
        );

        if (propertyResponse.status === 401) {
          throw new Error(
            "Session expired. Please log in again."
          );
        }

        if (propertyResponse.status === 403) {
          throw new Error(
            "You do not have permission to view properties."
          );
        }

        if (!propertyResponse.ok) {
          throw new Error(
            "Unable to load assigned properties."
          );
        }

        const propertyData =
          await propertyResponse.json();

        if (!Array.isArray(propertyData)) {
          throw new Error(
            "Invalid assigned properties response."
          );
        }

        setProperties(propertyData);

        // Load customer enquiries separately
        try {
          const leadResponse = await fetch(
            `${API_URL}/api/agent/leads`,
            {
              method: "GET",
              headers,
              signal: controller.signal,
            }
          );

          if (!leadResponse.ok) {
            throw new Error(
              "Unable to load customer enquiries."
            );
          }

          const leadData = await leadResponse.json();

          if (!Array.isArray(leadData)) {
            throw new Error(
              "Invalid customer enquiries response."
            );
          }

          setLeads(leadData);
        } catch (leadError) {
          if (leadError.name === "AbortError") {
            return;
          }

          setLeadsError(leadError.message);
          setLeads([]);
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => controller.abort();
  }, []);

  // Filter properties
  const filteredProperties = properties.filter(
    (property) => {
      const keyword = search.trim().toLowerCase();

      return [
        property.id,
        property.propertyName,
        property.propertyType,
        property.city,
        property.state,
        property.status,
      ].some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(keyword)
      );
    }
  );

  // Filter customer enquiries
  const filteredLeads = leads.filter((lead) => {
    const keyword = search.trim().toLowerCase();

    return [
      lead.id,
      lead.fullName,
      lead.propertyName,
      lead.enquiryType,
      lead.status,
    ].some((value) =>
      String(value ?? "")
        .toLowerCase()
        .includes(keyword)
    );
  });

  // Property statistics
  const availableProperties = properties.filter(
    (property) =>
      String(property.status || "")
        .toLowerCase() === "available"
  ).length;

  // Show property details
  function openPropertyDetails(property) {
    setSelectedProperty(property);
    setModalMode("details");
    setError("");
    setSuccess("");
  }

  // Open scheduling form
  function openSiteVisitForm(property) {
    const available =
      String(property.status || "")
        .toLowerCase() === "available";

    if (!available) {
      setError(
        "Site visits can only be scheduled for available properties."
      );
      return;
    }

    setSelectedProperty(property);
    setModalMode("visit");

    setVisitForm({
      ...emptyVisitForm,
    });

    setError("");
    setSuccess("");
  }

  // Close modal
  function closeModal() {
    if (saving) return;

    setSelectedProperty(null);
    setModalMode("");

    setVisitForm({
      ...emptyVisitForm,
    });
  }

  // Update site visit form
  function handleVisitChange(event) {
    const { name, value } = event.target;

    setVisitForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  // Save a new site visit
  async function handleScheduleVisit(event) {
    event.preventDefault();

    if (!selectedProperty || saving) return;

    if (
      !visitForm.visitorName.trim() ||
      !visitForm.phone.trim() ||
      !visitForm.visitDate ||
      !visitForm.visitTime
    ) {
      setError("Please complete all required fields.");
      return;
    }

    const visitDateTime = new Date(
      `${visitForm.visitDate}T${visitForm.visitTime}`
    );

    if (
      Number.isNaN(visitDateTime.getTime()) ||
      visitDateTime <= new Date()
    ) {
      setError(
        "Please select a future visit date and time."
      );
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Please log in again.");
      }

      const response = await fetch(
        `${API_URL}/api/agent/site-visits/property/${selectedProperty.id}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            visitorName: visitForm.visitorName.trim(),
            phone: visitForm.phone.trim(),
            email: visitForm.email.trim(),
            visitDate: visitForm.visitDate,
            visitTime: visitForm.visitTime,
            notes: visitForm.notes.trim(),
          }),
        }
      );

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error(
            "Session expired. Please log in again."
          );
        }

        if (response.status === 403) {
          throw new Error(
            "You cannot schedule a visit for this property."
          );
        }

        let message = "Unable to schedule site visit.";

        try {
          const result = await response.json();

          message =
            result.message ||
            result.detail ||
            message;
        } catch {
          // Use default error message
        }

        throw new Error(message);
      }

      setSuccess(
        `Site visit successfully scheduled for ${selectedProperty.propertyName}. Open My Site Visits to view the appointment.`
      );

      closeModal();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="agent-leads-page">
      {/* Page heading */}
      <div className="agent-leads-heading">
        <h2>My Leads</h2>
        <p>
          Manage assigned properties, customer enquiries
          and site visits.
        </p>
      </div>

      {/* Summary cards */}
      <div className="agent-leads-summary">
        <div className="agent-leads-summary-card">
          <span>Assigned Properties</span>
          <h3>{properties.length}</h3>
        </div>

        <div className="agent-leads-summary-card">
          <span>Customer Enquiries</span>
          <h3>{leads.length}</h3>
        </div>

        <div className="agent-leads-summary-card">
          <span>Available Properties</span>
          <h3>{availableProperties}</h3>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="agent-leads-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="agent-leads-success" role="status">
          {success}
        </div>
      )}

      {/* Assigned properties */}
      <section className="agent-leads-card">
        <div className="agent-leads-card-header">
          <div>
            <h3>Assigned Properties</h3>
            <p>
              View your assigned properties and manage
              customer site visits.
            </p>
          </div>

          <span className="agent-leads-count">
            {properties.length} Properties
          </span>
        </div>

        <input
          className="agent-leads-search"
          type="search"
          placeholder="Search property, city or status..."
          value={search}
          onChange={(event) =>
            setSearch(event.target.value)
          }
        />

        {loading ? (
          <p className="agent-leads-message">
            Loading assigned properties...
          </p>
        ) : filteredProperties.length === 0 ? (
          <p className="agent-leads-message">
            {properties.length === 0
              ? "No properties have been assigned to you."
              : "No properties match your search."}
          </p>
        ) : (
          <div className="agent-leads-property-grid">
            {filteredProperties.map((property) => {
              const available =
                String(property.status || "")
                  .toLowerCase() === "available";

              return (
                <article
                  key={property.id}
                  className="agent-leads-property-card"
                >
                  <div className="agent-leads-property-top">
                    <div>
                      <h4>
                        {property.propertyName ||
                          "Unnamed Property"}
                      </h4>

                      <p>
                        {[
                          property.city,
                          property.state,
                        ]
                          .filter(Boolean)
                          .join(", ") || "-"}
                      </p>
                    </div>

                    <span
                      className={
                        available
                          ? "agent-leads-property-status available"
                          : "agent-leads-property-status unavailable"
                      }
                    >
                      {property.status || "Unknown"}
                    </span>
                  </div>

                  <div className="agent-leads-property-info">
                    <div>
                      <span>Property Type</span>
                      <strong>
                        {property.propertyType || "-"}
                      </strong>
                    </div>

                    <div>
                      <span>Price</span>
                      <strong>
                        {formatPrice(property.price)}
                      </strong>
                    </div>

                    <div>
                      <span>Bedrooms</span>
                      <strong>
                        {property.bedrooms ?? "-"}
                      </strong>
                    </div>

                    <div>
                      <span>Area</span>
                      <strong>
                        {property.areaSqFt != null
                          ? `${property.areaSqFt} sq.ft.`
                          : "-"}
                      </strong>
                    </div>
                  </div>

                  <div className="agent-leads-property-actions">
                    <button
                      type="button"
                      className="agent-leads-outline-btn"
                      onClick={() =>
                        openPropertyDetails(property)
                      }
                    >
                      View Details
                    </button>

                    <button
                      type="button"
                      className="agent-leads-primary-btn"
                      disabled={!available}
                      onClick={() =>
                        openSiteVisitForm(property)
                      }
                    >
                      Manage Site Visit
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Customer enquiries */}
      <section className="agent-leads-card agent-leads-enquiries">
        <div className="agent-leads-card-header">
          <div>
            <h3>Customer Enquiries</h3>
            <p>
              Customer enquiries assigned to your account.
            </p>
          </div>

          <span className="agent-leads-count">
            {leads.length} Enquiries
          </span>
        </div>

        {loading ? (
          <p className="agent-leads-message">
            Loading customer enquiries...
          </p>
        ) : leadsError ? (
          <p className="agent-leads-error">
            {leadsError}
          </p>
        ) : filteredLeads.length === 0 ? (
          <p className="agent-leads-message">
            {leads.length === 0
              ? "No customer enquiries have been assigned yet."
              : "No enquiries match your search."}
          </p>
        ) : (
          <div className="agent-leads-table-wrapper">
            <table className="agent-leads-table">
              <thead>
                <tr>
                  <th>Lead ID</th>
                  <th>Customer Name</th>
                  <th>Property</th>
                  <th>Enquiry Type</th>
                  <th>Status</th>
                  <th>Received On</th>
                </tr>
              </thead>

              <tbody>
                {filteredLeads.map((lead) => (
                  <tr key={lead.id}>
                    <td>#{lead.id}</td>

                    <td>
                      {lead.fullName || "-"}
                    </td>

                    <td>
                      {lead.propertyName || "-"}
                    </td>

                    <td>
                      {lead.enquiryType || "-"}
                    </td>

                    <td>
                      <span className="agent-leads-status">
                        {lead.status || "PENDING"}
                      </span>
                    </td>

                    <td>
                      {formatDate(lead.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Property details / site visit modal */}
      {selectedProperty && modalMode && (
        <div
          className="agent-leads-modal-overlay"
          onClick={closeModal}
        >
          <div
            className="agent-leads-modal"
            role="dialog"
            aria-modal="true"
            aria-label={
              modalMode === "details"
                ? "Property Details"
                : "Schedule Site Visit"
            }
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div className="agent-leads-modal-header">
              <div>
                <h3>
                  {modalMode === "details"
                    ? "Property Details"
                    : "Schedule Site Visit"}
                </h3>

                <p>
                  {selectedProperty.propertyName}
                </p>
              </div>

              <button
                type="button"
                className="agent-leads-close-btn"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            {modalMode === "details" ? (
              <>
                <div className="agent-leads-details">
                  <p>
                    <strong>Property ID:</strong>{" "}
                    {selectedProperty.id}
                  </p>

                  <p>
                    <strong>Type:</strong>{" "}
                    {selectedProperty.propertyType || "-"}
                  </p>

                  <p>
                    <strong>Location:</strong>{" "}
                    {[
                      selectedProperty.address,
                      selectedProperty.city,
                      selectedProperty.state,
                    ]
                      .filter(Boolean)
                      .join(", ") || "-"}
                  </p>

                  <p>
                    <strong>Price:</strong>{" "}
                    {formatPrice(selectedProperty.price)}
                  </p>

                  <p>
                    <strong>Status:</strong>{" "}
                    {selectedProperty.status || "-"}
                  </p>

                  <p>
                    <strong>Bedrooms:</strong>{" "}
                    {selectedProperty.bedrooms ?? "-"}
                  </p>

                  <p>
                    <strong>Bathrooms:</strong>{" "}
                    {selectedProperty.bathrooms ?? "-"}
                  </p>

                  <p>
                    <strong>Area:</strong>{" "}
                    {selectedProperty.areaSqFt ?? "-"} sq.ft.
                  </p>
                </div>

                <div className="agent-leads-modal-actions">
                  <button
                    type="button"
                    className="agent-leads-outline-btn"
                    onClick={closeModal}
                  >
                    Close
                  </button>

                  <button
                    type="button"
                    className="agent-leads-primary-btn"
                    disabled={
                      String(
                        selectedProperty.status || ""
                      ).toLowerCase() !== "available"
                    }
                    onClick={() =>
                      openSiteVisitForm(selectedProperty)
                    }
                  >
                    Manage Site Visit
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={handleScheduleVisit}>
                <div className="agent-leads-form-grid">
                  <label>
                    Customer Name *
                    <input
                      name="visitorName"
                      value={visitForm.visitorName}
                      onChange={handleVisitChange}
                      required
                      maxLength={150}
                      placeholder="Enter customer name"
                    />
                  </label>

                  <label>
                    Phone Number *
                    <input
                      type="tel"
                      name="phone"
                      value={visitForm.phone}
                      onChange={handleVisitChange}
                      required
                      maxLength={20}
                      placeholder="Enter phone number"
                    />
                  </label>

                  <label>
                    Email
                    <input
                      type="email"
                      name="email"
                      value={visitForm.email}
                      onChange={handleVisitChange}
                      maxLength={150}
                      placeholder="Enter customer email"
                    />
                  </label>

                  <label>
                    Visit Date *
                    <input
                      type="date"
                      name="visitDate"
                      value={visitForm.visitDate}
                      onChange={handleVisitChange}
                      min={getToday()}
                      required
                    />
                  </label>

                  <label>
                    Visit Time *
                    <input
                      type="time"
                      name="visitTime"
                      value={visitForm.visitTime}
                      onChange={handleVisitChange}
                      required
                    />
                  </label>

                  <label className="agent-leads-full-width">
                    Notes
                    <textarea
                      name="notes"
                      value={visitForm.notes}
                      onChange={handleVisitChange}
                      rows={3}
                      maxLength={1000}
                      placeholder="Additional information"
                    />
                  </label>
                </div>

                <div className="agent-leads-modal-actions">
                  <button
                    type="button"
                    className="agent-leads-outline-btn"
                    onClick={closeModal}
                    disabled={saving}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="agent-leads-primary-btn"
                    disabled={saving}
                  >
                    {saving
                      ? "Scheduling..."
                      : "Schedule Visit"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
