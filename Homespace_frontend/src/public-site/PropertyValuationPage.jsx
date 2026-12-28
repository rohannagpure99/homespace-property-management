import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./PropertyValuationPage.css";

// These rates are example inputs for a demo calculator, not live market data.
// Replace them with verified local rates or a backend valuation service before production.
const SAMPLE_RATES = {
  Nagpur: 5200,
  Pune: 8500,
  Mumbai: 18000,
  Nashik: 4800,
  Bengaluru: 9500,
  Hyderabad: 7800,
  Jaipur: 5700,
  "New Delhi": 12500,
  Other: 6000,
};

const PROPERTY_TYPES = [
  { value: "Apartment", factor: 1 },
  { value: "House", factor: 1.08 },
  { value: "Villa", factor: 1.25 },
  { value: "Commercial Property", factor: 1.18 },
];

const INITIAL_FORM = {
  city: "Nagpur",
  propertyType: "Apartment",
  area: "1200",
  bedrooms: "2",
  age: "0-5",
  condition: "Good",
};

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

function estimateProperty(form) {
  const area = Number(form.area);
  if (!Number.isFinite(area) || area < 100 || area > 100000) return null;

  const rate = SAMPLE_RATES[form.city] ?? SAMPLE_RATES.Other;
  const typeFactor = PROPERTY_TYPES.find((item) => item.value === form.propertyType)?.factor ?? 1;
  const ageFactor = { "0-5": 1, "6-10": 0.94, "11-20": 0.87, "20+": 0.78 }[form.age] ?? 1;
  const conditionFactor = { Excellent: 1.07, Good: 1, Average: 0.93, "Needs renovation": 0.82 }[form.condition] ?? 1;
  const bedroomFactor = form.propertyType === "Commercial Property" ? 1 : 1 + Math.min(Number(form.bedrooms) || 0, 5) * 0.005;

  const midpoint = Math.round(area * rate * typeFactor * ageFactor * conditionFactor * bedroomFactor);
  return {
    low: Math.round(midpoint * 0.88),
    midpoint,
    high: Math.round(midpoint * 1.12),
    rate,
  };
}

export default function PropertyValuationPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [showResult, setShowResult] = useState(false);
  const [submittedForm, setSubmittedForm] = useState(null);

  const estimate = useMemo(
    () => (submittedForm ? estimateProperty(submittedForm) : null),
    [submittedForm]
  );

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setShowResult(false);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!estimateProperty(form)) return;
    setSubmittedForm({ ...form });
    setShowResult(true);
    window.requestAnimationFrame(() => {
      document.getElementById("valuation-result")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  const resetForm = () => {
    setForm(INITIAL_FORM);
    setSubmittedForm(null);
    setShowResult(false);
  };

  const areaIsValid = Number(form.area) >= 100 && Number(form.area) <= 100000;

  return (
    <div className="valuation-page">
      <section className="valuation-hero">
        <div className="valuation-container valuation-hero-layout">
          <div className="valuation-hero-copy">
            <span className="valuation-eyebrow">HOMESPACE PROPERTY TOOLS</span>
            <h1>Discover what your property could be worth.</h1>
            <p>
              Explore a quick, illustrative price range based on your property's
              location, size, type, age and condition.
            </p>
            <a className="valuation-hero-button" href="#valuation-calculator">
              Estimate property value <span aria-hidden="true">↗</span>
            </a>
            <div className="valuation-hero-points" aria-label="Calculator highlights">
              <span>✓ Simple form</span>
              <span>✓ Instant estimate</span>
              <span>✓ No sign-in required</span>
            </div>
          </div>
          <div className="valuation-hero-visual" aria-hidden="true">
            <div className="valuation-visual-house">⌂</div>
            <div className="valuation-floating-card">
              <span>Understand your property</span>
              <strong>Estimate with confidence</strong>
              <small>Illustrative range • Not an appraisal</small>
            </div>
          </div>
        </div>
      </section>

      <main className="valuation-container valuation-main" id="valuation-calculator">
        <div className="valuation-section-heading">
          <span className="valuation-eyebrow">PROPERTY VALUE ESTIMATOR</span>
          <h2>Tell us about your property</h2>
          <p>Enter a few details to see a sample valuation range in Indian rupees.</p>
        </div>

        <div className="valuation-content-grid">
          <form className="valuation-form-card" onSubmit={handleSubmit}>
            <div className="valuation-card-heading">
              <span className="valuation-step">01</span>
              <div>
                <h3>Property details</h3>
                <p>All fields are used to calculate your estimate.</p>
              </div>
            </div>

            <div className="valuation-fields">
              <label className="valuation-field">
                <span>City</span>
                <select name="city" value={form.city} onChange={updateField}>
                  {Object.keys(SAMPLE_RATES).map((city) => (
                    <option key={city} value={city}>{city}</option>
                  ))}
                </select>
              </label>

              <label className="valuation-field">
                <span>Property type</span>
                <select name="propertyType" value={form.propertyType} onChange={updateField}>
                  {PROPERTY_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>{type.value}</option>
                  ))}
                </select>
              </label>

              <label className="valuation-field">
                <span>Built-up area (sq.ft)</span>
                <input
                  name="area"
                  type="number"
                  min="100"
                  max="100000"
                  step="1"
                  required
                  value={form.area}
                  onChange={updateField}
                  placeholder="e.g. 1200"
                  aria-invalid={!areaIsValid}
                />
                {!areaIsValid && <small className="valuation-field-error">Enter an area between 100 and 100,000 sq.ft.</small>}
              </label>

              <label className="valuation-field">
                <span>Bedrooms</span>
                <select name="bedrooms" value={form.bedrooms} onChange={updateField} disabled={form.propertyType === "Commercial Property"}>
                  {["0", "1", "2", "3", "4", "5"].map((value) => (
                    <option key={value} value={value}>{value === "5" ? "5+" : value}</option>
                  ))}
                </select>
              </label>

              <label className="valuation-field">
                <span>Property age</span>
                <select name="age" value={form.age} onChange={updateField}>
                  <option value="0-5">0–5 years</option>
                  <option value="6-10">6–10 years</option>
                  <option value="11-20">11–20 years</option>
                  <option value="20+">Over 20 years</option>
                </select>
              </label>

              <label className="valuation-field">
                <span>Property condition</span>
                <select name="condition" value={form.condition} onChange={updateField}>
                  <option value="Excellent">Excellent</option>
                  <option value="Good">Good</option>
                  <option value="Average">Average</option>
                  <option value="Needs renovation">Needs renovation</option>
                </select>
              </label>
            </div>

            <div className="valuation-form-actions">
              <button className="valuation-submit" type="submit" disabled={!areaIsValid}>
                Calculate estimate <span aria-hidden="true">→</span>
              </button>
              <button className="valuation-reset" type="button" onClick={resetForm}>Reset</button>
            </div>
            <p className="valuation-form-note">This calculator uses demonstration rates, not live sales or transaction data.</p>
          </form>

          <aside className="valuation-side-panel">
            <div className="valuation-tip-card">
              <div className="valuation-tip-icon" aria-hidden="true">⌂</div>
              <h3>What affects property value?</h3>
              <p>A property's price depends on more than just its square footage.</p>
              <ul>
                <li><span>📍</span> Neighborhood and connectivity</li>
                <li><span>▦</span> Size and property type</li>
                <li><span>✦</span> Condition and building age</li>
                <li><span>↗</span> Local demand and recent sales</li>
              </ul>
            </div>
            <div className="valuation-support-card">
              <h3>Looking for a property?</h3>
              <p>Browse listings across HomeSpace and compare available homes.</p>
              <Link to="/property-search">Explore properties →</Link>
            </div>
          </aside>
        </div>

        {showResult && estimate && (
          <section className="valuation-result" id="valuation-result" aria-live="polite">
            <div className="valuation-result-heading">
              <div>
                <span className="valuation-eyebrow">YOUR SAMPLE ESTIMATE</span>
                <h2>Estimated property value</h2>
                <p>{submittedForm.propertyType} in {submittedForm.city} • {Number(submittedForm.area).toLocaleString("en-IN")} sq.ft</p>
              </div>
              <span className="valuation-demo-tag">Illustrative only</span>
            </div>
            <div className="valuation-estimate-value">{formatCurrency(estimate.midpoint)}</div>
            <p className="valuation-range-label">Example estimated range</p>
            <div className="valuation-range-values">
              <strong>{formatCurrency(estimate.low)}</strong>
              <strong>{formatCurrency(estimate.high)}</strong>
            </div>
            <div className="valuation-range-bar"><span /></div>
            <p className="valuation-disclaimer">
              This result is generated from sample city rates and simple adjustments.
              It is not a professional appraisal, offer, or prediction of sale price.
              Actual market value may differ significantly.
            </p>
            <Link className="valuation-result-link" to="/contact">Contact HomeSpace →</Link>
          </section>
        )}

        <section className="valuation-how-it-works">
          <div className="valuation-section-heading">
            <span className="valuation-eyebrow">HOW IT WORKS</span>
            <h2>Three simple steps</h2>
          </div>
          <div className="valuation-steps">
            <article><span>01</span><h3>Enter details</h3><p>Choose the city, property type, area and condition.</p></article>
            <article><span>02</span><h3>Get a range</h3><p>See a quick demonstration estimate calculated instantly.</p></article>
            <article><span>03</span><h3>Explore options</h3><p>Browse listings or speak with the HomeSpace team.</p></article>
          </div>
        </section>
      </main>
    </div>
  );
}
