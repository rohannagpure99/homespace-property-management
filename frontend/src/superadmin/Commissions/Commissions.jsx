import { useEffect, useState } from "react";
import "./Commissions.css";

// 1. Backend endpoints: real data is read only on this page.
const API = "http://localhost:8080/api";
const COMMISSIONS_API = `${API}/commissions`;
const TRANSACTIONS_API = `${API}/transactions`;

function authHeaders() {
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function readResponse(response) {
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${await response.text()}`);
  return response.json();
}

// 2. Display helpers.
function formatMoney(value) {
  if (value == null || value === "" || !Number.isFinite(Number(value))) return "—";
  return `₹${Number(value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-IN");
}

function roundAmount(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

// 3. One calculator for both types, with separate commission rules.
function calculateCommission(amountInput, dealType, transactionType) {
  const amount = Number(amountInput);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (!["RENT", "SALE"].includes(transactionType)) return null;
  if (!["DIRECT", "MANAGER", "AGENT"].includes(dealType)) return null;

  const isSale = transactionType === "SALE";
  const rate = isSale ? 0.5 : 5;
  const totalCommission = roundAmount(amount * rate / 100);

  // RENT: staff 1/3, HomeSpace 2/3.
  // SALE: staff 2/3, HomeSpace 1/3.
  const homeSpaceShare = isSale
    ? roundAmount(totalCommission / 3)
    : roundAmount(totalCommission * 2 / 3);
  const staffPool = roundAmount(totalCommission - homeSpaceShare);

  let adminShare = 0;
  let managerShare = 0;
  let agentShare = 0;

  if (dealType === "DIRECT") {
    adminShare = staffPool;
  } else if (dealType === "MANAGER") {
    adminShare = roundAmount(staffPool * 0.2);
    managerShare = roundAmount(staffPool - adminShare);
  } else {
    adminShare = roundAmount(staffPool * 0.2);
    managerShare = roundAmount(staffPool * 0.2);
    agentShare = roundAmount(staffPool - adminShare - managerShare);
  }

  return {
    transactionType, amount, rate, totalCommission,
    ownerPayable: isSale ? null : roundAmount(amount - totalCommission),
    homeSpaceShare, staffPool, adminShare, managerShare, agentShare,
  };
}

// 4. Main Super Admin Commission Management page.
export default function Commissions() {
  // Real data from Spring Boot.
  const [commissions, setCommissions] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Search, filters and popups.
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [selectedCommission, setSelectedCommission] = useState(null);
  const [showCalculator, setShowCalculator] = useState(false);

  // Calculator values.
  const [calculatorType, setCalculatorType] = useState("RENT");
  const [calculatorAmount, setCalculatorAmount] = useState("30000");
  const [calculatorDeal, setCalculatorDeal] = useState("DIRECT");

  // Sandbox controls: these records never reach the backend.
  const [testMode, setTestMode] = useState(false);
  const [demoRecords, setDemoRecords] = useState([]);
  const [demoSource, setDemoSource] = useState("EXISTING");
  const [demoTransactionId, setDemoTransactionId] = useState("");
  const [demoType, setDemoType] = useState("RENT");
  const [demoAmount, setDemoAmount] = useState("");
  const [demoDeal, setDemoDeal] = useState("DIRECT");
  const [payoutReference, setPayoutReference] = useState("");
  const [confirmPayout, setConfirmPayout] = useState(false);

  // 5. Load live records. This function only performs GET requests.
  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [commissionResponse, transactionResponse] = await Promise.all([
        fetch(COMMISSIONS_API, { headers: authHeaders() }),
        fetch(TRANSACTIONS_API, { headers: authHeaders() }),
      ]);
      const [commissionData, transactionData] = await Promise.all([
        readResponse(commissionResponse), readResponse(transactionResponse),
      ]);
      if (!Array.isArray(commissionData) || !Array.isArray(transactionData)) {
        throw new Error("Unexpected response from Spring Boot.");
      }
      setCommissions(commissionData);
      setTransactions(transactionData);
    } catch (err) {
      setError(err.message || "Unable to load commissions.");
    } finally {
      setLoading(false);
    }
  }

  // Initial load; the Refresh button also calls loadData.
  useEffect(() => {
    // Initial loading uses the same read-only backend endpoints.
    async function initialLoad() {
      try {
        const [a, b] = await Promise.all([
          fetch(COMMISSIONS_API, { headers: authHeaders() }),
          fetch(TRANSACTIONS_API, { headers: authHeaders() }),
        ]);
        const [commissionsData, transactionsData] = await Promise.all([
          readResponse(a), readResponse(b),
        ]);
        if (!Array.isArray(commissionsData) || !Array.isArray(transactionsData)) {
          throw new Error("Unexpected response from Spring Boot.");
        }
        setCommissions(commissionsData);
        setTransactions(transactionsData);
      } catch (err) {
        setError(err.message || "Unable to load commissions.");
      } finally {
        setLoading(false);
      }
    }
    initialLoad();
  }, []);

  // 6. Dashboard statistics and search filters.
  const displayedRecords = testMode ? demoRecords : commissions;
  const filteredRecords = displayedRecords.filter((item) => {
    const text = [item.id, item.transactionId, item.recipientUserId,
      item.agentId, item.recipientRole, item.transactionType, item.status]
      .join(" ").toLowerCase();
    return text.includes(search.trim().toLowerCase()) &&
      (statusFilter === "ALL" || item.status === statusFilter) &&
      (roleFilter === "ALL" || (item.recipientRole || "UNKNOWN") === roleFilter);
  });
  const total = displayedRecords.length;
  const pending = displayedRecords.filter((x) => x.status === "PENDING").length;
  const approved = displayedRecords.filter((x) => x.status === "APPROVED").length;
  const paid = displayedRecords.filter((x) => x.status === "PAID").length;
  const totalAllocated = displayedRecords.reduce((sum, x) => sum + Number(x.commissionAmount || 0), 0);
  const calculation = calculateCommission(calculatorAmount, calculatorDeal, calculatorType);

  // 7. Generate demo records for a real transaction OR an arbitrary amount.
  function generateDemo() {
    setMessage("");
    let transactionId;
    let transactionType;
    let amount;

    if (demoSource === "EXISTING") {
      const transaction = transactions.find((x) => String(x.id) === String(demoTransactionId));
      if (!transaction) return setMessage("Please select a transaction.");
      transactionId = transaction.id;
      transactionType = String(transaction.transactionType || "").toUpperCase();
      amount = Number(transaction.amount);
    } else {
      // Manual values never create a property or transaction in Supabase.
      transactionId = `MANUAL-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      transactionType = demoType;
      amount = Number(demoAmount);
    }

    const result = calculateCommission(amount, demoDeal, transactionType);
    if (!result) return setMessage("Enter a valid amount and transaction type.");
    if (demoRecords.some((x) => String(x.transactionId) === String(transactionId))) {
      return setMessage("A demo already exists for this transaction. Reset Demo to test it again.");
    }

    // Each row is a staff recipient, not the entire platform brokerage.
    const recipients = [{ role: "SUPER_ADMIN", share: demoDeal === "DIRECT" ? 100 : 20, amount: result.adminShare }];
    if (demoDeal !== "DIRECT") {
      recipients.push({ role: "MANAGER", share: demoDeal === "MANAGER" ? 80 : 20, amount: result.managerShare });
    }
    if (demoDeal === "AGENT") {
      recipients.push({ role: "AGENT", share: 60, amount: result.agentShare });
    }

    const createdAt = new Date().toISOString();
    const records = recipients.map((recipient) => ({
      id: `TEST-${transactionId}-${recipient.role}`,
      transactionId, transactionType, transactionAmount: amount,
      recipientUserId: null, recipientRole: recipient.role,
      // Here commissionRate means percentage of STAFF POOL, not brokerage rate.
      commissionRate: recipient.share,
      brokerageRate: result.rate,
      commissionAmount: recipient.amount,
      status: "PENDING", createdAt, approvedAt: null, paidAt: null,
      payoutReference: null, isDemo: true,
    }));
    setDemoRecords((current) => [...current, ...records]);
    setMessage(`${transactionType} demo created for ${formatMoney(amount)}. No database changes made.`);
  }

  // 8. Simulated approval and payout. No payment APIs are called.
  function approveDemo(id) {
    const record = demoRecords.find((x) => x.id === id);
    if (!record || record.status !== "PENDING") return;
    const changes = { status: "APPROVED", approvedAt: new Date().toISOString() };
    setDemoRecords((current) => current.map((x) => x.id === id ? { ...x, ...changes } : x));
    setSelectedCommission((current) => current?.id === id ? { ...current, ...changes } : current);
    setMessage("Demo commission approved.");
  }

  function markDemoPaid(id) {
    const record = demoRecords.find((x) => x.id === id);
    if (!record || record.status !== "APPROVED") return setMessage("Approve the demo commission first.");
    if (!payoutReference.trim() || !confirmPayout) {
      return setMessage("Enter a test payout reference and confirm the simulated payout.");
    }
    const changes = { status: "PAID", paidAt: new Date().toISOString(), payoutReference: payoutReference.trim() };
    setDemoRecords((current) => current.map((x) => x.id === id ? { ...x, ...changes } : x));
    setSelectedCommission((current) => current?.id === id ? { ...current, ...changes } : current);
    setPayoutReference("");
    setConfirmPayout(false);
    setMessage("Demo marked paid. No money was transferred.");
  }

  function openDetails(item) {
    setSelectedCommission(item);
    setPayoutReference("");
    setConfirmPayout(false);
    setMessage("");
  }

  // 9. Page layout: reuse your existing Commissions.css classes.
  return (
    <section className="home-commissions">
      <div className="home-commissions-header">
        <div>
          <h2>Commission Management</h2>
          <p>Manage rental and sales commissions and payout records.</p>
        </div>
        <div className="home-commissions-actions">
          <button className="home-commissions-outline" onClick={() => setShowCalculator(true)}>Commission Calculator</button>
          <button className="home-commissions-primary" onClick={loadData} disabled={loading}>{loading ? "Loading..." : "Refresh"}</button>
        </div>
      </div>

      {/* Testing sandbox: all changes stay in browser memory. */}
      <div className="home-commissions-testbar">
        <label>
          <input type="checkbox" checked={testMode} onChange={(e) => {
            setTestMode(e.target.checked); setSelectedCommission(null); setMessage("");
          }} />
          Enable Testing Sandbox
        </label>
        <span>{testMode ? "TEST MODE — no database writes or real payouts" : "Live records — read only"}</span>
      </div>

      {testMode && (
        <div className="home-commissions-testpanel">
          <h3>Generate Demo Commission</h3>
          <p>Select a saved transaction or enter any rent / sale price to test commission generation, approval and payout.</p>
          <div className="home-commissions-testcontrols">
            <select aria-label="Demo source" value={demoSource} onChange={(e) => setDemoSource(e.target.value)}>
              <option value="EXISTING">Existing Transaction</option>
              <option value="MANUAL">Enter Amount Manually</option>
            </select>

            {demoSource === "EXISTING" ? (
              <select aria-label="Select transaction" value={demoTransactionId} onChange={(e) => setDemoTransactionId(e.target.value)}>
                <option value="">Select Transaction</option>
                {transactions.filter((x) => ["RENT", "SALE"].includes(String(x.transactionType).toUpperCase())).map((x) => (
                  <option key={x.id} value={x.id}>#{x.id} — {x.transactionType} — {formatMoney(x.amount)}</option>
                ))}
              </select>
            ) : (
              <>
                <select aria-label="Manual transaction type" value={demoType} onChange={(e) => setDemoType(e.target.value)}>
                  <option value="RENT">Property Rent (5%)</option>
                  <option value="SALE">Property Sale (0.5%)</option>
                </select>
                <input aria-label="Manual transaction amount" type="number" min="0.01" step="0.01"
                  placeholder={demoType === "RENT" ? "Enter monthly rent" : "Enter sale price"}
                  value={demoAmount} onChange={(e) => setDemoAmount(e.target.value)} />
              </>
            )}

            <select aria-label="Deal handler" value={demoDeal} onChange={(e) => setDemoDeal(e.target.value)}>
              <option value="DIRECT">Direct Super Admin</option>
              <option value="MANAGER">Manager Deal</option>
              <option value="AGENT">Agent + Manager Deal</option>
            </select>
            <button className="home-commissions-primary" onClick={generateDemo}>Generate Demo</button>
            <button className="home-commissions-outline" onClick={() => {
              setDemoRecords([]); setSelectedCommission(null); setMessage("Demo records cleared.");
            }}>Reset Demo</button>
          </div>
        </div>
      )}

      {/* Summary cards */}
      <div className="home-commissions-stats">
        {[["Total Records", total], ["Pending", pending], ["Approved", approved], ["Paid", paid]].map(([label, value]) => (
          <div className="home-commissions-stat" key={label}><span>{label}</span><strong>{value}</strong></div>
        ))}
      </div>
      <div className="home-commissions-info">
        <strong>Allocated Staff Commissions: {formatMoney(totalAllocated)}</strong>
        <p>{testMode ? "Simulated staff payouts only." : "Sum of commission records, not total brokerage or rental revenue."}</p>
      </div>
      {error && <div className="home-commissions-error">{error}</div>}
      {message && <div className="home-commissions-message">{message}</div>}

      {/* Searchable records table */}
      <div className="home-commissions-panel">
        <div className="home-commissions-toolbar">
          <div><h3>Commission Records</h3><p>{testMode ? "Simulated commission records" : "Commission records from Spring Boot"}</p></div>
          <div className="home-commissions-filters">
            <input type="search" placeholder="Search commissions..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <select aria-label="Filter by role" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="ALL">All Roles</option><option value="SUPER_ADMIN">Super Admin</option>
              <option value="MANAGER">Manager</option><option value="AGENT">Agent</option>
              <option value="UNKNOWN">Legacy / Unknown</option>
            </select>
            <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">All Statuses</option><option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option><option value="PAID">Paid</option>
            </select>
          </div>
        </div>
        {loading && !testMode ? (
          <div className="home-commissions-empty">Loading commissions...</div>
        ) : filteredRecords.length === 0 ? (
          <div className="home-commissions-empty"><h3>No commission records found</h3>
            <p>{testMode ? "Generate a demo commission to start testing." : "Records appear after the backend creates eligible commissions."}</p>
          </div>
        ) : (
          <div className="home-commissions-table-wrap">
            <table className="home-commissions-table">
              <thead><tr><th>ID</th><th>Transaction</th><th>Recipient</th><th>Role</th><th>Pool Share</th><th>Commission</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>{filteredRecords.map((item) => (
                <tr key={item.id}>
                  <td>#{item.id}</td><td>#{item.transactionId}</td>
                  <td>{item.recipientUserId != null ? `User #${item.recipientUserId}` : item.agentId != null ? `Legacy Agent #${item.agentId}` : "Demo / —"}</td>
                  <td>{(item.recipientRole || "UNKNOWN").replaceAll("_", " ")}</td>
                  <td>{item.commissionRate ?? "—"}%</td><td>{formatMoney(item.commissionAmount)}</td>
                  <td><span className={`home-commissions-status status-${String(item.status).toLowerCase()}`}>{item.status}</span></td>
                  <td><button className="home-commissions-outline" onClick={() => openDetails(item)}>View Details</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>

      {/* Commission details and simulated payout actions */}
      {selectedCommission && (
        <div className="home-commissions-backdrop">
          <div className="home-commissions-modal" role="dialog" aria-modal="true" aria-label="Commission details">
            <div className="home-commissions-modal-header">
              <h3>Commission Details</h3><button className="home-commissions-close" onClick={() => setSelectedCommission(null)}>×</button>
            </div>
            <div className="home-commissions-details">
              <p>Transaction: #{selectedCommission.transactionId}</p>
              <p>Type: {selectedCommission.transactionType || "—"}</p>
              <p>Transaction Amount: {formatMoney(selectedCommission.transactionAmount)}</p>
              <p>Recipient: {selectedCommission.recipientUserId != null ? `User #${selectedCommission.recipientUserId}` : "Demo / Legacy"}</p>
              <p>Role: {selectedCommission.recipientRole || "—"}</p>
              <p>Staff Pool Share: {selectedCommission.commissionRate ?? "—"}%</p>
              <p>Brokerage Rate: {selectedCommission.brokerageRate != null ? `${selectedCommission.brokerageRate}%` : "—"}</p>
              <p>Commission: {formatMoney(selectedCommission.commissionAmount)}</p>
              <p>Status: {selectedCommission.status}</p>
              <p>Created: {formatDate(selectedCommission.createdAt)}</p>
              <p>Approved: {formatDate(selectedCommission.approvedAt)}</p>
              <p>Paid: {formatDate(selectedCommission.paidAt)}</p>
              <p>Payout Reference: {selectedCommission.payoutReference || "—"}</p>
            </div>
            {testMode && selectedCommission.isDemo && (
              <div className="home-commissions-testactions">
                <h4>Testing Actions</h4>
                {selectedCommission.status === "PENDING" && (
                  <button className="home-commissions-primary" onClick={() => approveDemo(selectedCommission.id)}>Approve (Demo)</button>
                )}
                {selectedCommission.status === "APPROVED" && (
                  <>
                    <input type="text" placeholder="Enter test payout reference" value={payoutReference} onChange={(e) => setPayoutReference(e.target.value)} />
                    <label><input type="checkbox" checked={confirmPayout} onChange={(e) => setConfirmPayout(e.target.checked)} /> Confirm simulated payout</label>
                    <button className="home-commissions-primary" onClick={() => markDemoPaid(selectedCommission.id)}>Mark Paid (Demo)</button>
                  </>
                )}
                {selectedCommission.status === "PAID" && <p>Demo payout completed. No actual money was transferred.</p>}
              </div>
            )}
            <div className="home-commissions-modal-actions">
              <button className="home-commissions-outline" onClick={() => setSelectedCommission(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Separate calculator for any rental or sale amount */}
      {showCalculator && (
        <div className="home-commissions-backdrop">
          <div className="home-commissions-modal" role="dialog" aria-modal="true" aria-label="Commission calculator">
            <div className="home-commissions-modal-header">
              <h3>Commission Calculator</h3><button className="home-commissions-close" onClick={() => setShowCalculator(false)}>×</button>
            </div>
            <div className="home-commissions-calculator-form">
              <label>Transaction Type
                <select value={calculatorType} onChange={(e) => setCalculatorType(e.target.value)}>
                  <option value="RENT">Property Rent (5%)</option><option value="SALE">Property Sale (0.5%)</option>
                </select>
              </label>
              <label>{calculatorType === "SALE" ? "Property Sale Price (₹)" : "Monthly Rent (₹)"}
                <input type="number" min="0.01" step="0.01" value={calculatorAmount} onChange={(e) => setCalculatorAmount(e.target.value)} />
              </label>
              <label>Deal Handled By
                <select value={calculatorDeal} onChange={(e) => setCalculatorDeal(e.target.value)}>
                  <option value="DIRECT">Super Admin (Direct)</option><option value="MANAGER">Manager</option><option value="AGENT">Agent + Manager</option>
                </select>
              </label>
            </div>
            {calculation ? (
              <div className="home-commissions-calculation">
                <p>{calculatorType === "SALE" ? "Sale Price:" : "Monthly Rent:"}<strong>{formatMoney(calculation.amount)}</strong></p>
                <p>Total Brokerage ({calculation.rate}%):<strong>{formatMoney(calculation.totalCommission)}</strong></p>
                {calculatorType === "RENT" && <p>Owner Payable:<strong>{formatMoney(calculation.ownerPayable)}</strong></p>}
                <hr />
                <p>Staff Commission Pool:<strong>{formatMoney(calculation.staffPool)}</strong></p>
                <p>Super Admin:<strong>{formatMoney(calculation.adminShare)}</strong></p>
                <p>Manager:<strong>{formatMoney(calculation.managerShare)}</strong></p>
                <p>Agent:<strong>{formatMoney(calculation.agentShare)}</strong></p>
                <p>HomeSpace Retained:<strong>{formatMoney(calculation.homeSpaceShare)}</strong></p>
              </div>
            ) : <p className="home-commissions-error">Enter a valid amount.</p>}
            <p className="home-commissions-help">Preview only. Production rates, payment verification and payouts must be enforced by Spring Boot.</p>
            <div className="home-commissions-modal-actions">
              <button className="home-commissions-primary" onClick={() => setShowCalculator(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
