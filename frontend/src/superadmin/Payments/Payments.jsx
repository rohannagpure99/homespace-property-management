import { useEffect, useMemo, useState } from "react";
import "./Payments.css";

// HomeSpace Super Admin - Payment Management
// Read-only API records and isolated frontend demo data.
const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dateText = (value) => value ? new Date(value).toLocaleString("en-IN") : "—";
const round = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

// Convert legacy and new payment fields into one display format.
function normalizePayment(payment) {
  const purpose = String(payment.paymentPurpose || (payment.subscriptionId ? "SUBSCRIPTION" : payment.transactionId ? "RENTAL" : "UNCLASSIFIED")).toUpperCase();
  return {
    ...payment,
    paymentPurpose: purpose,
    status: String(payment.status || "PENDING").toUpperCase(),
    paymentReference: payment.paymentReference || "—",
  };
}

// Sample records are never submitted to the backend.
const SAMPLE_PAYMENTS = [
  { id: "DEMO-101", userId: null, subscriptionId: 12, transactionId: null, paymentPurpose: "SUBSCRIPTION", amount: 499, paymentMethod: "UPI", paymentReference: "DEMO-SUB-101", status: "SUCCESS", createdAt: "2026-11-10T11:00:00", isDemo: true },
  { id: "DEMO-102", userId: null, subscriptionId: null, transactionId: 2, paymentPurpose: "RENTAL", amount: 30000, paymentMethod: "UPI", paymentReference: "DEMO-RENT-102", status: "PENDING", createdAt: "2026-11-11T10:00:00", isDemo: true },
  { id: "DEMO-103", userId: null, subscriptionId: null, transactionId: 1, paymentPurpose: "SALE_BROKERAGE", amount: 22500, paymentMethod: "NET_BANKING", paymentReference: "DEMO-SALE-103", status: "SUCCESS", createdAt: "2026-11-09T16:00:00", isDemo: true },
  { id: "DEMO-104", userId: null, subscriptionId: null, transactionId: null, paymentPurpose: "SUBSCRIPTION", amount: 1499, paymentMethod: "CARD", paymentReference: "DEMO-SUB-104", status: "FAILED", createdAt: "2026-11-08T14:00:00", isDemo: true },
];

export default function Payments() {
  // 1. API records, UI state, and testing mode.
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [testMode, setTestMode] = useState(false);
  const [search, setSearch] = useState("");
  const [purposeFilter, setPurposeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selected, setSelected] = useState(null);
  const [showCalculator, setShowCalculator] = useState(false);
  const [calculationType, setCalculationType] = useState("RENTAL");
  const [calculationAmount, setCalculationAmount] = useState("30000");

  // 2. Fetch payments. Endpoint should return a JSON array.
  async function loadPayments() {
    setLoading(true);
    setError("");
    try {
      // Fetch payment records from Spring Boot.
      const response = await fetch(`${API_BASE}/api/payments`);
      if (!response.ok) throw new Error(`Payments API returned HTTP ${response.status}`);
      const result = await response.json();
      if (!Array.isArray(result)) throw new Error("Expected a payment list from the API.");
      setPayments(result.map(normalizePayment));
    } catch (err) {
      setError(`${err.message}. Check the backend endpoint and authentication.`);
      setPayments([]);
    } finally {
      setLoading(false);
    }
  }

  // 3. Initial read-only load; no payment changes are made.
  useEffect(() => {
    let active = true;
    async function initialLoad() {
      try {
        // Load payment records when the page opens.
        const response = await fetch(`${API_BASE}/api/payments`);
        if (!response.ok) throw new Error(`Payments API returned HTTP ${response.status}`);
        const result = await response.json();
        if (!Array.isArray(result)) throw new Error("Expected a payment list from the API.");
        if (active) setPayments(result.map(normalizePayment));
      } catch (err) {
        if (active) setError(`${err.message}. Check the backend endpoint and authentication.`);
      } finally {
        if (active) setLoading(false);
      }
    }
    initialLoad();
    return () => { active = false; };
  }, []);

  // 4. Keep demo and database records strictly separate.
  const records = testMode ? SAMPLE_PAYMENTS : payments;
  const filtered = useMemo(() => records.filter((item) => {
    const query = search.trim().toLowerCase();
    const matchesText = !query || [item.id, item.userId, item.transactionId, item.subscriptionId, item.paymentReference, item.paymentMethod]
      .some((value) => String(value ?? "").toLowerCase().includes(query));
    return matchesText && (purposeFilter === "ALL" || item.paymentPurpose === purposeFilter)
      && (statusFilter === "ALL" || item.status === statusFilter);
  }), [records, search, purposeFilter, statusFilter]);

  // 5. Counts are for all records in the selected mode, before filtering.
  const stats = {
    total: records.length,
    success: records.filter((item) => item.status === "SUCCESS").length,
    pending: records.filter((item) => item.status === "PENDING").length,
    failed: records.filter((item) => item.status === "FAILED").length,
  };

  // 6. Calculation preview only; never used to settle actual money.
  const enteredAmount = Math.max(0, Number(calculationAmount) || 0);
  const brokerage = round(enteredAmount * (calculationType === "RENTAL" ? 0.05 : 0.005));
  const platformRetained = round(brokerage * (calculationType === "RENTAL" ? 2 / 3 : 1 / 3));
  const staffPool = round(brokerage - platformRetained);
  const ownerPayable = round(enteredAmount - brokerage);

  return (
    <div className="home-payments">
      {/* 7. Header and refresh */}
      <div className="home-payments-header">
        <div>
          <h2>Payment Management</h2>
          <p>Monitor listing subscriptions, rental collections and sales brokerage payments.</p>
        </div>
        <div className="home-payments-header-actions">
          <button className="home-payments-outline" onClick={() => setShowCalculator(true)}>Payment Calculator</button>
          <button className="home-payments-primary" onClick={loadPayments} disabled={loading}>{loading ? "Loading..." : "Refresh"}</button>
        </div>
      </div>

      {/* 8. Testing mode does not write to Supabase. */}
      <div className="home-payments-testbar">
        <label><input type="checkbox" checked={testMode} onChange={(event) => { setTestMode(event.target.checked); setSelected(null); }} /> Enable Testing Sandbox</label>
        <span>{testMode ? "TEST MODE — fictional records, no database writes" : "Live payment records — read only"}</span>
      </div>

      {/* 9. Payment summary cards */}
      <div className="home-payments-stats">
        {[{ label: "Total Payments", value: stats.total }, { label: "Successful", value: stats.success }, { label: "Pending", value: stats.pending }, { label: "Failed", value: stats.failed }].map((item) => (
          <div className="home-payments-stat" key={item.label}><span>{item.label}</span><strong>{item.value}</strong></div>
        ))}
      </div>

      <div className="home-payments-info">
        <strong>Successful payment amounts: {money(records.filter((item) => item.status === "SUCCESS").reduce((sum, item) => sum + Number(item.amount || 0), 0))}</strong>
        <p>This is gross payment volume across payment types, not HomeSpace profit or recognized revenue. Rental funds may belong partly to owners.</p>
      </div>

      {!testMode && error && <div className="home-payments-error" role="alert">{error}</div>}

      {/* 10. Searchable payment records */}
      <section className="home-payments-panel">
        <div className="home-payments-toolbar">
          <div><h3>Payment Records</h3><p>{testMode ? "Sample records for frontend testing" : "Payment records from Spring Boot"}</p></div>
          <div className="home-payments-filters">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search payments..." aria-label="Search payments" />
            <select value={purposeFilter} onChange={(event) => setPurposeFilter(event.target.value)} aria-label="Filter payment purpose">
              <option value="ALL">All Purposes</option><option value="SUBSCRIPTION">Listing Plans</option><option value="RENTAL">Rental</option><option value="SALE_BROKERAGE">Sales Brokerage</option><option value="UNCLASSIFIED">Unclassified</option>
            </select>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter payment status">
              <option value="ALL">All Statuses</option><option value="SUCCESS">Successful</option><option value="PENDING">Pending</option><option value="FAILED">Failed</option>
            </select>
          </div>
        </div>
        <div className="home-payments-table-wrap">
          <table className="home-payments-table">
            <thead><tr><th>ID</th><th>Purpose</th><th>Reference</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th><th>Action</th></tr></thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td>#{item.id}</td><td>{item.paymentPurpose.replaceAll("_", " ")}{item.isDemo ? " (TEST)" : ""}</td>
                  <td>{item.paymentReference}</td><td>{money(item.amount)}</td><td>{item.paymentMethod || "—"}</td>
                  <td><span className={`home-payments-status status-${item.status.toLowerCase()}`}>{item.status}</span></td>
                  <td>{dateText(item.createdAt)}</td>
                  <td><button className="home-payments-outline" onClick={() => setSelected(item)}>View Details</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && <div className="home-payments-empty"><h3>No payment records found</h3><p>{loading && !testMode ? "Loading payments..." : "Try another filter, or check whether the backend has payment records."}</p></div>}
        </div>
      </section>

      {/* 11. Read-only payment detail modal */}
      {selected && <div className="home-payments-backdrop" onClick={() => setSelected(null)}>
        <div className="home-payments-modal" role="dialog" aria-modal="true" aria-label="Payment Details" onClick={(event) => event.stopPropagation()}>
          <div className="home-payments-modal-header"><h3>Payment Details</h3><button className="home-payments-close" onClick={() => setSelected(null)} aria-label="Close">×</button></div>
          <div className="home-payments-details">
            {[["Payment ID", selected.id], ["Purpose", selected.paymentPurpose], ["Amount", money(selected.amount)], ["Status", selected.status], ["Payment Method", selected.paymentMethod || "—"], ["Payment Reference", selected.paymentReference], ["User ID", selected.userId ?? "—"], ["Subscription ID", selected.subscriptionId ?? "—"], ["Transaction ID", selected.transactionId ?? "—"], ["Collected By User ID", selected.collectedByUserId ?? "—"], ["Created", dateText(selected.createdAt)], ["Record Type", selected.isDemo ? "TEST / SIMULATED" : "DATABASE RECORD"]].map(([label, value]) => <p key={label}><span>{label}</span><strong>{value}</strong></p>)}
          </div>
          <p className="home-payments-help">This page cannot verify, refund, settle, approve or change a payment.</p>
          <div className="home-payments-modal-actions"><button className="home-payments-outline" onClick={() => setSelected(null)}>Close</button></div>
        </div>
      </div>}

      {/* 12. Preview calculator: rental rent or sales brokerage */}
      {showCalculator && <div className="home-payments-backdrop" onClick={() => setShowCalculator(false)}>
        <div className="home-payments-modal" role="dialog" aria-modal="true" aria-label="Payment Calculator" onClick={(event) => event.stopPropagation()}>
          <div className="home-payments-modal-header"><h3>Payment Calculator</h3><button className="home-payments-close" onClick={() => setShowCalculator(false)} aria-label="Close">×</button></div>
          <div className="home-payments-calculator-form">
            <label>Transaction Type<select value={calculationType} onChange={(event) => setCalculationType(event.target.value)}><option value="RENTAL">Rental (5%)</option><option value="SALE_BROKERAGE">Sale Brokerage (0.5%)</option></select></label>
            <label>{calculationType === "RENTAL" ? "Monthly Rent (₹)" : "Property Sale Price (₹)"}<input type="number" min="0" step="0.01" value={calculationAmount} onChange={(event) => setCalculationAmount(event.target.value)} /></label>
          </div>
          <div className="home-payments-calculation">
            <p><span>{calculationType === "RENTAL" ? "Monthly rent" : "Sale price"}</span><strong>{money(enteredAmount)}</strong></p>
            <p><span>{calculationType === "RENTAL" ? "Rental commission (5%)" : "Sale brokerage (0.5%)"}</span><strong>{money(brokerage)}</strong></p>
            {calculationType === "RENTAL" && <p><span>Owner payable (illustrative)</span><strong>{money(ownerPayable)}</strong></p>}
            <hr />
            <p><span>HomeSpace retained</span><strong>{money(platformRetained)}</strong></p>
            <p><span>Staff commission pool</span><strong>{money(staffPool)}</strong></p>
          </div>
          <p className="home-payments-help">Estimate only. The actual rates, tax treatment, provider fees and verified settlements must come from the backend. For sales, HomeSpace collects the agreed brokerage, not the property purchase price.</p>
          <div className="home-payments-modal-actions"><button className="home-payments-primary" onClick={() => setShowCalculator(false)}>Close</button></div>
        </div>
      </div>}
    </div>
  );
}
