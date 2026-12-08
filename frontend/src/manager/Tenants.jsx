
import { useCallback, useEffect, useMemo, useState } from "react";
import "./Tenants.css";

const API = `${import.meta.env.VITE_API_URL || "http://localhost:8080"}/api`;

const emptyForm = {
  fullName: "",
  phone: "",
  email: "",
  propertyId: "",
  unitId: "",
  propertyName: "",
  unitNumber: "",
  monthlyRent: "",
  securityDeposit: "",
  leaseStart: "",
  leaseEnd: "",
  status: "PENDING",
  permanentAddress: "",
  notes: "",
};

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const isStatus = (value, status) =>
  String(value || "").toUpperCase() === status;

const isAssigned = (tenant) =>
  ["ACTIVE", "PENDING"].includes(
    String(tenant.status || "").toUpperCase()
  );

const nextDate = (date) => {
  if (!date) return undefined;
  const next = new Date(`${date}T12:00:00`);
  next.setDate(next.getDate() + 1);
  const year = next.getFullYear();
  const month = String(next.getMonth() + 1).padStart(2, "0");
  const day = String(next.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function Tenants() {
  const [tenants, setTenants] = useState([]);
  const [properties, setProperties] = useState([]);
  const [propertyUnits, setPropertyUnits] = useState([]);
  const [rentedUnits, setRentedUnits] = useState([]);
  // Store IDs of properties containing rental flats
const [rentalUnitPropertyIds, setRentalUnitPropertyIds] = useState([]);
  

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [rentedLoading, setRentedLoading] = useState(true);
  const [unitsLoading, setUnitsLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [rentedError, setRentedError] = useState("");

  // ----------------------------------------------------
  // LOAD TENANTS
  // ----------------------------------------------------

  const loadTenants = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch(`${API}/tenants`);

      if (!response.ok) {
        throw new Error(
          `Unable to load tenants (${response.status})`
        );
      }

      const data = await response.json();
      setTenants(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      setError(
        `${err.message}. Check that your Spring Boot backend is running.`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const fetchTenants = async () => {
      try {
        const response = await fetch(`${API}/tenants`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            `Unable to load tenants (${response.status})`
          );
        }

        const data = await response.json();

        if (!controller.signal.aborted) {
          setTenants(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchTenants();

    return () => controller.abort();
  }, []);

  // ----------------------------------------------------
  // LOAD PROPERTIES AND RENTED FLATS
  // ----------------------------------------------------

  useEffect(() => {
    const controller = new AbortController();

    const loadRentedRecords = async () => {
      setRentedLoading(true);
      setRentedError("");

      try {
        const response = await fetch(`${API}/properties`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Unable to load properties");
        }

        const data = await response.json();
        const allProperties = Array.isArray(data) ? data : [];

        if (controller.signal.aborted) return;

        setProperties(allProperties);

// LOAD RENTAL FLATS FROM EXISTING DATABASE
const results = await Promise.all(
  allProperties.map(async (property) => {
    const unitResponse = await fetch(
      `${API}/properties/${property.id}/units`,
      { signal: controller.signal }
    );

    if (!unitResponse.ok) {
      throw new Error(
        `Unable to load flats for ${property.propertyName}`
      );
    }

    const data = await unitResponse.json();
    const units = Array.isArray(data) ? data : [];

    // Check whether property has available or rented rental flats
    const hasRentalFlats = units.some((unit) => {
      const purpose = String(unit.purpose || "").toUpperCase();
      const status = String(unit.status || "").toUpperCase();

      return (
        (purpose === "RENT" || status === "RENTED") &&
        ["AVAILABLE", "RENTED"].includes(status)
      );
    });

    // Keep existing rented flats for the rented table
    const rented = units
      .filter((unit) => isStatus(unit.status, "RENTED"))
      .map((unit) => ({
        ...unit,
        propertyId: property.id,
        propertyName: property.propertyName,
      }));

    return {
      propertyId: hasRentalFlats ? property.id : null,
      rented,
    };
  })
);

if (!controller.signal.aborted) {
  // Existing Rented Properties & Flats table
  setRentedUnits(results.flatMap((result) => result.rented));

  // Properties containing rental flats
  setRentalUnitPropertyIds(
    results
      .map((result) => result.propertyId)
      .filter((id) => id !== null)
  );
}
      } catch (err) {
        if (err.name !== "AbortError") {
          setRentedError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setRentedLoading(false);
        }
      }
    };

    loadRentedRecords();

    return () => controller.abort();
  }, []);

  // LOAD FLATS FOR SELECTED PROPERTY

  useEffect(() => {
  // Skip loading when no property is selected
  if (!showForm || !form.propertyId) {
    return;
  }

    const controller = new AbortController();

    const loadUnits = async () => {
      setUnitsLoading(true);

      try {
        const response = await fetch(
          `${API}/properties/${form.propertyId}/units`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error("Unable to load flats");
        }

        const data = await response.json();

        if (!controller.signal.aborted) {
          setPropertyUnits(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          setPropertyUnits([]);
          setError("Unable to load flats for this property.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setUnitsLoading(false);
        }
      }
    };

    loadUnits();

    return () => controller.abort();
  }, [showForm, form.propertyId]);

  // ----------------------------------------------------
  // FILTERS AND STATISTICS
  // ----------------------------------------------------

  const filtered = useMemo(() => {
    return tenants.filter((tenant) => {
      const term = search.trim().toLowerCase();

      const matchesSearch =
        !term ||
        [
          tenant.fullName,
          tenant.phone,
          tenant.email,
          tenant.propertyName,
          tenant.unitNumber,
        ].some((value) =>
          String(value || "").toLowerCase().includes(term)
        );

      const matchesStatus =
        statusFilter === "ALL" ||
        isStatus(tenant.status, statusFilter);

      return matchesSearch && matchesStatus;
    });
  }, [tenants, search, statusFilter]);

  const rentedProperties = useMemo(
    () =>
      properties.filter((property) =>
        isStatus(property.status, "RENTED")
      ),
    [properties]
  );

  // =====================================================
  // RENTAL PROPERTY OPTIONS: existing rental records only
  // =====================================================
  const rentalPropertyOptions = useMemo(() => {
    const rentalIds = new Set(rentalUnitPropertyIds.map(String));
    return properties.filter((property) => {
      const intent = String(property.intent || "").toUpperCase();
      const status = String(property.status || "").toUpperCase();
      return !["SOLD", "INACTIVE"].includes(status) && (
        intent === "RENT_HOME" || status === "RENTED" ||
        rentalIds.has(String(property.id))
      );
    });
  }, [properties, rentalUnitPropertyIds]);

  // =====================================================
  // RENTAL FLATS: available or rented rental units
  // =====================================================
  const rentalFlats = useMemo(() => propertyUnits.filter((unit) => {
    const purpose = String(unit.purpose || "").toUpperCase();
    const status = String(unit.status || "").toUpperCase();
    return (purpose === "RENT" || status === "RENTED") &&
      ["AVAILABLE", "RENTED"].includes(status);
  }), [propertyUnits]);

  const active = tenants.filter((tenant) =>
    isStatus(tenant.status, "ACTIVE")
  );

  const expiring = active.filter((tenant) => {
    if (!tenant.leaseEnd) return false;

    const days =
      (new Date(`${tenant.leaseEnd}T12:00:00`) - new Date()) /
      86400000;

    return days >= 0 && days <= 30;
  });

  const monthlyRent = active.reduce(
    (sum, tenant) => sum + Number(tenant.monthlyRent || 0),
    0
  );

  const selectedProperty = properties.find(
    (property) =>
      String(property.id) === String(form.propertyId)
  );

  const isApartment = isStatus(
    selectedProperty?.propertyType,
    "APARTMENT"
  );

  // ----------------------------------------------------
  // FORM ACTIONS
  // ----------------------------------------------------

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
    setPropertyUnits([]);
    setError("");
    setShowForm(true);
  };

  const openEdit = (tenant) => {
    setEditingId(tenant.id);

    setForm(
      Object.fromEntries(
        Object.keys(emptyForm).map((key) => [
          key,
          tenant[key] ?? "",
        ])
      )
    );

    setPropertyUnits([]);
    setError("");
    setShowForm(true);
  };

  const openAssign = (property, unit = null) => {
    setEditingId(null);
    setPropertyUnits([]);
    setError("");

    setForm({
      ...emptyForm,
      propertyId: property.id,
      propertyName: property.propertyName,
      unitId: unit?.id ?? "",
      unitNumber: unit?.unitNumber ?? "",
      monthlyRent:
        unit && isStatus(unit.purpose, "RENT")
          ? unit.price ?? ""
          : "",
    });

    setShowForm(true);
  };

  const change = (event) => {
    const { name, value } = event.target;

    if (name === "propertyId") {
      const property = properties.find(
        (item) => String(item.id) === String(value)
      );

      setPropertyUnits([]);

      setForm((previous) => ({
        ...previous,
        propertyId: value,
        propertyName: property?.propertyName || "",
        unitId: "",
        unitNumber: "",
      }));

      return;
    }

    if (name === "unitId") {
      const unit = propertyUnits.find(
        (item) => String(item.id) === String(value)
      );

      setForm((previous) => ({
        ...previous,
        unitId: value,
        unitNumber: unit?.unitNumber || "",
      }));

      return;
    }

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // ----------------------------------------------------
  // SAVE TENANT
  // ----------------------------------------------------

  const submit = async (event) => {
    event.preventDefault();

    if (saving) return;

    setError("");

    if (!form.fullName.trim() || !form.phone.trim()) {
      setError("Tenant name and phone number are required.");
      return;
    }

    if (!form.leaseStart || !form.leaseEnd) {
      setError("Please select both lease dates.");
      return;
    }

    if (form.leaseEnd <= form.leaseStart) {
      setError(
        "Lease End Date must be later than Lease Start Date."
      );
      return;
    }

    if (form.unitId && !form.propertyId) {
      setError("Please select a property for this flat.");
      return;
    }

    if (form.unitId && unitsLoading) {
      setError("Please wait until the flat details finish loading.");
      return;
    }

    if (form.unitId) {
      const unit = propertyUnits.find(
        (item) => String(item.id) === String(form.unitId)
      );

      if (!unit) {
        setError(
          "The selected flat does not belong to this property."
        );
        return;
      }
    }

    const conflictingTenant = tenants.find((tenant) => {
      if (String(tenant.id) === String(editingId)) {
        return false;
      }

      if (!isAssigned(tenant)) {
        return false;
      }

      if (!["ACTIVE", "PENDING"].includes(String(form.status).toUpperCase())) {
        return false;
      }

      // A whole-property lease conflicts with any flat lease in that property.
      const sameAssignment = Boolean(form.propertyId) &&
        String(tenant.propertyId) === String(form.propertyId) &&
        (!form.unitId || !tenant.unitId ||
          String(tenant.unitId) === String(form.unitId));

      const overlappingDates =
        form.leaseStart <= tenant.leaseEnd &&
        form.leaseEnd >= tenant.leaseStart;

      return sameAssignment && overlappingDates;
    });

    if (conflictingTenant) {
      setError(
        "An active tenant already has an overlapping lease for this property or flat."
      );
      return;
    }

    setSaving(true);

    const payload = {
      ...form,
      propertyId: form.propertyId
        ? Number(form.propertyId)
        : null,
      unitId: form.unitId ? Number(form.unitId) : null,
      propertyName: selectedProperty?.propertyName || form.propertyName,
      monthlyRent: Number(form.monthlyRent),
      securityDeposit:
        form.securityDeposit === ""
          ? null
          : Number(form.securityDeposit),
      status: form.status || "PENDING",
    };

    try {
      const response = await fetch(
        `${API}/tenants${editingId ? `/${editingId}` : ""}`,
        {
          method: editingId ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      if (!response.ok) {
        let message = `Save failed (${response.status})`;

        try {
          const body = await response.json();
          message =
            body.message ||
            body.error ||
            body.detail ||
            message;
        } catch {
          // Keep the HTTP error message.
        }

        throw new Error(message);
      }

      setShowForm(false);
      setForm({ ...emptyForm });
      setEditingId(null);

      await loadTenants();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // ----------------------------------------------------
  // DELETE TENANT
  // ----------------------------------------------------

  const remove = async (tenant) => {
    if (
      !window.confirm(
        `Delete tenant record for ${tenant.fullName}?`
      )
    ) {
      return;
    }

    setError("");

    try {
      const response = await fetch(
        `${API}/tenants/${tenant.id}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        throw new Error(
          `Delete failed (${response.status})`
        );
      }

      await loadTenants();
    } catch (err) {
      setError(err.message);
    }
  };

  // ----------------------------------------------------
  // RENDER
  // ----------------------------------------------------

  return (
    <main className="tenants-page">
      <div className="tenants-heading">
        <div>
          <h2>Manage Tenants</h2>
          <p>
            Add, search, update and manage tenant records and
            lease details.
          </p>
        </div>

        <button
          type="button"
          className="tenant-primary"
          onClick={openCreate}
        >
          + Add Tenant
        </button>
      </div>

      {/* STATISTICS */}

      <section className="tenant-stats">
        <article>
          <span>Total Tenants</span>
          <strong>{tenants.length}</strong>
          <small>All registered tenant records</small>
        </article>

        <article>
          <span>Active Tenants</span>
          <strong>{active.length}</strong>
          <small>Currently active leases</small>
        </article>

        <article>
          <span>Leases Expiring Soon</span>
          <strong>{expiring.length}</strong>
          <small>Within the next 30 days</small>
        </article>

        <article>
          <span>Monthly Rent</span>
          <strong>{money(monthlyRent)}</strong>
          <small>Expected from active leases</small>
        </article>
      </section>

      {/* RENTED PROPERTIES AND FLATS */}

      <section className="tenant-panel">
        <div className="tenant-panel-heading">
          <div>
            <h3>Rented Properties & Flats</h3>
            <p>
              Properties and flats marked as rented in PostgreSQL.
            </p>
          </div>
        </div>

        {rentedLoading ? (
          <div className="tenant-empty">
            Loading rented records...
          </div>
        ) : rentedError ? (
          <div className="tenant-error" role="alert">
            {rentedError}
          </div>
        ) : rentedProperties.length === 0 &&
          rentedUnits.length === 0 ? (
          <div className="tenant-empty">
            No rented properties or flats found.
          </div>
        ) : (
          <div className="tenant-table-wrap">
            <table className="tenant-table">
              <thead>
                <tr>
                  <th>Property / Flat</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Tenant</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {rentedProperties.map((property) => {
                  const assigned = tenants.find(
                    (tenant) =>
                      String(tenant.propertyId) ===
                        String(property.id) &&
                      !tenant.unitId &&
                      isAssigned(tenant)
                  );

                  return (
                    <tr key={`property-${property.id}`}>
                      <td>{property.propertyName}</td>
                      <td>Property</td>
                      <td>Rented</td>
                      <td>
                        {assigned?.fullName ||
                          "Tenant Not Assigned"}
                      </td>
                      <td>
                        {!assigned && (
                          <button
                            type="button"
                            className="tenant-primary"
                            onClick={() =>
                              openAssign(property)
                            }
                          >
                            Assign Tenant
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {rentedUnits.map((unit) => {
                  const assigned = tenants.find(
                    (tenant) =>
                      String(tenant.unitId) ===
                        String(unit.id) &&
                      isAssigned(tenant)
                  );

                  const parentProperty = properties.find(
                    (property) =>
                      String(property.id) ===
                      String(unit.propertyId)
                  );

                  return (
                    <tr key={`unit-${unit.id}`}>
                      <td>
                        {unit.propertyName}
                        <small>
                          Flat: {unit.unitNumber}
                        </small>
                      </td>
                      <td>Flat</td>
                      <td>Rented</td>
                      <td>
                        {assigned?.fullName ||
                          "Tenant Not Assigned"}
                      </td>
                      <td>
                        {!assigned && (
                          <button
                            type="button"
                            className="tenant-primary"
                            onClick={() =>
                              openAssign(
                                parentProperty,
                                unit
                              )
                            }
                          >
                            Assign Tenant
                          </button>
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

      {/* TENANTS TABLE */}

      <section className="tenant-panel">
        <div className="tenant-panel-heading">
          <div>
            <h3>Tenants</h3>
            <p>Tenant and lease records</p>
          </div>
        </div>

        <div className="tenant-filters tenants-toolbar">
          <input
            className="tenant-search"
            aria-label="Search tenants"
            placeholder="Search tenant name, phone, email, property name or unit..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />

          <select
            className="tenant-status-filter"
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PENDING">Pending</option>
            <option value="EXPIRED">Expired</option>
            <option value="TERMINATED">
              Terminated
            </option>
          </select>
        </div>

        {error && !showForm && (
          <div className="tenant-error" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="tenant-empty">
            Loading tenants...
          </div>
        ) : filtered.length === 0 ? (
          <div className="tenant-empty">
            <strong>No tenants found</strong>
            <p>
              Add your first tenant or change your search
              filters.
            </p>

            <button
              type="button"
              className="tenant-primary"
              onClick={openCreate}
            >
              + Add Tenant
            </button>
          </div>
        ) : (
          <div className="tenant-table-wrap">
            <table className="tenant-table">
              <thead>
                <tr>
                  <th>Tenant</th>
                  <th>Contact</th>
                  <th>Property / Unit</th>
                  <th>Monthly Rent</th>
                  <th>Lease Period</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filtered.map((tenant) => (
                  <tr key={tenant.id}>
                    <td>
                      <strong>{tenant.fullName}</strong>
                      <small>
                        Tenant #{tenant.id}
                      </small>
                    </td>

                    <td>
                      {tenant.phone}
                      <small>
                        {tenant.email || "No email"}
                      </small>
                    </td>

                    <td>
                      {tenant.propertyName ||
                        (tenant.propertyId
                          ? `Property #${tenant.propertyId}`
                          : "Not assigned")}

                      <small>
                        {tenant.unitNumber ||
                          (tenant.unitId
                            ? `Unit #${tenant.unitId}`
                            : "No unit")}
                      </small>
                    </td>

                    <td>
                      {money(tenant.monthlyRent)}
                    </td>

                    <td>
                      {tenant.leaseStart || "—"}
                      <small>
                        to {tenant.leaseEnd || "—"}
                      </small>
                    </td>

                    <td>
                      <span
                        className={`tenant-status status-${String(
                          tenant.status || "PENDING"
                        ).toLowerCase()}`}
                      >
                        {tenant.status || "PENDING"}
                      </span>
                    </td>

                    <td>
                      <div className="tenant-actions">
                        <button
                          type="button"
                          onClick={() =>
                            openEdit(tenant)
                          }
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="danger"
                          onClick={() =>
                            remove(tenant)
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ADD / EDIT TENANT MODAL */}

      {showForm && (
        <div
          className="tenant-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowForm(false);
            }
          }}
        >
          <section
            className="tenant-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tenant-form-title"
          >
            <div className="tenant-modal-heading">
              <div>
                <h3 id="tenant-form-title">
                  {editingId
                    ? "Edit Tenant"
                    : "Add Tenant"}
                </h3>

                <p>
                  Enter the tenant's contact and lease
                  information.
                </p>
              </div>

              <button
                type="button"
                className="tenant-close"
                onClick={() =>
                  setShowForm(false)
                }
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={submit}>
              <div className="tenant-form-grid">
                <label>
                  Full Name *
                  <input
                    name="fullName"
                    required
                    maxLength="120"
                    value={form.fullName}
                    onChange={change}
                  />
                </label>

                <label>
                  Phone Number *
                  <input
                    name="phone"
                    required
                    maxLength="30"
                    value={form.phone}
                    onChange={change}
                  />
                </label>

                <label>
                  Email Address
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={change}
                  />
                </label>

                <label>
                  Status
                  <select
                    name="status"
                    value={form.status}
                    onChange={change}
                  >
                    <option value="PENDING">
                      Pending
                    </option>
                    <option value="ACTIVE">
                      Active
                    </option>
                    <option value="EXPIRED">
                      Expired
                    </option>
                    <option value="TERMINATED">
                      Terminated
                    </option>
                  </select>
                </label>

                  {/* PROPERTY NAME: rental-eligible existing properties */}
                  <label>
                    Property Name *
                    <select
                      name="propertyId"
                      value={form.propertyId}
                      onChange={change}
                      disabled={editingId !== null || rentedLoading}
                      required={editingId === null}
                    >
                      <option value="">
                        {rentedLoading ? "Loading rental properties..." : "Select Rental Property"}
                      </option>
                      {rentalPropertyOptions
                        .concat(editingId !== null && selectedProperty &&
                          !rentalPropertyOptions.some((p) => String(p.id) === String(selectedProperty.id))
                          ? [selectedProperty] : [])
                        .map((property) => (
                          <option key={property.id} value={property.id}>
                            {property.propertyName}
                          </option>
                        ))}
                    </select>
                  </label>

                  {/* PROPERTY ID - AUTOMATICALLY RETRIEVED */}
                  <label>
                    Property ID
                    <input
                      value={form.propertyId}
                      readOnly
                      placeholder="Automatically selected"
                    />
                  </label>

                {/* APARTMENT-ONLY RENTAL FLATS */}
                {isApartment && (
                  <>
                    <label>
                      Select Rental Flat / Unit
                      <select
                        name="unitId"
                        value={form.unitId}
                        onChange={change}
                        disabled={editingId !== null || unitsLoading}
                        required={editingId === null}
                      >
                        <option value="">
                          {unitsLoading ? "Loading rental flats..." : "Select Rental Flat"}
                        </option>
                        {rentalFlats
                          .concat(editingId !== null && form.unitId &&
                            !rentalFlats.some((unit) => String(unit.id) === String(form.unitId))
                            ? propertyUnits.filter((unit) => String(unit.id) === String(form.unitId))
                            : [])
                          .map((unit) => (
                            <option key={unit.id} value={unit.id}>
                              {unit.unitNumber} — {unit.status}
                            </option>
                          ))}
                      </select>
                    </label>
                    {/* Unit ID is populated from the selected database unit */}
                    <label>
                      Flat ID
                      <input value={form.unitId} readOnly placeholder="Automatically selected" />
                    </label>
                  </>
                )}

                <label>
                  Monthly Rent (₹) *
                  <input
                    name="monthlyRent"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.monthlyRent}
                    onChange={change}
                  />
                </label>

                <label>
                  Security Deposit (₹)
                  <input
                    name="securityDeposit"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.securityDeposit}
                    onChange={change}
                  />
                </label>

                <label>
                  Lease Start Date *
                  <input
                    name="leaseStart"
                    type="date"
                    required
                    value={form.leaseStart}
                    onChange={change}
                    onClick={(event) =>
                      event.currentTarget.showPicker?.()
                    }
                  />
                </label>

                <label>
                  Lease End Date *
                  <input
                    name="leaseEnd"
                    type="date"
                    min={nextDate(form.leaseStart)}
                    required
                    value={form.leaseEnd}
                    onChange={change}
                    onClick={(event) =>
                      event.currentTarget.showPicker?.()
                    }
                  />
                </label>

                <label className="tenant-full-field">
                  Permanent Address
                  <textarea
                    name="permanentAddress"
                    rows="2"
                    value={form.permanentAddress}
                    onChange={change}
                  />
                </label>

                <label className="tenant-full-field">
                  Notes
                  <textarea
                    name="notes"
                    rows="2"
                    value={form.notes}
                    onChange={change}
                  />
                </label>
              </div>

              {error && (
                <div
                  className="tenant-error"
                  role="alert"
                >
                  {error}
                </div>
              )}

              <div className="tenant-modal-actions">
                <button
                  type="button"
                  className="tenant-secondary"
                  onClick={() =>
                    setShowForm(false)
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="tenant-primary"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Save Changes"
                    : "Save Tenant"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
