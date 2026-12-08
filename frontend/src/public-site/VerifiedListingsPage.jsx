import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getPropertyImage } from "../utils/propertyImages";
import "./VerifiedListingsPage.css";

// HomeSpace Verified Listings
// Only properties explicitly marked as verified by the backend receive a verified badge.
const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");

const text = (value) => String(value ?? "").trim();

function isVerified(property) {
  // Support common backend field names without treating listing availability as verification.
  if (property.verified === true || property.isVerified === true) return true;
  const status = text(property.verificationStatus || property.verification_status).toUpperCase();
  return status === "VERIFIED" || status === "APPROVED";
}

function formatPrice(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return "Price on request";
  return `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(amount)}`;
}

function getTitle(property) {
  return text(property.propertyName || property.name || property.title) || "Property listing";
}

function getType(property) {
  return text(property.propertyType || property.type || property.category) || "Property";
}

function getLocation(property) {
  return [property.city, property.state].map(text).filter(Boolean).join(", ") || "Location not specified";
}

function getImage(property) {
  try {
    return getPropertyImage(property);
  } catch {
    return "";
  }
}

export default function VerifiedListingsPage() {
  const [properties, setProperties] = useState([]);
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [type, setType] = useState("");
  const [sort, setSort] = useState("newest");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchProperties() {
      try {
        const response = await fetch(`${API_BASE}/api/properties`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Unable to load listings (${response.status}).`);
        const result = await response.json();
        if (!Array.isArray(result)) throw new Error("Unexpected property response from server.");
        if (!controller.signal.aborted) {
          setProperties(result);
          setError("");
        }
      } catch (err) {
        if (err.name !== "AbortError" && !controller.signal.aborted) {
          setError(err.message || "Could not load listings.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void fetchProperties();
    return () => controller.abort();
  }, [refreshKey]);

  const verifiedProperties = useMemo(() => properties.filter(isVerified), [properties]);
  const cities = useMemo(() => [...new Set(verifiedProperties.map((p) => text(p.city)).filter(Boolean))].sort(), [verifiedProperties]);
  const types = useMemo(() => [...new Set(verifiedProperties.map(getType))].sort(), [verifiedProperties]);

  const visibleProperties = useMemo(() => {
    const query = search.trim().toLowerCase();
    const results = verifiedProperties.filter((property) => {
      const haystack = `${getTitle(property)} ${getLocation(property)} ${getType(property)}`.toLowerCase();
      return (!query || haystack.includes(query)) && (!city || text(property.city) === city) && (!type || getType(property) === type);
    });

    return results.sort((a, b) => {
      if (sort === "price-low") return (Number(a.price) || Infinity) - (Number(b.price) || Infinity);
      if (sort === "price-high") return (Number(b.price) || 0) - (Number(a.price) || 0);
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });
  }, [verifiedProperties, search, city, type, sort]);

  const clearFilters = () => {
    setSearch("");
    setCity("");
    setType("");
    setSort("newest");
  };

  const refresh = () => {
    setLoading(true);
    setRefreshKey((value) => value + 1);
  };

  return (
    <div className="verified-page">
      {/* Hero banner */}
      <header className="verified-hero">
        <div className="verified-container verified-hero-content">
          <span className="verified-eyebrow">HOMESPACE • TRUSTED DISCOVERY</span>
          <div className="verified-hero-mark" aria-hidden="true">✓</div>
          <h1>Explore verified property listings</h1>
          <p>Browse properties that have an explicit verification record in HomeSpace. Find your next place with greater confidence.</p>
          <a href="#verified-results" className="verified-primary-button">Explore verified homes <span aria-hidden="true">↗</span></a>
        </div>
      </header>

      {/* Quick overview */}
      <section className="verified-container verified-stats" aria-label="Verified listings summary">
        <div className="verified-stat"><strong>{verifiedProperties.length}</strong><span>Verified listings</span></div>
        <div className="verified-stat"><strong>{cities.length}</strong><span>Cities covered</span></div>
        <div className="verified-stat"><strong>{types.length}</strong><span>Property categories</span></div>
      </section>

      <main className="verified-container verified-main" id="verified-results">
        <div className="verified-heading">
          <div>
            <span className="verified-eyebrow">FIND YOUR NEXT PROPERTY</span>
            <h2>Verified homes & spaces</h2>
            <p>Filter the listings by location, property type, or name.</p>
          </div>
          <button className="verified-outline-button" type="button" onClick={refresh} disabled={loading}>
            {loading ? "Refreshing…" : "↻ Refresh listings"}
          </button>
        </div>

        {/* Search and filters */}
        <div className="verified-filters">
          <label className="verified-field verified-search-field">
            <span>Search listings</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search property, city or state" type="search" />
          </label>
          <label className="verified-field">
            <span>City</span>
            <select value={city} onChange={(event) => setCity(event.target.value)}>
              <option value="">All cities</option>
              {cities.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="verified-field">
            <span>Property type</span>
            <select value={type} onChange={(event) => setType(event.target.value)}>
              <option value="">All types</option>
              {types.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="verified-field">
            <span>Sort by</span>
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="newest">Newest first</option>
              <option value="price-low">Price: low to high</option>
              <option value="price-high">Price: high to low</option>
            </select>
          </label>
          <button className="verified-clear-button" type="button" onClick={clearFilters}>Clear filters</button>
        </div>

        {error && <div className="verified-alert" role="alert">{error} Please check the Spring Boot API and try again.</div>}

        <div className="verified-results-top">
          <p>{loading ? "Loading verified properties…" : `Showing ${visibleProperties.length} verified ${visibleProperties.length === 1 ? "listing" : "listings"}`}</p>
          
        </div>

        {loading ? (
          <div className="verified-grid" aria-label="Loading listings">
            {[1, 2, 3].map((item) => <div className="verified-skeleton" key={item} />)}
          </div>
        ) : visibleProperties.length === 0 ? (
          <div className="verified-empty">
            <span className="verified-empty-icon" aria-hidden="true">⌕</span>
            <h3>No verified listings found</h3>
            <p>{verifiedProperties.length === 0
              ? "No properties are explicitly marked as verified in the backend yet. Once verification is recorded, they will appear here."
              : "Try another city, property type, or search term."}</p>
            <button type="button" className="verified-outline-button" onClick={clearFilters}>Reset filters</button>
          </div>
        ) : (
          <div className="verified-grid">
            {visibleProperties.map((property) => (
              <article className="verified-card" key={property.id}>
                <div className="verified-card-image-wrap">
                  {getImage(property) ? (
                    <img
                      src={getImage(property)}
                      alt={getTitle(property)}
                      className="verified-card-image"
                      loading="lazy"
                      onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}
                    />
                  ) : <div className="verified-image-placeholder">HomeSpace</div>}
                  <span className="verified-card-badge">✓ Verified</span>
                </div>
                <div className="verified-card-content">
                  <span className="verified-card-type">{getType(property)}</span>
                  <h3>{getTitle(property)}</h3>
                  <p className="verified-card-location">⌖ {getLocation(property)}</p>
                  <div className="verified-card-meta">
                    {property.bedrooms != null && <span>{property.bedrooms} Beds</span>}
                    {property.bathrooms != null && <span>{property.bathrooms} Baths</span>}
                    {property.areaSqFt != null && <span>{property.areaSqFt} sq.ft.</span>}
                  </div>
                  <div className="verified-card-footer">
                    <strong>{formatPrice(property.price)}</strong>
                    <Link to={`/properties/${property.id}`} className="verified-card-link">View details →</Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <section className="verified-help">
        <div className="verified-container verified-help-inner">
          <div><h2>Need help with a property?</h2><p>Our team can help you understand the listing and its verification details.</p></div>
          <Link to="/contact" className="verified-primary-button">Contact HomeSpace →</Link>
        </div>
      </section>
    </div>
  );
}
