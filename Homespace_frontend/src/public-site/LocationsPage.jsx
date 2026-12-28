import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Chatbot from "../components/chatbot/Chatbot";
import "./LocationsPage.css";

const API = `${import.meta.env.VITE_API_URL || "http://localhost:8080"}/api`;

// Matches the state/city choices currently maintained in App.jsx.
// Move these to a dedicated backend locations API when one is available.
const STATE_CITY_MAP = {
  Delhi: ["New Delhi"],
  Goa: ["Margao", "Panaji"],
  Gujarat: ["Ahmedabad", "Surat"],
  Karnataka: ["Bengaluru"],
  "Madhya Pradesh": ["Bhopal", "Indore"],
  Maharashtra: ["Mumbai", "Nagpur", "Nashik", "Pune"],
  Rajasthan: ["Jaipur"],
  Telangana: ["Hyderabad"],
  "Uttar Pradesh": ["Lucknow"],
};

// Add real landmark photos to public/images/cities/ using these filenames.

const CITY_PHOTOS = {
  "new delhi":
    "https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=900&q=80",

  mumbai:
    "https://images.unsplash.com/photo-1570168007204-dfb528c6958f?auto=format&fit=crop&w=900&q=80",

  pune:
    "https://images.unsplash.com/photo-1572782252655-9c8771392601?auto=format&fit=crop&w=900&q=80",

  nagpur:
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSi-HurKjzP3KNsBx3XMBi8xxRClMm-p4LnNQikAfdFCkMS7dWrrx1n1qA&s=10",

  nashik:
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSd-B2vlKX_Lf6hmJVU_9y8_1Pcb9ylAaAwFuu6gi1AyEMKJ8qk1Qwka5C7&s=10",

  panaji:
    "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=900&q=80",

  margao:
    "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=900&q=80",

  hyderabad:
    "https://img.magnific.com/free-vector/hyderabad-india-skyline-with-panorama-white-background-vector-illustration-business-travel-tourism-concept-with-modern-buildings-image-banner-web-site_596401-155.jpg?semt=ais_hybrid&w=740&q=80",

  bengaluru:
    "https://images.unsplash.com/photo-1596176530529-78163a4f7af2?auto=format&fit=crop&w=900&q=80",

  ahmedabad:
    "https://img.magnific.com/premium-vector/ahmedabad-india-city-skyline-with-color-buildings-blue-sky-business-travel-tourism-concept-with-historic-architecture_119523-12721.jpg?semt=ais_hybrid&w=740&q=80",

  surat:
    "https://img.magnific.com/premium-vector/surat-india-city-skyline-with-color-buildings-isolated-white-surat-cityscape-with-landmarks_119523-12755.jpg?semt=ais_hybrid&w=740&q=80",

  bhopal:
    "https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=900&q=80",

  indore:
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRpWlE0JtMPnMGEEittg7i_zI5bVedD4ZMFH5o6crOA-36XZIBB6acS8dMD&s=10",

  jaipur:
    "https://images.unsplash.com/photo-1599661046827-dacff0c0f09a?auto=format&fit=crop&w=900&q=80",

  lucknow:
    "https://img.magnific.com/premium-vector/lucknow-india-city-skyline-with-gray-buildings-isolated-white-business-travel-tourism-concept-with-modern-architecture-lucknow-cityscape-with-landmarks_119523-14011.jpg?semt=ais_hybrid&w=740&q=80",
};



const FALLBACK_IMAGE =
  "https://img.magnific.com/premium-vector/background-skyscrapers-playful-cartoon-illustration-towering-skyscrapers_198565-8216.jpg?semt=ais_hybrid&w=740&q=80";

// Normalize city names for matching
const normalize = (value) =>
  String(value ?? "").trim().toLocaleLowerCase("en-IN");

// Return the actual online image URL
function cityImage(city) {
  const imageUrl = CITY_PHOTOS[normalize(city)];

  return imageUrl || FALLBACK_IMAGE;
}


function makeLocationList(properties) {
  const map = new Map();

  // Include every city in the current frontend location catalog,
  // even if there are no properties there yet.
  Object.entries(STATE_CITY_MAP).forEach(([state, cities]) => {
    cities.forEach((city) => {
      map.set(`${normalize(state)}|${normalize(city)}`, {
        state,
        city,
        count: 0,
      });
    });
  });

  // Include additional locations returned by Spring Boot.
  properties.forEach((property) => {
    const state = String(property.state ?? "").trim();
    const city = String(property.city ?? "").trim();
    if (!state || !city) return;

    const key = `${normalize(state)}|${normalize(city)}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(key, { state, city, count: 1 });
    }
  });

  return [...map.values()].sort(
    (a, b) => a.state.localeCompare(b.state) || a.city.localeCompare(b.city)
  );
}

export default function LocationsPage() {
  const [properties, setProperties] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedState, setSelectedState] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadProperties = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API}/properties`, { signal });
      if (!response.ok) throw new Error(`Unable to load properties (${response.status}).`);
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Unexpected property response.");
      setProperties(data);
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message || "Unable to load locations.");
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  
useEffect(() => {
  const controller = new AbortController();

  // Start the API request asynchronously.
  const fetchData = async () => {
    await loadProperties(controller.signal);
  };

  void fetchData();

  // Cancel the request when the component unmounts.
  return () => controller.abort();
}, [loadProperties]);


  const locations = useMemo(() => makeLocationList(properties), [properties]);
  const states = useMemo(
    () => [...new Set(locations.map((item) => item.state))].sort(),
    [locations]
  );
  const visibleLocations = useMemo(() => {
    const term = normalize(search);
    return locations.filter((item) => {
      const matchesState = !selectedState || item.state === selectedState;
      const matchesSearch = !term || normalize(`${item.city} ${item.state}`).includes(term);
      return matchesState && matchesSearch;
    });
  }, [locations, search, selectedState]);

  const listedCities = locations.filter((item) => item.count > 0).length;
  const totalProperties = locations.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="locations-page">
      <section className="locations-hero">
        <div className="locations-container locations-hero-content">
          <span className="locations-eyebrow">EXPLORE INDIA WITH HOMESPACE</span>
          <h1>Find your next home in a city you love.</h1>
          <p>Explore destinations, discover famous places, and browse real estate opportunities across India.</p>
          <a className="locations-primary-button" href="#browse-locations">Explore locations ↓</a>
        </div>
      </section>

      <section className="locations-container locations-overview" aria-label="Location statistics">
        <div className="locations-stat"><strong>{states.length}</strong><span>States</span></div>
        <div className="locations-stat"><strong>{locations.length}</strong><span>Cities</span></div>
        <div className="locations-stat"><strong>{totalProperties}</strong><span>Properties listed</span></div>
      </section>

      <main id="browse-locations" className="locations-container locations-browse">
        <div className="locations-section-heading">
          <div>
            <span className="locations-eyebrow">POPULAR DESTINATIONS</span>
            <h2>Explore cities & locations</h2>
            <p>{listedCities} cities currently have property listings.</p>
          </div>
          <button className="locations-refresh-button" type="button" disabled={loading} onClick={() => loadProperties()}>
            {loading ? "Refreshing..." : "↻ Refresh listings"}
          </button>
        </div>

        <div className="locations-filters">
          <label className="locations-field">
            <span>Search city or state</span>
            <input type="search" placeholder="e.g. Nagpur, Maharashtra" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <label className="locations-field">
            <span>Choose state</span>
            <select value={selectedState} onChange={(event) => setSelectedState(event.target.value)}>
              <option value="">All states</option>
              {states.map((state) => <option key={state} value={state}>{state}</option>)}
            </select>
          </label>
          <button className="locations-clear-button" type="button" onClick={() => { setSearch(""); setSelectedState(""); }}>
            Clear filters
          </button>
        </div>

        {error && <div className="locations-message locations-error" role="alert">{error} Showing available location information.</div>}
        <p className="locations-result-count">Showing {visibleLocations.length} {visibleLocations.length === 1 ? "city" : "cities"}</p>

        {visibleLocations.length === 0 ? (
          <div className="locations-message">No cities match your search. Try another city or clear the filters.</div>
        ) : (
          <div className="locations-grid">
            {visibleLocations.map((location) => (
              <article className="locations-card" key={`${normalize(location.state)}-${normalize(location.city)}`}>
                <div className="locations-card-image-wrapper">
                  <img
                    src={cityImage(location.city)}
                    alt={`View of ${location.city}`}
                    className="locations-card-image"
                    loading="lazy"
                    onError={(event) => {
                      if (!event.currentTarget.src.endsWith(FALLBACK_IMAGE)) {
                        event.currentTarget.src = FALLBACK_IMAGE;
                      }
                    }}
                  />
                  <span className="locations-image-badge">📍 {location.state}</span>
                </div>
                <div className="locations-card-body">
                  <span className="locations-card-state">{location.state}</span>
                  <h3>{location.city}</h3>
                  <p>{location.count} {location.count === 1 ? "property" : "properties"} listed</p>
                  {location.count > 0 ? (
                    <Link className="locations-card-link" to={`/properties?city=${encodeURIComponent(location.city)}`}>
                      View properties →
                    </Link>
                  ) : (
                    <span className="locations-coming-soon">No listings yet</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <section className="locations-help">
        <div className="locations-container locations-help-inner">
          <div><h2>Need help finding the right place?</h2><p>Our team can help you explore your next location.</p></div>
          <Link className="locations-primary-button" to="/contact">Contact us →</Link>
        </div>
      </section>
      {/* Chatbot is mounted here for the public Locations route. */}
      <Chatbot />
    </div>
  );
  
}
