import { useCallback, useEffect, useState } from "react";
import "./Properties.css";

const API_BASE = "http://localhost:8080";

// Add the login token when it is available.
function getHeaders(includeJson = false) {
    const token = localStorage.getItem("token");
    const headers = {};

    if (includeJson) {
        headers["Content-Type"] = "application/json";
    }

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return headers;
}

// Read a useful error message from the backend response.
async function getErrorMessage(response) {
    const message = await response.text();

    try {
        const data = JSON.parse(message);
        return data.message || data.detail || data.error || `Request failed (${response.status}).`;
    } catch {
        return message || `Request failed (${response.status}).`;
    }
}

// Support both Java-style and database-style property field names.
function getAssignedUserId(property) {
    return property.assignedUserId ?? property.assigned_user_id ?? null;
}

function Properties() {
    // Property list, search, and status filter.
    const [properties, setProperties] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");

    // Manage the property assignment popup.
    const [selectedProperty, setSelectedProperty] = useState(null);
    const [assignees, setAssignees] = useState([]);
    const [selectedUserId, setSelectedUserId] = useState("");
    const [assigneesLoading, setAssigneesLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [modalError, setModalError] = useState("");
    const [notice, setNotice] = useState("");

    // Store the property selected for viewing.
    const [viewProperty, setViewProperty] = useState(null);


    // Store the flats belonging to the selected apartment.
    const [propertyUnits, setPropertyUnits] = useState([]);

    // Track whether the flats are loading.
    const [unitsLoading, setUnitsLoading] = useState(false);

    // Store any error while loading flats.
    const [unitsError, setUnitsError] = useState("");

    // Control whether the flats table is visible.
    const [showUnits, setShowUnits] = useState(false);


    // Fetch the latest properties from Spring Boot.
    const loadProperties = useCallback(async (signal) => {
        const response = await fetch(`${API_BASE}/api/properties`, {
            headers: getHeaders(),
            signal,
        });

        if (!response.ok) {
            throw new Error(await getErrorMessage(response));
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
            throw new Error("Unexpected property response.");
        }

        return data;
    }, []);

    // Load properties when the page opens.
    useEffect(() => {
        const controller = new AbortController();

        async function fetchProperties() {
            try {
                const data = await loadProperties(controller.signal);

                if (!controller.signal.aborted) {
                    setProperties(data);
                    setError("");
                }
            } catch (err) {
                if (!controller.signal.aborted) {
                    setError(err.message);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        fetchProperties();

        return () => controller.abort();
    }, [loadProperties]);

    // Open the assignment popup and load Managers and Agents.
    async function openAssignment(property) {
        setSelectedProperty(property);
        setSelectedUserId(String(getAssignedUserId(property) ?? ""));
        setAssignees([]);
        setModalError("");
        setAssigneesLoading(true);

        try {
            const response = await fetch(`${API_BASE}/api/property-assignees`, {
                headers: getHeaders(),
            });

            if (!response.ok) {
                throw new Error(await getErrorMessage(response));
            }

            const data = await response.json();

            if (!Array.isArray(data)) {
                throw new Error("Unexpected users response.");
            }

            setAssignees(data);
        } catch (err) {
            setModalError(err.message);
        } finally {
            setAssigneesLoading(false);
        }
    }

    // Close the popup unless an assignment is being saved.
    function closeAssignment() {
        if (saving) return;

        setSelectedProperty(null);
        setModalError("");
    }

    // Reload the list after an assignment changes.
    // Keep the local assignment if the property API does not return assignment fields yet.
    async function refreshProperties() {
        const updatedProperties = await loadProperties();

        setProperties((currentProperties) =>
            updatedProperties.map((property) => {
                const previous = currentProperties.find((item) => item.id === property.id);
                const includesAssignment =
                    Object.prototype.hasOwnProperty.call(property, "assignedUserId") ||
                    Object.prototype.hasOwnProperty.call(property, "assigned_user_id");

                if (!includesAssignment && previous &&
                    Object.prototype.hasOwnProperty.call(previous, "assignedUserId")) {
                    return {
                        ...property,
                        assignedUserId: previous.assignedUserId,
                        assignedUserEmail: previous.assignedUserEmail,
                        assignedUserRole: previous.assignedUserRole,
                    };
                }

                return property;
            })
        );
    }

    // Assign or reassign a property to the selected Manager or Agent.
    async function saveAssignment(event) {
        event.preventDefault();

        if (!selectedProperty || !selectedUserId || saving) return;

        setSaving(true);
        setModalError("");
        setNotice("");

        try {
            const response = await fetch(
                `${API_BASE}/api/properties/${selectedProperty.id}/assign`,
                {
                    method: "PATCH",
                    headers: getHeaders(true),
                    body: JSON.stringify({ userId: Number(selectedUserId) }),
                }
            );

            if (!response.ok) {
                throw new Error(await getErrorMessage(response));
            }

            const saved = await response.json();

            // Update the table immediately after saving.
            setProperties((currentProperties) =>
                currentProperties.map((property) =>
                    property.id === selectedProperty.id
                        ? {
                              ...property,
                              assignedUserId: saved.assignedUserId,
                              assignedUserEmail: saved.assignedUserEmail,
                              assignedUserRole: saved.assignedUserRole,
                          }
                        : property
                )
            );

            setNotice(`Property #${selectedProperty.id} assigned successfully.`);
            setSelectedProperty(null);

            try {
                await refreshProperties();
            } catch {
                // The local update is still shown if refreshing fails.
            }
        } catch (err) {
            setModalError(err.message);
        } finally {
            setSaving(false);
        }
    }

    // Remove the Manager or Agent assigned to a property.
    async function removeAssignment() {
        if (!selectedProperty || saving) return;

        const confirmed = window.confirm("Remove this property's current assignment?");
        if (!confirmed) return;

        setSaving(true);
        setModalError("");
        setNotice("");

        try {
            const response = await fetch(
                `${API_BASE}/api/properties/${selectedProperty.id}/assignment`,
                {
                    method: "DELETE",
                    headers: getHeaders(),
                }
            );

            if (!response.ok) {
                throw new Error(await getErrorMessage(response));
            }

            setProperties((currentProperties) =>
                currentProperties.map((property) =>
                    property.id === selectedProperty.id
                        ? {
                              ...property,
                              assignedUserId: null,
                              assignedUserEmail: null,
                              assignedUserRole: null,
                          }
                        : property
                )
            );

            setNotice(`Assignment removed from property #${selectedProperty.id}.`);
            setSelectedProperty(null);

            try {
                await refreshProperties();
            } catch {
                // Keep the successful local update.
            }
        } catch (err) {
            setModalError(err.message);
        } finally {
            setSaving(false);
        }
    }

    // Filter properties by name, city, ID, and status.
    const filteredProperties = properties.filter((property) => {
        const searchText = search.toLowerCase().trim();
        const propertyName = String(property.propertyName ?? property.property_name ?? "").toLowerCase();
        const city = String(property.city ?? "").toLowerCase();
        const status = String(property.status ?? "").toUpperCase();

        const matchesSearch =
            propertyName.includes(searchText) ||
            city.includes(searchText) ||
            String(property.id).includes(searchText);

        const matchesStatus = statusFilter === "ALL" || status === statusFilter;

        return matchesSearch && matchesStatus;
    });

    // Count properties for the summary cards.
    const availableCount = properties.filter(
        (property) => String(property.status ?? "").toUpperCase() === "AVAILABLE"
    ).length;

    const soldCount = properties.filter(
        (property) => String(property.status ?? "").toUpperCase() === "SOLD"
    ).length;

    const rentedCount = properties.filter(
        (property) => String(property.status ?? "").toUpperCase() === "RENTED"
    ).length;

    // Show the assigned user's email and role when available.
    function getAssignmentLabel(property) {
        const userId = getAssignedUserId(property);

        if (userId !== null) {
            const email = property.assignedUserEmail ?? property.assigned_user_email;
            const role = property.assignedUserRole ?? property.assigned_user_role;

            if (email) {
                return role ? `${email} (${role})` : email;
            }

            return `User #${userId}`;
        }

        const hasAssignmentField =
            Object.prototype.hasOwnProperty.call(property, "assignedUserId") ||
            Object.prototype.hasOwnProperty.call(property, "assigned_user_id");

        return hasAssignmentField ? "Unassigned" : "Not available";
    }

    const hasCurrentAssignment =
        selectedProperty && getAssignedUserId(selectedProperty) !== null;

    
    
    // Load all flats belonging to the selected property.
    async function loadPropertyUnits(propertyId) {
        setUnitsLoading(true);
        setUnitsError("");
        setPropertyUnits([]);

        try {
            const token = localStorage.getItem("token");

            const response = await fetch(
                `http://localhost:8080/api/properties/${propertyId}/units`,
                {
                    headers: token
                        ? { Authorization: `Bearer ${token}` }
                        : {}
                }
            );

            if (!response.ok) {
                throw new Error("Unable to load apartment flats.");
            }

            const data = await response.json();

            if (!Array.isArray(data)) {
                throw new Error("Invalid flats response.");
            }

            setPropertyUnits(data);
        } catch (error) {
            setUnitsError(error.message);
        } finally {
            setUnitsLoading(false);
        }
    }

    // Open or close the flats section.
    function togglePropertyUnits() {
        if (!showUnits && viewProperty) {
            loadPropertyUnits(viewProperty.id);
        }

        setShowUnits(!showUnits);
    }


    return (
        <section className="superadmin-panel superadmin-properties">
            {/* Page heading */}
            <div className="superadmin-properties-header">
                <div>
                    <h2>Properties Management</h2>
                    <p>View listings and assign properties to Managers or Agents.</p>
                </div>
            </div>

            {/* Property summary cards */}
            <div className="superadmin-properties-stats">
                <div className="superadmin-properties-summary">
                    <span>Total Properties</span>
                    <strong>{loading || error ? "—" : properties.length}</strong>
                </div>

                <div className="superadmin-properties-summary">
                    <span>Available</span>
                    <strong>{loading || error ? "—" : availableCount}</strong>
                </div>

                <div className="superadmin-properties-summary">
                    <span>Sold</span>
                    <strong>{loading || error ? "—" : soldCount}</strong>
                </div>

                <div className="superadmin-properties-summary">
                    <span>Rented</span>
                    <strong>{loading || error ? "—" : rentedCount}</strong>
                </div>
            </div>

            {/* Search and status filter */}
            <div className="superadmin-properties-toolbar">
                <input
                    type="search"
                    aria-label="Search properties"
                    placeholder="Search by property name, city or ID"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />

                <select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                >
                    <option value="ALL">All statuses</option>
                    <option value="AVAILABLE">Available</option>
                    <option value="SOLD">Sold</option>
                    <option value="RENTED">Rented</option>
                </select>
            </div>

            {/* Messages from the backend */}
            {notice && (
                <p className="superadmin-properties-notice" role="status">
                    {notice}
                </p>
            )}

            {loading && <p>Loading properties...</p>}

            {error && (
                <p className="superadmin-properties-error" role="alert">
                    {error}
                </p>
            )}

            {/* Property listing table */}
            {!loading && !error && (
                <div className="superadmin-properties-table-wrap">
                    <table className="superadmin-properties-table">
                        <thead>
                            <tr>
                                <th>Property ID</th>
                                <th>Property Name</th>
                                <th>City</th>
                                <th>Type</th>
                                <th>Price</th>
                                <th>Status</th>
                                <th>Assigned To</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredProperties.length === 0 ? (
                                <tr>
                                    <td colSpan={8}>No properties found.</td>
                                </tr>
                            ) : (
                                filteredProperties.map((property) => (
                                    <tr key={property.id}>
                                        <td>#{property.id}</td>
                                        <td>{property.propertyName ?? property.property_name ?? "—"}</td>
                                        <td>{property.city ?? "—"}</td>
                                        <td>{property.propertyType ?? property.property_type ?? "—"}</td>
                                        <td>
                                            {property.price != null
                                                ? `₹${Number(property.price).toLocaleString("en-IN")}`
                                                : "—"}
                                        </td>
                                        <td>{property.status ?? "—"}</td>
                                        <td className="superadmin-properties-assignee">
                                            {getAssignmentLabel(property)}
                                        </td>
                                        
                                            <td>
                                                <div className="superadmin-properties-actions">

                                                    {/* Open the property details popup. */}
                                                    <button
                                                        type="button"
                                                        className="superadmin-properties-view"
                                                        onClick={() => setViewProperty(property)}
                                                    >
                                                        View Details
                                                    </button>

                                                    {/* Keep the existing assignment functionality. */}
                                                    <button
                                                        type="button"
                                                        className="superadmin-properties-action"
                                                        onClick={() => openAssignment(property)}
                                                    >
                                                        Manage Assignment
                                                    </button>

                                                </div>
                                            </td>

                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Assign or reassign property popup */}
            {selectedProperty && (
                <div
                    className="superadmin-properties-modal-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeAssignment();
                        }
                    }}
                >
                    <div
                        className="superadmin-properties-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="property-assignment-title"
                    >
                        <div className="superadmin-properties-modal-head">
                            <div>
                                <h3 id="property-assignment-title">Manage Property Assignment</h3>
                                <p>
                                    #{selectedProperty.id} — {selectedProperty.propertyName ?? selectedProperty.property_name}
                                </p>
                            </div>

                            <button
                                type="button"
                                className="superadmin-properties-close"
                                aria-label="Close dialog"
                                disabled={saving}
                                onClick={closeAssignment}
                            >
                                ×
                            </button>
                        </div>

                        <p className="superadmin-properties-current">
                            Current assignment: <strong>{getAssignmentLabel(selectedProperty)}</strong>
                        </p>

                        <form onSubmit={saveAssignment}>
                            <label htmlFor="superadmin-property-assignee">
                                Manager or Agent
                            </label>

                            <select
                                id="superadmin-property-assignee"
                                value={selectedUserId}
                                onChange={(event) => setSelectedUserId(event.target.value)}
                                disabled={saving || assigneesLoading || Boolean(modalError && assignees.length === 0)}
                                required
                            >
                                <option value="">Select Manager or Agent</option>

                                {assignees.map((user) => (
                                    <option key={user.id} value={user.id}>
                                        {user.email} — {user.role}
                                    </option>
                                ))}
                            </select>

                            {assigneesLoading && <p>Loading Managers and Agents...</p>}

                            {!assigneesLoading && assignees.length === 0 && !modalError && (
                                <p>No Manager or Agent accounts found.</p>
                            )}

                            {modalError && (
                                <p className="superadmin-properties-error" role="alert">
                                    {modalError}
                                </p>
                            )}

                            <div className="superadmin-properties-modal-actions">
                                {hasCurrentAssignment && (
                                    <button
                                        type="button"
                                        className="superadmin-properties-remove"
                                        disabled={saving}
                                        onClick={removeAssignment}
                                    >
                                        Remove Assignment
                                    </button>
                                )}

                                <button
                                    type="button"
                                    className="superadmin-properties-cancel"
                                    disabled={saving}
                                    onClick={closeAssignment}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="superadmin-properties-save"
                                    disabled={saving || assigneesLoading || !selectedUserId}
                                >
                                    {saving ? "Saving..." : "Save Assignment"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}


{/* Property details popup */}
{viewProperty && (
    <div className="superadmin-properties-modal-backdrop">

        <div className="superadmin-properties-modal property-details-modal">

            <div className="superadmin-properties-modal-head">
                <div>
                    <h3>Property Details</h3>
                    <p>
                        #{viewProperty.id} — {viewProperty.propertyName}
                    </p>
                </div>

                <button
                    type="button"
                    className="superadmin-properties-close"
                    onClick={() => setViewProperty(null)}
                >
                    ×
                </button>
            </div>

            {/* Show the property image when available. */}
            {viewProperty.imageUrl && (
                <img
                    className="property-details-image"
                    src={viewProperty.imageUrl}
                    alt={viewProperty.propertyName}
                />
            )}

                <div className="property-details-grid">

                    <div><strong>Property Name:</strong> {viewProperty.propertyName}</div>
                    <div><strong>Property Type:</strong> {viewProperty.propertyType}</div>
                    <div><strong>Purpose:</strong> {viewProperty.intent || "N/A"}</div>
                    <div><strong>Status:</strong> {viewProperty.status}</div>

                    <div><strong>Price:</strong> ₹{Number(viewProperty.price).toLocaleString("en-IN")}</div>
                    <div><strong>Area:</strong> {viewProperty.areaSqFt ?? "N/A"} sq. ft.</div>

                    <div><strong>Bedrooms:</strong> {viewProperty.bedrooms ?? "N/A"}</div>
                    <div><strong>Bathrooms:</strong> {viewProperty.bathrooms ?? "N/A"}</div>

                    <div><strong>Balconies:</strong> {viewProperty.balconies ?? "N/A"}</div>
                    <div><strong>Parking Spaces:</strong> {viewProperty.parkingSpaces ?? "N/A"}</div>

                    <div><strong>Furnishing:</strong> {viewProperty.furnishing || "N/A"}</div>
                    <div><strong>Year Built:</strong> {viewProperty.yearBuilt ?? "N/A"}</div>

                    <div><strong>Floor Number:</strong> {viewProperty.floorNumber ?? "N/A"}</div>
                    <div><strong>Total Floors:</strong> {viewProperty.totalFloors ?? "N/A"}</div>

                    <div><strong>City:</strong> {viewProperty.city}</div>
                    <div><strong>State:</strong> {viewProperty.state}</div>

                    <div className="property-details-full">
                        <strong>Address:</strong> {viewProperty.address}
                    </div>

                    <div className="property-details-full">
                        <strong>Amenities:</strong> {viewProperty.amenities || "N/A"}
                    </div>

                    <div>
                        <strong>Verification:</strong>{" "}
                        {viewProperty.verified ? "Verified" : "Not Verified"}
                    </div>

                    <div>
                        <strong>Assigned To:</strong>{" "}
                        {viewProperty.assignedUserEmail || "Not assigned"}
                    </div>

                </div>

                    {/* Display flats only for apartment properties. */}
                    {viewProperty.propertyType?.toLowerCase() === "apartment" && (
                        <div className="property-units-section">

                            <div className="property-units-heading">
                                <h3>Apartment Flats</h3>

                                <button
                                    type="button"
                                    className="superadmin-properties-action"
                                    onClick={togglePropertyUnits}
                                >
                                    {showUnits ? "Hide Flats" : "Show All Flats"}
                                </button>
                            </div>

                            {showUnits && (
                                <>
                                    {/* Show loading and error messages. */}
                                    {unitsLoading && <p>Loading flats...</p>}

                                    {unitsError && (
                                        <p className="superadmin-properties-error">
                                            {unitsError}
                                        </p>
                                    )}

                                    {!unitsLoading && !unitsError && (
                                        <>
                                            <div className="property-units-summary">
                                                <span>Total Flats: {propertyUnits.length}</span>

                                                <span>
                                                    Available: {
                                                        propertyUnits.filter(
                                                            unit => unit.status?.toUpperCase() === "AVAILABLE"
                                                        ).length
                                                    }
                                                </span>

                                                <span>
                                                    Sold: {
                                                        propertyUnits.filter(
                                                            unit => unit.status?.toUpperCase() === "SOLD"
                                                        ).length
                                                    }
                                                </span>

                                                <span>
                                                    Rented: {
                                                        propertyUnits.filter(
                                                            unit => unit.status?.toUpperCase() === "RENTED"
                                                        ).length
                                                    }
                                                </span>
                                            </div>

                                            {propertyUnits.length === 0 ? (
                                                <p>No flats have been added to this property.</p>
                                            ) : (
                                                <div className="property-units-table-wrap">
                                                    <table className="property-units-table">
                                                        <thead>
                                                            <tr>
                                                                <th>Flat Number</th>
                                                                <th>Purpose</th>
                                                                <th>Price</th>
                                                                <th>Status</th>
                                                            </tr>
                                                        </thead>

                                                        <tbody>
                                                            {propertyUnits.map(unit => (
                                                                <tr key={unit.id}>
                                                                    <td>{unit.unitNumber}</td>
                                                                    <td>{unit.purpose}</td>
                                                                    <td>
                                                                        ₹{Number(unit.price).toLocaleString("en-IN")}
                                                                    </td>
                                                                    <td>{unit.status}</td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </>
                            )}
                        </div>
                    )}


                <div className="superadmin-properties-modal-actions">

                    {/* Property editing will be implemented in a later step. */}
                    <button
                        type="button"
                        className="superadmin-properties-view"
                        disabled
                        title="Property editing will be available in a future update."
                    >
                        Edit Property
                    </button>

                    <button
                        type="button"
                        className="superadmin-properties-cancel"
                        onClick={() => setViewProperty(null)}
                    >
                        Close
                    </button>
                </div>

            </div>
        </div>
    )}


        </section>
    );
}

export default Properties;
