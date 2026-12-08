import { useEffect, useState } from "react";
import {
  Users, Building2, ArrowLeftRight, BadgeIndianRupee,
  Home, CheckCircle2, Clock3, XCircle, RefreshCw,
  AlertCircle, TrendingUp,
} from "lucide-react";
import "./Overview.css";

// 1. Existing Spring Boot endpoints; no additional Java service is needed.
const API_BASE = "http://localhost:8080";

// 2. Format valid rupee values without inventing missing amounts.
function formatCurrency(value) {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 0,
  }).format(number);
}

function transactionStatus(item) {
  return String(item?.status || "UNKNOWN").trim().toUpperCase();
}

// 3. Dashboard receives users from the existing User Management fetch.
export default function Overview({ users, usersLoading, usersError, onRefreshUsers }) {
  const [propertyStats, setPropertyStats] = useState(null);
  const [transactions, setTransactions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  // 4. Fetch property statistics and transactions, preserving partial results.
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const token = localStorage.getItem("token");
      if (!token) {
        setError("Please log in again.");
        setLoading(false);
        return;
      }
      const headers = { Authorization: `Bearer ${token}` };
      const endpoints = [
        ["property statistics", `${API_BASE}/api/dashboard/statistics`],
        ["transactions", `${API_BASE}/api/transactions`],
      ];
      try {
        const results = await Promise.allSettled(endpoints.map(async ([name, url]) => {
          const response = await fetch(url, { headers, signal: controller.signal });
          if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
          return response.json();
        }));
        if (controller.signal.aborted) return;
        const messages = [];
        const statsResult = results[0];
        if (statsResult.status === "fulfilled" && statsResult.value &&
            typeof statsResult.value === "object" && !Array.isArray(statsResult.value)) {
          setPropertyStats(statsResult.value);
        } else {
          setPropertyStats(null);
          messages.push("Could not load property statistics.");
        }
        const transactionsResult = results[1];
        if (transactionsResult.status === "fulfilled" && Array.isArray(transactionsResult.value)) {
          setTransactions(transactionsResult.value);
        } else {
          setTransactions(null);
          messages.push("Could not load transactions.");
        }
        setError(messages.join(" "));
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message || "Unable to load Overview.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [refreshKey]);

  // 5. Refresh both the parent user list and this Overview's data.
  function refreshDashboard() {
    setLoading(true);
    setError("");
    onRefreshUsers();
    setRefreshKey((key) => key + 1);
  }

  const countStatus = (status) => transactions === null
    ? null : transactions.filter((item) => transactionStatus(item) === status).length;
  const recentTransactions = transactions === null ? [] : [...transactions]
    .sort((a, b) => Number(b.id) - Number(a.id)).slice(0, 5);

  const cards = [
    { label: "Total Users", value: usersLoading || usersError ? null : users.length,
      description: usersError || "Registered accounts", icon: Users },
    { label: "Total Properties", value: propertyStats?.totalProperties ?? null,
      description: "Properties in database", icon: Building2 },
    { label: "Transactions", value: transactions?.length ?? null,
      description: "Recorded transactions", icon: ArrowLeftRight },
    { label: "Verified Revenue", value: null,
      description: "Awaiting verified payment integration", icon: BadgeIndianRupee },
  ];

  return (
    <div className="hs-overview">
      {/* 6. Overview heading and refresh control. */}
      <div className="hs-overview-header">
        <div>
          <span className="hs-overview-eyebrow">PLATFORM ANALYTICS</span>
          <h2>Platform Overview</h2>
          <p>Monitor HomeSpace users, properties, and transactions.</p>
        </div>
        <button type="button" className="hs-overview-refresh" onClick={refreshDashboard}
          disabled={loading || usersLoading}>
          <RefreshCw size={17} /> {loading ? "Refreshing..." : "Refresh Dashboard"}
        </button>
      </div>
      {(error || usersError) && (
        <div className="hs-overview-error" role="alert">
          <AlertCircle size={18} /> <span>{[error, usersError].filter(Boolean).join(" ")}</span>
        </div>
      )}

      {/* 7. Main summary cards. */}
      <section className="hs-overview-stats" aria-label="Platform summary">
        {cards.map(({ label, value, description, icon: Icon }) => (
          <article className="hs-overview-card" key={label}>
            <div className="hs-overview-card-heading">
              <span>{label}</span><span className="hs-overview-card-icon"><Icon size={21} /></span>
            </div>
            <h3>{value === null ? "—" : Number(value).toLocaleString("en-IN")}</h3>
            <small>{description}</small>
          </article>
        ))}
      </section>

      {/* 8. Property availability statistics from PropertyService. */}
      <section className="hs-overview-panel">
        <div className="hs-overview-panel-heading">
          <h3>Property Overview</h3><p>Current property availability</p>
        </div>
        <div className="hs-overview-metrics">
          <article className="hs-overview-metric"><Home size={24} />
            <div><span>Available Properties</span><strong>{propertyStats?.availableProperties ?? "—"}</strong></div>
          </article>
          <article className="hs-overview-metric"><CheckCircle2 size={24} />
            <div><span>Rented Properties</span><strong>{propertyStats?.rentedProperties ?? "—"}</strong></div>
          </article>
          <article className="hs-overview-metric"><TrendingUp size={24} />
            <div><span>Total Listed Value</span><strong>{formatCurrency(propertyStats?.totalListedValue)}</strong></div>
          </article>
        </div>
        <p className="hs-overview-note">Listed property value is not HomeSpace revenue.</p>
      </section>

      {/* 9. Transaction status counts from the existing Transactions API. */}
      <section className="hs-overview-panel">
        <div className="hs-overview-panel-heading">
          <h3>Transaction Overview</h3><p>Current transaction status</p>
        </div>
        <div className="hs-overview-metrics">
          <article className="hs-overview-metric"><Clock3 size={24} />
            <div><span>Pending Transactions</span><strong>{countStatus("PENDING") ?? "—"}</strong></div>
          </article>
          <article className="hs-overview-metric"><CheckCircle2 size={24} />
            <div><span>Completed Transactions</span><strong>{countStatus("COMPLETED") ?? "—"}</strong></div>
          </article>
          <article className="hs-overview-metric"><XCircle size={24} />
            <div><span>Cancelled Transactions</span><strong>{countStatus("CANCELLED") ?? "—"}</strong></div>
          </article>
        </div>
      </section>

      {/* 10. Five most recent transactions, based on descending ID. */}
      <section className="hs-overview-panel">
        <div className="hs-overview-panel-heading">
          <h3>Recent Transactions</h3><p>Latest recorded property transactions</p>
        </div>
        <div className="hs-overview-table-container">
          <table className="hs-overview-table">
            <thead><tr><th>Transaction ID</th><th>Property ID</th><th>Type</th><th>Amount</th><th>Status</th></tr></thead>
            <tbody>
              {recentTransactions.length === 0 ? (
                <tr><td colSpan={5} className="hs-overview-empty">
                  {loading ? "Loading transactions..." : transactions === null
                    ? "Transaction data unavailable." : "No transactions found."}
                </td></tr>
              ) : recentTransactions.map((item) => {
                const status = transactionStatus(item);
                return (
                  <tr key={item.id}>
                    <td>#{item.id}</td>
                    <td>{item.propertyId == null ? "—" : `#${item.propertyId}`}</td>
                    <td>{item.transactionType || "—"}</td>
                    <td>{formatCurrency(item.amount)}</td>
                    <td><span className={`hs-overview-status ${status.toLowerCase()}`}>{status}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
