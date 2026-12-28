// React hooks used for page state, loading data, and filtering properties.
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getPropertyImage } from "../utils/propertyImages";
import Chatbot from "../components/chatbot/Chatbot";
import "./HomePage.css";

// Backend API address. VITE_API_URL can be set in the frontend .env file.
const companyOnly = import.meta.env.VITE_COMPANY_ONLY === 'true';
const API = `${import.meta.env.VITE_API_URL || "http://localhost:8080"}/api`;

// Main public homepage component. Visitors can browse properties without signing in.
function HomePage() {
  const navigate = useNavigate();
  // Property data received from the Spring Boot backend.
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchText, setSearchText] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [purpose, setPurpose] = useState("");
  const [showAll, setShowAll] = useState(false);

  // Remember the selected theme between page visits.
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("homespace-theme") === "dark"
  );

  // Apply the theme to the homepage and to global elements such as the chatbot.
  useEffect(() => {
    const theme = darkMode ? "dark" : "light";
    localStorage.setItem("homespace-theme", theme);
    document.documentElement.setAttribute("data-theme", theme);
  }, [darkMode]);

  // Check whether a login token is already stored in the browser.
  const isLoggedIn = Boolean(localStorage.getItem("token"));

  // Load all public properties once. Filtering Buy/Rent happens in the frontend,
  // so the backend query cannot accidentally restrict rentals to PG records only.
  useEffect(() => {
    if (companyOnly) {
      setLoading(false);
      setError('Public listings are not connected on this test site yet.');
      return;
    }
    let active = true;

    async function loadProperties() {
      try {
        setLoading(true);
        setError("");
        const response = await fetch(`${API}/properties`);
        if (!response.ok) throw new Error("Unable to load properties.");
        const data = await response.json();
        if (active) setProperties(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Property loading error:", err);
        if (active) setError("Unable to load properties. Please try again later.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProperties();
    return () => { active = false; };
  }, []);

  // Home resets every search/filter state and returns to the top of the page.
  const resetHome = () => {
    setSearchText("");
    setPropertyType("");
    setPurpose("");
    setShowAll(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Keep only properties whose status is Available.
  const availableProperties = useMemo(() => properties.filter(
    p => String(p.status || "").toLowerCase() === "available"
  ), [properties]);

  // Apply the search text, property type, and Buy/Rent filters.
  const filteredProperties = useMemo(() => availableProperties.filter(property => {
    const search = searchText.trim().toLowerCase();
    const matchesSearch = !search || [
      property.propertyName, property.propertyType, property.city,
      property.state, property.address
    ].some(value => String(value || "").toLowerCase().includes(search));
    const matchesType = !propertyType ||
      String(property.propertyType || "").toLowerCase() === propertyType.toLowerCase();
   
      const intent = String(property.intent || "").toUpperCase().trim();
const type = String(property.propertyType || "").toUpperCase().trim();
const status = String(property.status || "").toUpperCase().trim();

// Identify rental property types and rental intent
const isRental =
  intent.includes("RENT") ||
  intent.includes("LEASE") ||
  intent === "PG_COLIVING" ||
  intent === "PG" ||
  type.includes("PG") ||
  type.includes("PAYING GUEST") ||
  type.includes("APARTMENT") ||
  type.includes("VILLA") ||
  type.includes("HOUSE");

// Exclude rented, sold, or unavailable properties
const isAvailableForRent = isRental &&
  !["RENTED", "SOLD", "UNAVAILABLE"].includes(status);

const isForSale =
  intent.includes("BUY") ||
  intent.includes("SALE") ||
  intent.includes("SELL") ||
  (!intent && !isRental);

const matchesPurpose =
  !purpose ||
  (purpose === "BUY" && isForSale && !isRental) ||
  (purpose === "RENT" && isAvailableForRent);

  return matchesSearch && matchesType && matchesPurpose;
  }), [availableProperties, searchText, propertyType, purpose]);

  // Show 12 featured properties first. The button can reveal the remaining results.
  const visibleProperties = showAll ? filteredProperties : filteredProperties.slice(0, 12);

  // Display property prices in Indian currency format (INR).
  const formatPrice = price => new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 0
  }).format(Number(price) || 0);

  // Send visitors to login and remember the page they wanted to open afterward.
  const goToLogin = (returnTo = "/dashboard") => {
    navigate("/login", { state: { from: returnTo } });
  };

  // Homepage layout: navigation, search banner, property listings, and footer.
  return (
    <div className={`homepage ${darkMode ? "dark-mode" : "light-mode"}`}>
      {/* Main navigation and account links */}
      <nav className="home-navbar">
        {/* Brand logo stored in the public/images folder. */}
        <Link to="/" className="home-logo">
          <img src="/images/logo.png" alt="HomeSpace" />
        </Link>
        <div className="home-nav-links">
          <a href="#home" onClick={resetHome}>Home</a>
          <a href="#properties" onClick={() => { setPropertyType(""); setPurpose("BUY"); setShowAll(false); }}>Buy</a>
          <a href="#properties" onClick={() => { setPropertyType(""); setPurpose("RENT"); }}>Rent</a>
          {companyOnly ? <a href='#properties'>Properties</a> : <Link to='/properties'>Properties</Link>}
          <Link to="/property-search">Services</Link>
          <Link to="/about">About Us</Link>
          <Link to="/contact">Contact</Link>
        </div>
        <div className="home-auth">
          {/* Switch theme for the full homepage. */}
          <button
            type="button"
            className="theme-toggle"
            onClick={() => setDarkMode(current => !current)}
            aria-label="Toggle light and dark mode"
          >
            {darkMode ? "☀" : "☾"}
          </button>
          <Link to={companyOnly ? '/company/login' : '/login'}>Login</Link>
          <Link to={companyOnly ? '/company/register' : '/register'} className="register-btn">Register</Link>
        </div>
      </nav>

      {/* Hero banner with location search and property filters */}
      <section className="home-hero" id="home">
        <div className="hero-inner">
        <div className="hero-content">
          <span className="hero-eyebrow">YOUR PROPERTY, YOUR NEXT CHAPTER</span>
          <h1>Find a Better Place<br /><span>to Call Home</span></h1>
          <p>Discover homes, apartments, land and commercial spaces with a smarter property search experience</p>
          
            {/* Homepage property search bar */}
            <div className="hero-search">

                {/* Search input with search icon */}
                <div className="search-input-wrapper">
                    <span className="search-icon">⌕</span>

                    <input
                        type="search"
                        placeholder="Search property, address or city..."
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                document.getElementById("properties")
                                    ?.scrollIntoView({ behavior: "smooth" });
                            }
                        }}
                        aria-label="Search properties"
                    />
                </div>

                {/* Property type dropdown */}
                <div className="search-select-wrapper">
                    <select
                        value={propertyType}
                        onChange={(e) => setPropertyType(e.target.value)}
                        aria-label="Property type"
                    >
                        <option value="">Property Type</option>

                        {[...new Set(
                            properties.map(p => p.propertyType).filter(Boolean)
                        )].sort().map(type => (
                            <option key={type} value={type}>
                                {type}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Buy or Rent dropdown */}
                <div className="search-select-wrapper">
                    <select
                        value={purpose}
                        onChange={(e) => {
                            // Clear the type filter when Rent is selected.
                            // This allows PG, Apartment, Villa, and other rental types.
                            if (e.target.value === "RENT") {
                                setPropertyType("");
                            }
                            setPurpose(e.target.value);
                        }}
                        aria-label="Buying or renting"
                    >
                        <option value="">Buy / Rent</option>
                        <option value="BUY">Buy</option>
                        <option value="RENT">Rent</option>
                    </select>
                </div>

    {/* Search button */}
    <button
        type="button"
        className="search-submit-btn"
        onClick={() => {
            document.getElementById("properties")
                ?.scrollIntoView({ behavior: "smooth" });
        }}
    >
        <span>⌕</span> Search
    </button>

</div>

        </div>

        {/* Keep the photo in the second hero column, beside the text/search. */}
        <div className="hero-visual">
          <img
            src="/images/hero-home.jpg"
            alt="Modern home with garden"
            className="hero-home-image"
            onError={event => { event.currentTarget.style.display = "none"; }}
          />
          
        </div>
        </div>
      </section>

      {/* Quick filters for common property categories */}
      <section className="home-categories" aria-label="Property categories">
        <div className="category-grid">
          {[
            ["🏠", "All Properties", "Browse all listings", () => { setPurpose(""); setPropertyType(""); }],
            ["🏡", "Buy a Home", "Find a home to buy", () => setPurpose("BUY")],
            ["🔑", "Rent a Home", "Find your next rental", () => {
              // Reset the property type so all rental categories are included.
              setPropertyType("");
              setPurpose("RENT");
            }],
            ["🌳", "Buy Land", "Explore available plots", () => { setPropertyType("Land"); setPurpose("BUY"); }],
            ["🏢", "Commercial", "Office and retail spaces", () => setPropertyType("Commercial")]
          ].map(([icon, title, subtitle, action]) =>
            <button className="category-card" key={title} onClick={() => {
              action();
              document.getElementById("properties")?.scrollIntoView({ behavior: "smooth" });
            }}>
              <span className="category-icon">{icon}</span>
              <h3>{title}</h3><p>{subtitle}</p>
            </button>
          )}
        </div>
      </section>

      {/* Featured property cards loaded from the backend */}
      <section className="featured-section" id="properties">
        <div className="section-heading">
          <div><span className="section-kicker">HANDPICKED FOR YOU</span>
            <h2>Featured Properties</h2>
            <p>Explore available properties that could become your next home.</p>
          </div>
          <span className="listing-count">{filteredProperties.length} available listings</span>
        </div>

        {loading && <div className="property-message">Loading properties...</div>}
        {!loading && error && <div className="property-message property-error">{error}</div>}
        {!loading && !error && visibleProperties.length === 0 &&
          <div className="property-message">No available properties found. Try changing your search or filters.</div>}

        {!loading && !error && visibleProperties.length > 0 && (
          <div className="featured-property-grid">
            {visibleProperties.map(property => (
              <article className="featured-property-card" key={property.id}>
                <Link className="property-image-wrapper" to={`/properties/${property.id}`} aria-label={`View ${property.propertyName}`}>
                  <img src={getPropertyImage(property)} alt={property.propertyName || "Property"} loading="lazy"
                    onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = "/images/property-placeholder.png"; }} />
                  <span className="property-status">{property.status || "Available"}</span>
                </Link>
                <div className="property-card-content">
                  <span className="property-type">{property.propertyType || "Property"}</span>
                  <h3>{property.propertyName || "Property listing"}</h3>
                  <p className="property-location">📍 {[property.city, property.state].filter(Boolean).join(", ")
                   || property.address}</p>
                  <div className="property-details">
                    {property.bedrooms != null && <span>🛏 {property.bedrooms} Beds</span>}
                    {property.bathrooms != null && <span>🚿 {property.bathrooms} Baths</span>}
                    {property.areaSqFt != null && <span>▧ {property.areaSqFt} Sq.Ft.</span>}
                  </div>
                  <div className="property-card-footer">
                    <strong>{formatPrice(property.price)}</strong>
                    <Link to={`/properties/${property.id}`} className="view-property-link">View details →</Link>
                  </div>
                  <button className="contact-owner-btn" onClick={() =>
                    isLoggedIn ? navigate(`/properties/${property.id}`) : goToLogin(`/properties/${property.id}`)
                  }>View Details</button>
                </div>
              </article>
            ))}
          </div>
        )}
        {!loading && !error && filteredProperties.length > 12 && (
          <div className="show-all-wrap">
            <button className="show-all-btn" onClick={() => setShowAll(v => !v)}>
              {showAll ? "Show Featured Properties" : "Show All Properties"}
            </button>
          </div>
        )}
      </section>

      {/* Overview of the services offered by HomeSpace */}
      <section className="home-services" id="services">
        <span className="section-kicker">A SIMPLER PROPERTY JOURNEY</span>
        <h2>Everything You Need, in One Place</h2>
        <div className="service-grid">
          <article><span>🔎</span><h3>Discover Properties</h3>
          <p>Explore residential, land and commercial listings in one place.
            </p>
            </article>
          <article><span>📋</span>
            <h3>Compare Your Options</h3>
            <p>Review property details and find an option that suits your needs.</p>
          </article>
          
          <article><span>🤝</span><h3>Connect with Owners</h3>
            <p>Sign in to contact property owners and take the next step.</p>
          </article>
        </div>
      </section>

      {/* Short introduction to the HomeSpace platform */}
      <section className="home-about" id="about">
        <span className="section-kicker">ABOUT HOMESPACE</span>
        <h2>Find Your Place. Build Your Future.</h2>
        <p>HomeSpace makes it easier to discover and explore residential, 
         commercial and land properties through a simple, convenient platform.</p>
      </section>

      {/* Expanded HomeSpace footer based on the requested design. */}
      <footer className="home-footer homespace-footer" id="contact">
        <div className="footer-main">
          <div className="footer-brand">
            <Link to="/" className="footer-logo" onClick={resetHome}>
              <img src="/images/logo.png" alt="HomeSpace logo" />
            </Link>
            <h3>Find your place. Build your future.</h3>
            <p>A simple and modern platform to discover, compare and connect for residential, commercial and land properties.</p>
            <div className="footer-quick-links">
              <a href="#properties" onClick={() => { setPurpose("BUY"); setPropertyType(""); }}>🏠 Buy</a>
              <a href="#properties" onClick={() => { setPurpose("RENT"); setPropertyType(""); }}>🔑 Rent</a>
              <a href="#properties" onClick={() => { setPurpose("BUY"); setPropertyType("Land"); }}>📊 Invest</a>
            </div>
          </div>

          <div className="footer-column">
            <h3>Explore</h3>
            {companyOnly ? <a href='#properties'>Properties</a> : <Link to='/properties'>Properties</Link>}
            <Link to="/property-types">Property Types</Link>
            <Link to="/locations">Locations</Link>
          </div>

          <div className="footer-column">
          <h3>Services</h3>
          <Link to="/property-search">Property Search</Link>
          <Link to="/property-valuation">Property Valuation</Link>
          <Link to="/customer-support">Customer Support</Link>
          <Link to="/verified-listings">Verified Listings</Link>
          </div>

          <div className="footer-column">
          <h3>Company</h3>
          <Link to="/about">About Us</Link>
          <Link to="/terms">Terms &amp; Conditions</Link>
          <Link to="/privacy-policy">Privacy Policy</Link>
          <Link to="/contact">Contact Us</Link>
          </div>

          <div className="footer-newsletter">
            <div className="newsletter-heading"><span>🔔</span><h3>Stay Updated</h3></div>
            <p>Get the latest property listings, market updates and offers from HomeSpace.</p>
            <form onSubmit={(e) => { e.preventDefault(); window.alert("Newsletter signup will be available soon."); }}>
              <input type="email" placeholder="Enter your email" aria-label="Email address for updates" required />
              <button type="submit">Subscribe</button>
            </form>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© 2026 HomeSpace. All rights reserved.</span>
          <div className="footer-legal">
            <Link to="/terms">Terms &amp; Conditions</Link>
            <Link to="/privacy-policy">Privacy Policy</Link>
            <Link to="/">Sitemap</Link>
          </div>
          <div className="footer-socials" aria-label="Social links">
            <a href="#contact" aria-label="LinkedIn">in</a>
            <a href="#contact" aria-label="Instagram">◎</a>
            <a href="#contact" aria-label="Facebook">f</a>
            <a href="#contact" aria-label="YouTube">▶</a>
            <a href="#contact" aria-label="X">𝕏</a>
          </div>
        </div>
      </footer>

      {/* Shared chatbot component used by the homepage and dashboard. */}
      {!companyOnly && <Chatbot />}
    </div>
  );
}

export default HomePage;
