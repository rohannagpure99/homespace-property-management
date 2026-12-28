import { useLocalList } from "./useLocalList";
import { Shortlist } from "./BuyerTools";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getPropertyImage } from "../utils/propertyImages";
import "./PropertySearchPage.css";

// Change VITE_API_URL in your .env file when deploying the backend.
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8080";

const formatPrice = (price) => {
  const amount = Number(price);
  if (!Number.isFinite(amount)) return "Price on request";
  return `₹${amount.toLocaleString("en-IN")}`;
};

const text = (value) => String(value ?? "").trim();

// Different backend versions sometimes use slightly different field names.
function getPropertyDetails(property) {
  return {
    id: property.id,
    name: text(property.propertyName || property.name || property.title) || "Beautiful property",
    city: text(property.city),
    state: text(property.state),
    address: text(property.address),
    type: text(property.propertyType || property.type || property.category) || "Property",
    intent: text(property.intent),
    status: text(property.status),
    price: Number(property.price),
    bedrooms: property.bedrooms ?? property.bhk,
    bathrooms: property.bathrooms,
    area: property.areaSqFt ?? property.area_sq_ft ?? property.area,
    image: property.imageUrl || property.image || property.thumbnailUrl || property.images?.[0]?.imageUrl || property.images?.[0]?.url || "",
  };
}



export default function PropertySearchPage() {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [purpose, setPurpose] = useState("all");
  const [maxPrice, setMaxPrice] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [favorites, saveFavorites] = useLocalList("hs.favorites");
  const [searches, saveSearches] = useLocalList("hs.searches");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [selected, setSelected] = useState([]);
  const toggle = (list, id) => list.includes(id) ? list.filter(item => item !== id) : [...list, id];

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    // Fetch property data from Spring Boot when the page opens or refreshes.
    async function fetchProperties() {
      try {
        const response = await fetch(`${API_BASE}/api/properties`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Could not load properties (${response.status}).`);
        const result = await response.json();
        if (!Array.isArray(result)) throw new Error("The server returned an unexpected response.");
        if (!controller.signal.aborted) {
          setProperties(result);
          setError("");
        }
      } catch (err) {
        if (err.name !== "AbortError" && !controller.signal.aborted) {
          setError(err.message || "Unable to load properties.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void fetchProperties();
    return () => controller.abort();
  }, [reloadKey]);

  const listings = useMemo(() => properties.map(getPropertyDetails), [properties]);

  const states = useMemo(() =>
    [...new Set(listings.map((item) => item.state).filter(Boolean))].sort(),
    [listings]
  );

  const cities = useMemo(() =>
    [...new Set(listings
      .filter((item) => !stateFilter || item.state === stateFilter)
      .map((item) => item.city)
      .filter(Boolean))].sort(),
    [listings, stateFilter]
  );

  const types = useMemo(() =>
    [...new Set(listings.map((item) => item.type).filter(Boolean))].sort(),
    [listings]
  );

  const filtered = useMemo(() => {
    const query = search.toLocaleLowerCase("en-IN").trim();
    const max = maxPrice ? Number(maxPrice) : null;

    const matches = listings.filter((item) => {
      const searchable = `${item.name} ${item.city} ${item.state} ${item.address} ${item.type}`
        .toLocaleLowerCase("en-IN");
      const intent = item.intent.toUpperCase();
      const matchesPurpose = purpose === "all" ||
        (purpose === "buy" && (intent.startsWith("BUY") || intent === "SALE")) ||
        (purpose === "rent" && (intent.startsWith("RENT") || intent === "LEASE"));

      return (!favoritesOnly || favorites.includes(item.id)) && (!query || searchable.includes(query)) &&
        (!stateFilter || item.state === stateFilter) &&
        (!cityFilter || item.city === cityFilter) &&
        (!typeFilter || item.type === typeFilter) &&
        matchesPurpose &&
        (max === null || (Number.isFinite(item.price) && item.price <= max));
    });

    if (sortBy === "price-low") matches.sort((a, b) => a.price - b.price);
    if (sortBy === "price-high") matches.sort((a, b) => b.price - a.price);
    if (sortBy === "name") matches.sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === "newest") matches.sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
    return matches;
  }, [favoritesOnly, favorites, listings, search, stateFilter, cityFilter, typeFilter, purpose, maxPrice, sortBy]);

  function clearFilters() { setFavoritesOnly(false);
    setSearch("");
    setStateFilter("");
    setCityFilter("");
    setTypeFilter("");
    setPurpose("all");
    setMaxPrice("");
    setSortBy("newest");
  }

  return (
    <div className="property-search-page">
      {/* Hero section */}
      <section className="ps-hero">
        <div className="ps-container ps-hero-content">
          <span className="ps-eyebrow">HOMESPACE • FIND YOUR PLACE</span>
          <h1>Discover a place you’ll love to call home.</h1>
          <p>Explore homes, apartments and plots across India. Filter listings to find the right fit for your lifestyle and budget.</p>
          <a className="ps-hero-button" href="#search-properties">Explore properties <span aria-hidden="true">↗</span></a>
        </div>
      </section>

      <main className="ps-container ps-main" id="search-properties">
        {/* Search panel */}
        <section className="ps-search-panel" aria-label="Property search filters">
          <div className="ps-panel-heading">
            <div>
              <span className="ps-eyebrow">SMART PROPERTY SEARCH</span>
              <h2>Find your perfect property</h2>
            </div>
            <button className="ps-reset" type="button" onClick={clearFilters}>↺ Clear filters</button>
          </div>

          <div className="ps-purpose-tabs" role="group" aria-label="Property purpose">
            {[["all", "All properties"], ["buy", "Buy"], ["rent", "Rent"]].map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={purpose === value ? "ps-purpose-tab active" : "ps-purpose-tab"}
                aria-pressed={purpose === value}
                onClick={() => setPurpose(value)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="ps-filters">
            <label className="ps-field ps-search-field">
              <span>Search by name or location</span>
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search Nagpur, apartment, villa..." />
            </label>
            <label className="ps-field">
              <span>State</span>
              <select value={stateFilter} onChange={(event) => { setStateFilter(event.target.value); setCityFilter(""); }}>
                <option value="">All states</option>
                {states.map((state) => <option key={state} value={state}>{state}</option>)}
              </select>
            </label>
            <label className="ps-field">
              <span>City</span>
              <select value={cityFilter} onChange={(event) => setCityFilter(event.target.value)}>
                <option value="">All cities</option>
                {cities.map((city) => <option key={city} value={city}>{city}</option>)}
              </select>
            </label>
            <label className="ps-field">
              <span>Property type</span>
              <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
                <option value="">All types</option>
                {types.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>
            <label className="ps-field">
              <span>Maximum price (₹)</span>
              <input type="number" min="0" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder="Any budget" />
            </label>
          </div>
        </section>

        <Shortlist listings={listings} selected={selected} onRemove={id => setSelected(toggle(selected,id))}
          searches={searches} onDelete={item => saveSearches(searches.filter(entry => entry !== item))}
          onSave={name => saveSearches([{name,search,stateFilter,cityFilter,typeFilter,purpose,maxPrice,sortBy}, ...searches.filter(entry => entry.name !== name)])}
          onApply={item => {
            setFavoritesOnly(false);
            setSearch(item.search); setStateFilter(item.stateFilter); setCityFilter(item.cityFilter);
            setTypeFilter(item.typeFilter); setPurpose(item.purpose); setMaxPrice(item.maxPrice); setSortBy(item.sortBy);
          }} />

        {/* Results header */}
        <div className="ps-results-heading">
          <div>
            <span className="ps-eyebrow">AVAILABLE LISTINGS</span>
            <h2>Explore properties</h2>
            <p>{loading ? "Loading properties..." : `${filtered.length} ${filtered.length === 1 ? "property" : "properties"} found`}</p>
          </div>
          <div className="ps-results-actions">
            <button type="button" className="btn btn-outline-primary" aria-pressed={favoritesOnly}
              onClick={() => setFavoritesOnly(!favoritesOnly)}>{favoritesOnly ? "All listings" : "Favourites (" + favorites.length + ")"}</button>
            <button className="ps-refresh" type="button" onClick={() => { setLoading(true); setReloadKey((key) => key + 1); }} disabled={loading}>↻ Refresh</button>
            <label className="ps-sort-label">
              <span>Sort by</span>
              <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                <option value="newest">Newest first</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
                <option value="name">Name: A to Z</option>
              </select>
            </label>
          </div>
        </div>

        {error && <div className="ps-message ps-error" role="alert">{error} <button type="button" onClick={() => { setLoading(true); setReloadKey((key) => key + 1); }}>Try again</button></div>}

        {loading ? (
          <div className="ps-loading" role="status">Loading your next home...</div>
        ) : filtered.length === 0 ? (
          <div className="ps-message ps-empty">
            <span aria-hidden="true">⌕</span>
            <h3>No properties found</h3>
            <p>Try a different location, property type or budget.</p>
            <button className="ps-hero-button" type="button" onClick={clearFilters}>Clear all filters</button>
          </div>
        ) : (
          <div className="ps-property-grid">
            {filtered.map((property, index) => (
              <article className="ps-property-card" key={property.id ?? `${property.name}-${index}`} style={{ animationDelay: `${Math.min(index, 8) * 65}ms` }}>
                <div className="ps-property-image-wrap">
                  <img
                        src={getPropertyImage(property)}
                        alt={property.propertyName || "Property image"}
                        className="property-search-card-image"
                        loading="lazy"
                        onError={(event) => {
                            event.currentTarget.onerror = null;
                            event.currentTarget.src =
                            "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80";
                        }}
                        />
                  <span className="ps-property-badge">{property.intent.replaceAll("_", " ") || "Featured"}</span>
                </div>
                <div className="ps-property-body">
                  <div className="ps-property-topline">
                    <span>{property.type}</span>
                    {property.status && <span className="ps-status">{property.status}</span>}
                  </div>
                  <h3>{property.name}</h3>
                  <div className="d-flex gap-2 flex-wrap my-2">
                    <button type="button" className="btn btn-sm btn-outline-primary" aria-pressed={favorites.includes(property.id)}
                      onClick={() => saveFavorites(toggle(favorites,property.id))}>{favorites.includes(property.id) ? "♥ Saved" : "♡ Save"}</button>
                    <button type="button" className="btn btn-sm btn-outline-secondary" aria-pressed={selected.includes(property.id)}
                      disabled={selected.length >= 3 && !selected.includes(property.id)}
                      onClick={() => setSelected(toggle(selected,property.id))}>{selected.includes(property.id) ? "Remove comparison" : "Compare"}</button>
                  </div>
                  <p className="ps-location">⌖ { [property.city, property.state].filter(Boolean).join(", ") || property.address || "Location not specified" }</p>
                  <div className="ps-features">
                    {property.bedrooms != null && <span>🛏 {property.bedrooms} Beds</span>}
                    {property.bathrooms != null && <span>◫ {property.bathrooms} Baths</span>}
                    {property.area != null && <span>▣ {property.area} sq.ft</span>}
                  </div>
                  <div className="ps-property-footer">
                    <strong>{formatPrice(property.price)}</strong>
                    {/* Adjust this route if your PropertyDetails page uses another path. */}
                    <Link to={`/properties/${property.id}`} className="ps-view-link">View details <span aria-hidden="true">→</span></Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <section className="ps-cta">
        <div className="ps-container ps-cta-inner">
          <div>
            <h2>Need help finding the right property?</h2>
            <p>Our team can help you explore your options.</p>
          </div>
          <Link to="/contact" className="ps-hero-button">Contact us →</Link>
        </div>
      </section>
    </div>
  );
}
