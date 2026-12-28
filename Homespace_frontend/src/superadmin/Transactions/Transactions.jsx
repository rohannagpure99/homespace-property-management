import { useEffect, useState } from "react";
import "./Transactions.css";

// Spring Boot API endpoints.
const API = "http://localhost:8080/api";
const TRANSACTIONS_API = `${API}/transactions`;
const PROPERTIES_API = `${API}/properties`;

// Create a fresh empty form.
function emptyForm() {
  return {
    propertyId: "",
    propertyUnitId: "",
    transactionType: "SALE",
    amount: "",
    customerId: "",
    dealHandler: "DIRECT",
  };
}

// Include the JWT token in requests.
function authHeaders() {
  const token = localStorage.getItem("token");

  return token
    ? { Authorization: `Bearer ${token}` }
    : {};
}

// Format prices in Indian currency.
function formatPrice(amount) {
  if (amount == null) return "—";

  return `₹${Number(amount).toLocaleString("en-IN")}`;
}


 // Calculate estimated rental commission.
 function getRentalEstimate(transaction) {
   if (transaction?.transactionType !== "RENT") {
     return null;
   }

   const rent = Number(transaction.amount);

   if (!Number.isFinite(rent) || rent <= 0) {
     return null;
   }

   const commission = Math.round(rent * 0.05 * 100) / 100;
   const ownerAmount = Math.round((rent - commission) * 100) / 100;

   return {
     rent,
     commission,
     ownerAmount,
   };
 }


// Determine the default transaction type.
function getPropertyTransactionType(property) {
  const intent = String(property?.intent || "").toUpperCase();

  return intent.startsWith("RENT") ? "RENT" : "SALE";
}

// Read API errors without hiding the HTTP status.
async function readResponse(response) {
  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      `HTTP ${response.status}: ${message.slice(0, 250)}`
    );
  }

  return response.json();
}

export default function Transactions() {

  // Transaction dashboard data.
  const [transactions, setTransactions] = useState([]);
  const [properties, setProperties] = useState([]);
  const [units, setUnits] = useState([]);

  // Loading and feedback.
  const [loading, setLoading] = useState(true);
  const [unitsLoading, setUnitsLoading] = useState(false);
  const [unitsLoaded, setUnitsLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");

  // Search and status filter.
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Modal visibility and selected transaction.
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState(null);

  // Add Transaction form values.
  const [form, setForm] = useState(emptyForm());

  // Get all transactions from Spring Boot.
  async function loadTransactions() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(TRANSACTIONS_API, {
        headers: authHeaders(),
      });

      const data = await readResponse(response);
      setTransactions(Array.isArray(data) ? data : []);

    } catch (err) {
      setError(err.message);

    } finally {
      setLoading(false);
    }
  }

  // Get properties and their assigned users.
  async function loadProperties() {
    const response = await fetch(PROPERTIES_API, {
      headers: authHeaders(),
    });

    const data = await readResponse(response);

    if (!Array.isArray(data)) {
      throw new Error("Invalid property response.");
    }

    setProperties(data);
  }

  // Load dashboard information on page opening.
  useEffect(() => {
    async function initialize() {
      await Promise.allSettled([
        loadTransactions(),
        loadProperties(),
      ]);
    }

    initialize();
  }, []);

  // Selected property and flat.
  const selectedProperty = properties.find(
    (property) => String(property.id) === form.propertyId
  );

  const selectedUnit = units.find(
    (unit) => String(unit.id) === form.propertyUnitId
  );

  // Assignment details come from the property API.
  const assignedUserId =
    selectedProperty?.assignedUserId ??
    selectedProperty?.assignedUser?.id ??
    null;

  const assignedUserEmail =
    selectedProperty?.assignedUserEmail ??
    selectedProperty?.assignedUser?.email ??
    "";

  const assignedUserRole = String(
    selectedProperty?.assignedUserRole ??
    selectedProperty?.assignedUser?.role ??
    ""
  ).toUpperCase();

  const hasValidAssignment =
    assignedUserId != null &&
    ["AGENT", "MANAGER"].includes(assignedUserRole);

  // Get flats for the selected property.
  async function loadPropertyUnits(propertyId) {
    setUnits([]);
    setUnitsLoaded(false);
    setUnitsLoading(true);

    try {
      const response = await fetch(
        `${PROPERTIES_API}/${propertyId}/units`,
        { headers: authHeaders() }
      );

      const data = await readResponse(response);

      if (!Array.isArray(data)) {
        throw new Error("Invalid flat response.");
      }

      setUnits(data);
      setUnitsLoaded(true);

    } catch (err) {
      setFormError(`Unable to load flats: ${err.message}`);

    } finally {
      setUnitsLoading(false);
    }
  }

  // Open the Add Transaction form.
  async function openAddModal() {
    setForm(emptyForm());
    setUnits([]);
    setUnitsLoaded(false);
    setFormError("");
    setSuccess("");
    setShowAddModal(true);

    try {
      await loadProperties();
    } catch (err) {
      setFormError(err.message);
    }
  }

  // Automatically fill transaction type and amount.
  async function selectProperty(propertyId) {
    const property = properties.find(
      (item) => String(item.id) === propertyId
    );

    setForm({
      ...emptyForm(),
      propertyId,
      transactionType: getPropertyTransactionType(property),
      amount: property?.price == null
        ? ""
        : String(property.price),
    });

    setUnits([]);
    setUnitsLoaded(false);
    setFormError("");

    if (propertyId) {
      await loadPropertyUnits(propertyId);
    }
  }

  // Automatically fill values when a flat is selected.
  function selectFlat(unitId) {
    const unit = units.find(
      (item) => String(item.id) === unitId
    );

    setForm((current) => ({
      ...current,
      propertyUnitId: unitId,
      transactionType: unit
        ? String(unit.purpose).toUpperCase()
        : getPropertyTransactionType(selectedProperty),
      amount: unit?.price == null
        ? String(selectedProperty?.price ?? "")
        : String(unit.price),
    }));

    setFormError("");
  }

  // Update one form field.
  function updateForm(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setFormError("");
  }

  // Save a new transaction.
  async function saveTransaction(event) {
    event.preventDefault();
    setFormError("");

    if (!selectedProperty) {
      setFormError("Please select a property.");
      return;
    }

    if (!unitsLoaded || unitsLoading) {
      setFormError("Wait until the property flats finish loading.");
      return;
    }

    // A flat is required if the property contains registered units.
    if (units.length > 0 && !selectedUnit) {
      setFormError("Please select an available flat.");
      return;
    }

    if (selectedUnit &&
        String(selectedUnit.status).toUpperCase() !== "AVAILABLE") {
      setFormError("This flat is not available.");
      return;
    }

    if (form.dealHandler === "ASSIGNED" && !hasValidAssignment) {
      setFormError("No Agent or Manager is assigned to this property.");
      return;
    }

    const amount = Number(form.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError("Please enter a valid agreed amount.");
      return;
    }

    if (
      form.customerId &&
      (!Number.isSafeInteger(Number(form.customerId)) ||
        Number(form.customerId) <= 0)
    ) {
      setFormError("Enter a valid customer ID.");
      return;
    }

    // Backend determines the actual assigned user.
    const payload = {
      propertyId: Number(form.propertyId),
      propertyUnitId: selectedUnit ? selectedUnit.id : null,
      transactionType: form.transactionType,
      amount,
      customerId: form.customerId
        ? Number(form.customerId)
        : null,
      dealHandler: form.dealHandler,
    };

    setSaving(true);

    try {
      const response = await fetch(TRANSACTIONS_API, {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      await readResponse(response);

      setShowAddModal(false);
      setSuccess("Transaction saved successfully as PENDING.");

      // Refresh dashboard records.
      await loadTransactions();

    } catch (err) {
      setFormError(err.message);

    } finally {
      setSaving(false);
    }
  }

  // Calculate dashboard statistics.
  const total = transactions.length;

  const pending = transactions.filter(
    (item) => item.status === "PENDING"
  ).length;

  const completed = transactions.filter(
    (item) => item.status === "COMPLETED"
  ).length;

  const failed = transactions.filter(
    (item) =>
      item.status === "FAILED" ||
      item.status === "CANCELLED"
  ).length;

  // Apply search and status filters.
  const filteredTransactions = transactions.filter((item) => {
    const property = properties.find(
      (p) => p.id === item.propertyId
    );

    const searchable = [
      item.id,
      item.propertyId,
      property?.propertyName,
      item.agentId,
      item.customerId,
      item.transactionType,
      item.status,
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch = searchable.includes(
      search.toLowerCase().trim()
    );

    const matchesStatus =
      statusFilter === "ALL" ||
      item.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Available flats only.
  const availableUnits = units.filter(
    (unit) =>
      String(unit.status).toUpperCase() === "AVAILABLE"
  );

  return (
    <section className="home-transactions">

      {/* Dashboard heading and actions */}
      <div className="home-transactions-header">
        <div>
          <h2>Transactions Management</h2>
          <p>Monitor property sales, rentals and transactions.</p>
        </div>

        <div className="home-transactions-header-actions">
          <button
            type="button"
            className="home-transactions-outline"
            onClick={loadTransactions}
          >
            Refresh
          </button>

          <button
            type="button"
            className="home-transactions-primary"
            onClick={openAddModal}
          >
            + Add Transaction
          </button>
        </div>
      </div>

      {/* Transaction summary cards */}
      <div className="home-transactions-stats">
        {[
          ["Total Transactions", total],
          ["Pending Transactions", pending],
          ["Completed Transactions", completed],
          ["Failed / Cancelled", failed],
        ].map(([label, value]) => (
          <div className="home-transactions-stat" key={label}>
            <p>{label}</p>
            <h3>{value}</h3>
          </div>
        ))}
      </div>

      {error && (
        <div className="home-transactions-error">{error}</div>
      )}

      {success && (
        <div className="home-transactions-success">{success}</div>
      )}

      {/* Transactions table */}
      <div className="home-transactions-panel">

        <div className="home-transactions-toolbar">
          <div>
            <h3>Property Transactions</h3>
            <p>All recorded HomeSpace property transactions</p>
          </div>

          <div className="home-transactions-controls">
            <input
              type="text"
              placeholder="Search transactions..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="home-transactions-empty">
            Loading transactions...
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="home-transactions-empty">
            <h3>No transactions found</h3>
            <p>No matching transactions are available.</p>
          </div>
        ) : (
          <div className="home-transactions-table-wrap">
            <table className="home-transactions-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Property</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Agent / Manager</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredTransactions.map((transaction) => {
                  const property = properties.find(
                    (item) => item.id === transaction.propertyId
                  );

                  return (
                    <tr key={transaction.id}>
                      <td>#{transaction.id}</td>

                      <td>
                        {property?.propertyName ||
                          `Property #${transaction.propertyId}`}
                      </td>

                      <td>{transaction.transactionType}</td>

                      <td>{formatPrice(transaction.amount)}</td>

                      <td>
                        <span className="home-transactions-status">
                          {transaction.status}
                        </span>
                      </td>

                      <td>
                        {transaction.dealHandler === "DIRECT"
                          ? "Super Admin"
                          : transaction.agentId
                            ? `User #${transaction.agentId}`
                            : "Not assigned"}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="home-transactions-outline"
                          onClick={() =>
                            setSelectedTransaction(transaction)
                          }
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* View Details modal */}
      {selectedTransaction && (
        <div className="home-transactions-backdrop">
          <div className="home-transactions-modal">
            <div className="home-transactions-modal-header">
              <h3>Transaction Details</h3>

              <button
                type="button"
                className="home-transactions-close"
                onClick={() => setSelectedTransaction(null)}
              >
                ×
              </button>
            </div>

            <div className="home-transactions-details">
              <p>ID: #{selectedTransaction.id}</p>
              <p>Property ID: {selectedTransaction.propertyId}</p>
              <p>
                Flat ID: {selectedTransaction.propertyUnitId ?? "—"}
              </p>
              <p>Type: {selectedTransaction.transactionType}</p>
              <p>Amount: {formatPrice(selectedTransaction.amount)}</p>
              <p>Status: {selectedTransaction.status}</p>
              <p>
                Handler: {selectedTransaction.dealHandler || "—"}
              </p>
              <p>
                Assigned User ID: {selectedTransaction.agentId ?? "—"}
              </p>
              <p>
                Customer ID: {selectedTransaction.customerId ?? "—"}
              </p>
              <p>
                Created: {selectedTransaction.createdAt
                  ? new Date(selectedTransaction.createdAt)
                      .toLocaleString("en-IN")
                  : "—"}
              </p>
                    {selectedTransaction.transactionType === "RENT" && (
                      <div className="home-transactions-rental-summary">
                        <h4>Estimated Rental Breakdown</h4>

                        <p>
                          Monthly Rent:{" "}
                          {formatPrice(
                            getRentalEstimate(selectedTransaction)?.rent
                          )}
                        </p>

                        <p>
                          HomeSpace Commission (5%):{" "}
                          {formatPrice(
                            getRentalEstimate(selectedTransaction)?.commission
                          )}
                        </p>

                        <p>
                          Owner Payable:{" "}
                          {formatPrice(
                            getRentalEstimate(selectedTransaction)?.ownerAmount
                          )}
                        </p>

                        <small>
                          Estimate only. Final amounts depend on the commission
                          rate recorded by the backend when the rental completes.
                        </small>
                      </div>
                    )}

            </div>

            <div className="home-transactions-modal-actions">
              <button
                type="button"
                className="home-transactions-outline"
                onClick={() => setSelectedTransaction(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Transaction modal */}
      {showAddModal && (
        <div className="home-transactions-backdrop">
          <div
            className="home-transactions-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-transaction-title"
          >
            <div className="home-transactions-modal-header">
              <div>
                <h3 id="add-transaction-title">
                  Add New Transaction
                </h3>
                <p>Record a property sale or rental as pending.</p>
              </div>

              <button
                type="button"
                className="home-transactions-close"
                onClick={() => setShowAddModal(false)}
                disabled={saving}
              >
                ×
              </button>
            </div>

            <form
              className="home-transactions-form"
              onSubmit={saveTransaction}
            >
              {/* Property selection */}
              <label htmlFor="transaction-property">
                Property *
              </label>

              <select
                id="transaction-property"
                value={form.propertyId}
                onChange={(event) =>
                  selectProperty(event.target.value)
                }
                disabled={saving}
                required
              >
                <option value="">Select Property</option>

                {properties
                  .filter((property) =>
                    String(property.status).toUpperCase() === "AVAILABLE"
                  )
                  .map((property) => (
                    <option key={property.id} value={property.id}>
                      #{property.id} — {property.propertyName}
                      {" "}({property.city})
                    </option>
                  ))}
              </select>

              {/* Individual flat selection */}
              {selectedProperty && (
                <div className="home-transactions-unit-section">
                  {unitsLoading ? (
                    <p>Loading property flats...</p>
                  ) : unitsLoaded && units.length > 0 ? (
                    <>
                      <label htmlFor="transaction-unit">
                        Select Flat *
                      </label>

                      <select
                        id="transaction-unit"
                        value={form.propertyUnitId}
                        onChange={(event) =>
                          selectFlat(event.target.value)
                        }
                        required
                      >
                        <option value="">Select Available Flat</option>

                        {availableUnits.map((unit) => (
                          <option key={unit.id} value={unit.id}>
                            Flat {unit.unitNumber} — {unit.purpose}
                            {" "}— {formatPrice(unit.price)}
                          </option>
                        ))}
                      </select>

                      <p className="home-transactions-help">
                        Only available flats can be selected.
                      </p>
                    </>
                  ) : unitsLoaded ? (
                    <p className="home-transactions-help">
                      No individual flats registered for this property.
                    </p>
                  ) : null}
                </div>
              )}

              {/* Transaction type and agreed amount */}
              <div className="home-transactions-form-grid">
                <div>
                  <label htmlFor="transaction-type">
                    Transaction Type *
                  </label>

                  <select
                    id="transaction-type"
                    value={form.transactionType}
                    onChange={(event) =>
                      updateForm(
                        "transactionType",
                        event.target.value
                      )
                    }
                    disabled={Boolean(selectedUnit)}
                    required
                  >
                    <option value="SALE">SALE</option>
                    <option value="RENT">RENT</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="transaction-amount">
                    Agreed Amount (₹) *
                  </label>

                  <input
                    id="transaction-amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.amount}
                    onChange={(event) =>
                      updateForm("amount", event.target.value)
                    }
                    placeholder="Enter agreed amount"
                    required
                  />

                  <p className="home-transactions-help">
                    Prefilled from the listing. You can edit the
                    final agreed amount.
                  </p>
                </div>
              </div>

              {/* Optional customer information */}
              <label htmlFor="transaction-customer">
                Customer ID (optional)
              </label>

              <input
                id="transaction-customer"
                type="number"
                min="1"
                step="1"
                value={form.customerId}
                onChange={(event) =>
                  updateForm("customerId", event.target.value)
                }
                placeholder="Existing customer user ID"
              />

              <p className="home-transactions-help">
                Enter an existing customer ID, or leave it empty.
              </p>

              {/* Deal handler selection */}
              <label htmlFor="transaction-handler">
                Deal Handled By
              </label>

              <select
                id="transaction-handler"
                value={form.dealHandler}
                onChange={(event) =>
                  updateForm("dealHandler", event.target.value)
                }
              >
                <option value="DIRECT">
                  Super Admin (Direct Deal)
                </option>

                {hasValidAssignment && (
                  <option value="ASSIGNED">
                    Assigned {assignedUserRole}
                  </option>
                )}
              </select>

              {/* Show current property assignment */}
              <div className="home-transactions-agent-info">
                <strong>Property Assignment</strong>

                {hasValidAssignment ? (
                  <p>
                    {assignedUserEmail || `User #${assignedUserId}`}
                    {" "}({assignedUserRole})
                  </p>
                ) : (
                  <p>No Agent or Manager assigned to this property.</p>
                )}

                {form.dealHandler === "DIRECT" && (
                  <p>
                    This transaction will be recorded as a
                    direct Super Admin deal.
                  </p>
                )}
              </div>

              {/* Initial transaction status */}
              <div className="home-transactions-pending">
                Initial status: <strong>PENDING</strong>
              </div>

              {formError && (
                <div
                  className="home-transactions-error"
                  role="alert"
                >
                  {formError}
                </div>
              )}

              {/* Form action buttons */}
              <div className="home-transactions-modal-actions">
                <button
                  type="button"
                  className="home-transactions-outline"
                  onClick={() => setShowAddModal(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="home-transactions-primary"
                  disabled={
                    saving ||
                    !selectedProperty ||
                    unitsLoading ||
                    !unitsLoaded ||
                    (units.length > 0 && !selectedUnit)
                  }
                >
                  {saving ? "Saving..." : "Save Transaction"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}