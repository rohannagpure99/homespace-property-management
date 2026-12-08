import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getPropertyImage } from "../utils/propertyImages";
import "./PropertyTypesPage.css";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8080";

// Keep these names aligned with the property types used in HomeSpace.
const PROPERTY_TYPES = [
  {
    name: "Apartment",
    description: "Find a comfortable apartment in the city you love.",
    icon: "🏢",
    imageType: "Apartment",
    aliases: ["apartment", "flat"],
  },
  {
    name: "Villa",
    description: "Explore spacious homes with room to relax and grow.",
    icon: "🏡",
    imageType: "Villa",
    aliases: ["villa"],
  },
  {
    name: "House",
    description: "Discover independent houses for everyday living.",
    icon: "🏠",
    imageType: "House",
    aliases: ["house", "independent house", "bungalow"],
  },
  {
    name: "Commercial Property",
    description: "Browse offices, shops and spaces for your business.",
    icon: "🏬",
    imageType: "Commercial",
    aliases: ["commercial property", "commercial", "office", "shop", "retail"],
  },
  {
    name: "Land",
    description: "Find plots and land for your next big plan.",
    icon: "🌿",
    imageType: "Land",
    aliases: ["land", "plot", "residential plot"],
  },
  {
    name: "PG / Co-living",
    description: "Explore flexible stays and shared living spaces.",
    icon: "🛏️",
    imageType: "Co-living",
    aliases: ["pg", "pg / co-living", "co-living", "coliving", "paying guest"],
  },
];

const normalize = (value) => String(value ?? "").trim().toLowerCase();

function matchesType(property, type) {
  const value = normalize(property.propertyType || property.type || property.category);
  return type.aliases.some((alias) => value === alias || value.includes(alias));
}

export default function PropertyTypesPage() {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Load real properties so each category shows an accurate listing count.
  useEffect(() => {
    const controller = new AbortController();

    async function loadTypes() {
      try {
        const response = await fetch(`${API_BASE}/api/properties`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Could not load property counts.");

        const data = await response.json();
        if (!Array.isArray(data)) throw new Error("Unexpected property data.");

        if (!controller.signal.aborted) {
          setProperties(data);
          setError("");
        }
      } catch (err) {
        if (err.name !== "AbortError" && !controller.signal.aborted) {
          setError(err.message || "Property counts are unavailable.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadTypes();
    return () => controller.abort();
  }, [reloadKey]);

  const visibleTypes = useMemo(
    () => PROPERTY_TYPES.filter((type) =>
      `${type.name} ${type.description}`.toLowerCase().includes(normalize(query))
    ),
    [query]
  );

  return (
    <div className="property-types-page">
      <header className="pt-hero">
        <div className="pt-container pt-hero-content">
          <span className="pt-eyebrow">HOMESPACE · EXPLORE PROPERTIES</span>
          <h1>Every space has a story. Find yours.</h1>
          <p>
            From modern apartments to independent homes and commercial spaces,
            explore the kind of property that fits your plans.
          </p>
          <a className="pt-primary-button" href="#explore-property-types">
            Explore property types <span aria-hidden="true">↘</span>
          </a>
        </div>
      </header>

      <main id="explore-property-types" className="pt-container pt-main">
        <div className="pt-heading-row">
          <div>
            <span className="pt-section-label">BROWSE BY CATEGORY</span>
            <h2>What are you looking for?</h2>
            <p>Choose a property type to start exploring HomeSpace listings.</p>
          </div>
          <Link className="pt-outline-button" to="/property-search">
            View all properties <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="pt-toolbar">
          <label className="pt-search-field">
            <span className="pt-search-icon" aria-hidden="true">⌕</span>
            <span className="pt-sr-only">Search property types</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search apartment, villa, land..."
            />
          </label>
          <button
            className="pt-refresh-button"
            type="button"
            disabled={loading}
            onClick={() => {
              setLoading(true);
              setReloadKey((key) => key + 1);
            }}
          >
            {loading ? "Refreshing..." : "↻ Refresh counts"}
          </button>
        </div>

        {error && (
          <p className="pt-notice" role="status">
            {error} You can still explore the property categories.
          </p>
        )}

        <p className="pt-results">Showing {visibleTypes.length} property types</p>

        {visibleTypes.length === 0 ? (
          <div className="pt-empty">
            <h3>No matching property types</h3>
            <p>Try another search or clear the search field.</p>
            <button type="button" onClick={() => setQuery("")}>Clear search</button>
          </div>
        ) : (
          <div className="pt-grid">
            {visibleTypes.map((type, index) => {
              const count = properties.filter((property) => matchesType(property, type)).length;
              return (
                <article
                  className="pt-card"
                  key={type.name}
                  style={{ animationDelay: `${index * 70}ms` }}
                >
                  <div className="pt-image-wrap">
                    <img
                      src={getPropertyImage({ propertyType: type.imageType })}
                      alt={`${type.name} property example`}
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.style.visibility = "hidden";
                      }}
                    />
                    <span className="pt-image-icon" aria-hidden="true">{type.icon}</span>
                  </div>

                  <div className="pt-card-content">
                    <div className="pt-card-title-row">
                      <h3>{type.name}</h3>
                      <span className="pt-count">
                        {loading ? "Loading..." : error ? "Count unavailable" : `${count} ${count === 1 ? "listing" : "listings"}`}
                      </span>
                    </div>
                    <p>{type.description}</p>
                    <Link
                      className="pt-card-link"
                      to={`/property-search?type=${encodeURIComponent(type.name)}`}
                    >
                      Explore {type.name} <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <section className="pt-bottom-banner">
        <div className="pt-container pt-bottom-inner">
          <div>
            <span className="pt-section-label">NEED A HAND?</span>
            <h2>Not sure which property suits you?</h2>
            <p>Tell us what you're looking for and we'll help you get started.</p>
          </div>
          <Link to="/contact" className="pt-primary-button">Contact HomeSpace →</Link>
        </div>
      </section>
    </div>
  );
}
