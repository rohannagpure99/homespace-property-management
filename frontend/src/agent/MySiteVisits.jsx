
import { useEffect, useState } from "react";
import "./AgentDashboard.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8080";

// Format visit date
function formatDate(date) {
  if (!date) return "-";

  const parts = String(date).split("-");

  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  return date;
}

// Format visit time
function formatTime(time) {
  if (!time) return "-";

  const parts = String(time).split(":");

  if (parts.length < 2) return time;

  const hours = Number(parts[0]);
  const minutes = parts[1];

  if (!Number.isFinite(hours)) return time;

  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;

  return `${hour12}:${minutes} ${period}`;
}

export default function MySiteVisits() {
  const [siteVisits, setSiteVisits] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [confirmingId, setConfirmingId] = useState(null);

  // Load visits assigned to the logged-in Agent
  useEffect(() => {
    const controller = new AbortController();

    async function loadSiteVisits() {
      try {
        setLoading(true);
        setError("");

        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error("Please log in again.");
        }

        const response = await fetch(
          `${API_URL}/api/agent/site-visits`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        );

        if (response.status === 401) {
          throw new Error(
            "Session expired. Please log in again."
          );
        }

        if (response.status === 403) {
          throw new Error(
            "You do not have permission to view site visits."
          );
        }

        if (!response.ok) {
          throw new Error(
            "Unable to load your site visits."
          );
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          throw new Error(
            "Invalid site visits response from server."
          );
        }

        setSiteVisits(data);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadSiteVisits();

    return () => controller.abort();
  }, []);

  // Confirm a scheduled visit
  async function handleConfirmVisit(visitId) {
    const approved = window.confirm(
      "Are you sure you want to confirm this site visit?"
    );

    if (!approved) return;

    try {
      setConfirmingId(visitId);
      setError("");
      setSuccess("");

      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Please log in again.");
      }

      const response = await fetch(
        `${API_URL}/api/agent/site-visits/${visitId}/confirm`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.status === 401) {
        throw new Error(
          "Session expired. Please log in again."
        );
      }

      if (response.status === 403) {
        throw new Error(
          "You cannot confirm this site visit."
        );
      }

      if (!response.ok) {
        throw new Error(
          "Unable to confirm this site visit."
        );
      }

      const updatedVisit = await response.json();

      // Update the confirmed visit in the table
      setSiteVisits((previousVisits) =>
        previousVisits.map((visit) =>
          visit.id === visitId ? updatedVisit : visit
        )
      );

      setSuccess(
        `Site visit #${visitId} confirmed successfully.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setConfirmingId(null);
    }
  }

  // Filter visits by search and status
  const filteredVisits = siteVisits.filter((visit) => {
    const keyword = search.trim().toLowerCase();

    const matchesSearch = [
      visit.id,
      visit.visitorName,
      visit.propertyName,
      visit.phone,
      visit.email,
      visit.status,
    ].some((value) =>
      String(value ?? "").toLowerCase().includes(keyword)
    );

    const matchesStatus =
      statusFilter === "ALL" ||
      String(visit.status || "").toUpperCase() ===
        statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Dashboard statistics
  const totalVisits = siteVisits.length;

  const scheduledVisits = siteVisits.filter(
    (visit) =>
      String(visit.status || "").toUpperCase() ===
      "SCHEDULED"
  ).length;

  const confirmedVisits = siteVisits.filter(
    (visit) =>
      String(visit.status || "").toUpperCase() ===
      "CONFIRMED"
  ).length;

  const completedVisits = siteVisits.filter(
    (visit) =>
      String(visit.status || "").toUpperCase() ===
      "COMPLETED"
  ).length;

  return (
    <div className="agent-page">
      {/* Page heading */}
      <div className="agent-section-heading">
        <div>
          <h2>My Site Visits</h2>
          <p>
            View and manage site visits for your assigned
            properties.
          </p>
        </div>
      </div>

      {/* Statistics */}
      <div className="agent-visit-stats">
        <div className="agent-visit-stat-card">
          <span>Total Visits</span>
          <h3>{totalVisits}</h3>
        </div>

        <div className="agent-visit-stat-card">
          <span>Scheduled</span>
          <h3>{scheduledVisits}</h3>
        </div>

        <div className="agent-visit-stat-card">
          <span>Confirmed</span>
          <h3>{confirmedVisits}</h3>
        </div>

        <div className="agent-visit-stat-card">
          <span>Completed</span>
          <h3>{completedVisits}</h3>
        </div>
      </div>

      {/* Search and filters */}
      <div className="agent-visit-toolbar">
        <input
          type="search"
          placeholder="Search customer, property or phone..."
          value={search}
          onChange={(event) =>
            setSearch(event.target.value)
          }
        />

        <select
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value)
          }
          aria-label="Filter site visits by status"
        >
          <option value="ALL">All Visits</option>
          <option value="SCHEDULED">Scheduled</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {/* Error message */}
      {error && (
        <div className="agent-visit-error" role="alert">
          {error}
        </div>
      )}

      {/* Success message */}
      {success && (
        <div className="agent-visit-success" role="status">
          {success}
        </div>
      )}

      {/* Site visits table */}
      <section className="agent-panel">
        <div className="agent-visit-panel-header">
          <div>
            <h3>Assigned Site Visits</h3>
            <p>
              Manage customer appointments for your
              assigned properties.
            </p>
          </div>

          <span className="agent-visit-count">
            {filteredVisits.length} Visits
          </span>
        </div>

        {loading ? (
          <p className="agent-visit-message">
            Loading your site visits...
          </p>
        ) : filteredVisits.length === 0 ? (
          <div className="agent-visit-empty">
            <h3>No Site Visits Found</h3>
            <p>
              {siteVisits.length === 0
                ? "You do not have any scheduled site visits yet."
                : "No site visits match your search or filter."}
            </p>
          </div>
        ) : (
          <div className="agent-visit-table-wrapper">
            <table className="agent-visit-table">
              <thead>
                <tr>
                  <th>Visit ID</th>
                  <th>Customer</th>
                  <th>Property</th>
                  <th>Visit Date</th>
                  <th>Visit Time</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredVisits.map((visit) => {
                  const status = String(
                    visit.status || "SCHEDULED"
                  ).toUpperCase();

                  return (
                    <tr key={visit.id}>
                      <td>#{visit.id}</td>

                      <td>
                        <strong>
                          {visit.visitorName || "-"}
                        </strong>

                        <div className="agent-visit-subtext">
                          {visit.phone || "-"}
                        </div>
                      </td>

                      <td>
                        {visit.propertyName || "-"}
                      </td>

                      <td>
                        {formatDate(visit.visitDate)}
                      </td>

                      <td>
                        {formatTime(visit.visitTime)}
                      </td>

                      <td>
                        <span
                          className={`agent-visit-status ${status.toLowerCase()}`}
                        >
                          {status}
                        </span>
                      </td>

                      <td>
                        {status === "SCHEDULED" ? (
                          <button
                            type="button"
                            className="agent-visit-confirm-btn"
                            disabled={
                              confirmingId === visit.id
                            }
                            onClick={() =>
                              handleConfirmVisit(visit.id)
                            }
                          >
                            {confirmingId === visit.id
                              ? "Confirming..."
                              : "Confirm"}
                          </button>
                        ) : (
                          <span className="agent-visit-no-action">
                            -
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
