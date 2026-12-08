
import { useEffect, useMemo, useState } from "react";
import "./AgentDashboard.css";

// =====================================================
// 1. BACKEND API CONFIGURATION
// =====================================================

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8080";

// =====================================================
// 2. ASSIGNED PROPERTIES COMPONENT
// =====================================================

export default function AssignedProperties() {
  // Properties retrieved from PostgreSQL.
  const [properties, setProperties] = useState([]);

  // Search and status filter.
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Loading and error states.
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // =====================================================
  // 3. FETCH LOGGED-IN AGENT'S PROPERTIES
  // =====================================================

  useEffect(() => {
    const controller = new AbortController();

    async function loadProperties() {
      const token = localStorage.getItem("token");

      if (!token) {
        setError("Please log in to view your assigned properties.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          `${API_BASE_URL}/api/agent/properties`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        );

        if (response.status === 401) {
          throw new Error("Your session has expired. Please log in again.");
        }

        if (response.status === 403) {
          throw new Error("Only Agents can view assigned properties.");
        }

        if (!response.ok) {
          throw new Error("Unable to load assigned properties.");
        }

        const data = await response.json();

        setProperties(Array.isArray(data) ? data : []);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Something went wrong.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadProperties();

    return () => controller.abort();
  }, []);

  // =====================================================
  // 4. FILTER ASSIGNED PROPERTIES
  // =====================================================

  const filteredProperties = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return properties.filter((property) => {
      const searchableText = [
        property.propertyName,
        property.city,
        property.state,
        property.address,
        property.propertyType,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !keyword || searchableText.includes(keyword);

      const matchesStatus =
        statusFilter === "ALL" ||
        (property.status || "").toUpperCase() === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [properties, search, statusFilter]);

  // =====================================================
  // 5. FORMAT PROPERTY PRICE
  // =====================================================

  function formatPrice(price) {
    if (price == null) return "Not available";

    return `₹${Number(price).toLocaleString("en-IN")}`;
  }

  // =====================================================
  // 6. PAGE UI
  // =====================================================

  return (
    <div className="agent-page">
      <div className="agent-section-heading">
        <div>
          <h2>Assigned Properties</h2>
          <p>View the properties assigned to your Agent account.</p>
        </div>

        <span className="agent-count">
          {filteredProperties.length} Properties
        </span>
      </div>

      {/* SEARCH AND FILTERS */}
      <div className="agent-filters">
        <input
          type="search"
          placeholder="Search property, city or address..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search assigned properties"
        />

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter properties by status"
        >
          <option value="ALL">All Statuses</option>
          <option value="AVAILABLE">Available</option>
          <option value="RENTED">Rented</option>
          <option value="SOLD">Sold</option>
        </select>
      </div>

      {/* LOADING */}
      {loading && (
        <div className="agent-message">
          Loading assigned properties...
        </div>
      )}

      {/* ERROR */}
      {!loading && error && (
        <div className="agent-error" role="alert">
          {error}
        </div>
      )}

      {/* EMPTY STATE */}
      {!loading && !error && filteredProperties.length === 0 && (
        <div className="agent-panel">
          <p className="agent-empty">
            {properties.length === 0
              ? "No properties have been assigned to you yet."
              : "No properties match your search or filter."}
          </p>
        </div>
      )}

      {/* PROPERTY CARDS */}
      {!loading && !error && filteredProperties.length > 0 && (
        <div className="agent-property-grid">
          {filteredProperties.map((property) => (
            <article
              className="agent-property-card"
              key={property.id}
            >
              <div className="agent-property-image">
                {property.imageUrl ? (
                  <img
                    src={property.imageUrl}
                    alt={property.propertyName || "Property"}
                    loading="lazy"
                  />
                ) : (
                  <div className="agent-image-placeholder">
                    No property image
                  </div>
                )}
              </div>

              <div className="agent-property-content">
                <div className="agent-property-topline">
                  <span className="agent-status">
                    {property.status || "Unknown"}
                  </span>

                  <span className="agent-property-type">
                    {property.propertyType || "Property"}
                  </span>
                </div>

                <h3>{property.propertyName}</h3>

                <p className="agent-property-location">
                  {[property.city, property.state]
                    .filter(Boolean)
                    .join(", ") || property.address || "Location unavailable"}
                </p>

                <div className="agent-property-details">
                  <span>
                    {property.bedrooms ?? "—"} Bedrooms
                  </span>
                  <span>
                    {property.bathrooms ?? "—"} Bathrooms
                  </span>
                  <span>
                    {property.areaSqFt ?? "—"} sq.ft.
                  </span>
                </div>

                <div className="agent-property-footer">
                  <strong>{formatPrice(property.price)}</strong>

                  <span>Property #{property.id}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
