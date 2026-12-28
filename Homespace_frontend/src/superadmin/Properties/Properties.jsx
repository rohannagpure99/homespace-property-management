import PropertyOversight from "./PropertyOversight";
import PropertyEditor from "./PropertyEditor";
import PropertyUnits from "../../manager/PropertyUnits";
import { getPropertyImage } from "../../utils/propertyImages";
import { Grid2X2, List, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import "./Properties.css";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8080";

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

function Properties({ manager = false, initialPropertyId, onInitialPropertyOpened }) {
    // Property list, search, and status filter.
    const [properties, setProperties] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [assignmentFilters, setAssignmentFilters] = useState({});
    const [layout, setLayout] = useState("list");
    const [sort, setSort] = useState("");
    const [editor, setEditor] = useState(null);
    const [unitProperty, setUnitProperty] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [mutationError, setMutationError] = useState("");

    const agentEmail = (property) => property.assignedUserRole === "AGENT" ? property.assignedUserEmail : "";
    const [statusFilter, setStatusFilter] = useState("ALL");

    // Manage the property assignment popup.
    const [selectedProperty, setSelectedProperty] = useState(null);
    const [assignees, setAssignees] = useState([]);
    const [selectedUserId, setSelectedUserId] = useState("");
    const [assigneesLoading, setAssigneesLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [modalError, setModalError] = useState("");
    const [notice, setNotice] = useState("");

    const [selectedId, selectProperty] = useState(initialPropertyId);
    const viewProperty = properties.find(row => row.id === selectedId);
    function setViewProperty(property) {
        selectProperty(property?.id);
    }
    useEffect(() => {
        if (initialPropertyId && viewProperty) onInitialPropertyOpened?.();
    }, [initialPropertyId, onInitialPropertyOpened, viewProperty]);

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

        const assignmentPath = manager ? "/property-assignments/managed" : "/users/property-assignments";
        const assignments = await fetch(`${API_BASE}/api${assignmentPath}`, { headers: getHeaders(), signal });
        if (!assignments.ok) throw new Error(await getErrorMessage(assignments));
        const byProperty = new Map((await assignments.json()).map(item => [item.propertyId, item]));
        return data.map(property => ({ ...property, ...byProperty.get(property.id), canManage: !manager || byProperty.has(property.id) }));
    }, [manager]);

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

        window.addEventListener("focus", fetchProperties);
        return () => {
            controller.abort();
            window.removeEventListener("focus", fetchProperties);
        };
    }, [loadProperties]);

    const propertyRequest = useCallback(async (path, options = {}) => {
        const url = path.startsWith(API_BASE + "/api/") ? path : API_BASE + "/api" + path;
        const response = await fetch(url, { ...options, headers: getHeaders(Boolean(options.body)) });
        if (!response.ok) throw new Error(await getErrorMessage(response));
        return response.status === 204 ? null : response.json();
    }, []);

    async function refreshAfterChange() {
        try {
            setProperties(await loadProperties());
            setMutationError("");
        } catch (err) {
            setMutationError("The property list could not be refreshed: " + err.message);
        }
    }

    async function deleteProperty(property) {
        if (deleting !== null || !window.confirm("Delete " + property.propertyName + "?")) return;
        setDeleting(property.id);
        setMutationError("");
        setNotice("");
        try {
            await propertyRequest("/properties/" + property.id, { method: "DELETE" });
            setProperties((current) => current.filter((row) => row.id !== property.id));
            setNotice("Property deleted.");
        } catch (err) {
            setMutationError(err.message);
        } finally {
            setDeleting(null);
        }
    }

    function resetFilters() {
        setSearch("");
        setStatusFilter("ALL");
        setAssignmentFilters({});
        setSort("");
    }

    // Open the assignment popup and load Managers and Agents.
    async function openAssignment(property) {
        setSelectedProperty(property);
        setSelectedUserId("");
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
            const current = data.find(user => String(user.id) === String(getAssignedUserId(property)));
            setSelectedUserId(current ? String(current.id) : "");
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
                              responsibleManagerEmail: saved.responsibleManagerEmail,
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
            (!manager && [property.address, property.state, property.locality]
                .some((value) => String(value ?? "").toLowerCase().includes(searchText))) ||
            String(property.id).includes(searchText);

        const matchesStatus = statusFilter === "ALL" || status === statusFilter;

        const matchesAssignment = manager || (!assignmentFilters.city || property.city === assignmentFilters.city)
            && (!assignmentFilters.manager || property.responsibleManagerEmail === assignmentFilters.manager)
            && (!assignmentFilters.agent || (assignmentFilters.agent === "__none__" ? !agentEmail(property) : agentEmail(property) === assignmentFilters.agent));
        const purpose = String(property.intent ?? "").trim().toUpperCase();
        const category = assignmentFilters.category;
        const matchesCategory = !category || (category === "COMMERCIAL"
            ? ["BUY_COMMERCIAL", "LEASE_COMMERCIAL"].includes(purpose)
            : category === purpose && (!["BUY_HOME", "RENT_HOME"].includes(category)
                || String(property.propertyType ?? "").toLowerCase().includes("apartment")));
        const matchesPropertyFilters = manager || (matchesCategory
            && (!assignmentFilters.type || property.propertyType === assignmentFilters.type)
            && (!assignmentFilters.state || property.state === assignmentFilters.state));
        return matchesSearch && matchesStatus && matchesAssignment && matchesPropertyFilters;
    }).sort((first, second) => {
        if (manager || !sort) return 0;
        if (sort === "price-low") return Number(first.price) - Number(second.price);
        if (sort === "price-high") return Number(second.price) - Number(first.price);
        const byName = (first.propertyName || "").localeCompare(second.propertyName || "");
        return sort === "name-desc" ? -byName : byName;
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
        if (manager && !property.canManage) return "Outside your team";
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


    function propertyActions(property) {
        return (
            <div className="superadmin-properties-actions">
                <button type="button" className="superadmin-properties-view" onClick={() => setViewProperty(property)}>View Details</button>
                <button type="button" className="superadmin-properties-action admin-assignment-button" disabled={!property.canManage}
                    title={property.canManage ? undefined : "Only the responsible team can change this assignment"}
                    onClick={() => openAssignment(property)}>Manage Assignment</button>
                {!manager && <>
                    <button type="button" className="superadmin-properties-view" onClick={() => setEditor({ property })}>Edit</button>
                    <button type="button" className="superadmin-properties-remove" disabled={deleting !== null}
                        onClick={() => deleteProperty(property)}>{deleting === property.id ? "Deleting…" : "Delete"}</button>
                </>}
            </div>
        );
    }

    if (unitProperty) {
        return (
            <section className="superadmin-panel">
                <PropertyUnits property={unitProperty} API={API_BASE + "/api"} request={propertyRequest}
                    onClose={() => { setUnitProperty(null); refreshAfterChange(); }} />
            </section>
        );
    }

    return (
        <section className={"superadmin-panel superadmin-properties" + (manager ? "" : " admin-property-catalogue")}>
            {/* Page heading */}
            <div className="superadmin-properties-header">
                <div>
                    <h2>{manager ? "Team Property Assignments" : "Properties Management"}</h2>
                    <p>{manager ? "Browse all properties and assign team agents to the properties you manage." : "View listings and assign properties to Managers or Agents."}</p>
                </div>
            </div>

            {/* Property summary cards */}
            {!manager && <div className="admin-property-create">
                <button type="button" className="superadmin-properties-action" onClick={() => setEditor({ property: null })}>+ Add Property</button>
            </div>}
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

            {!manager && <div className="admin-property-filters">
                {[
                    ["category", "Category", ["BUY_HOME", "RENT_HOME", "BUY_LAND", "PG_COLIVING", "COMMERCIAL"]],
                    ["type", "Type", properties.map((property) => property.propertyType)],
                    ["state", "State", properties.map((property) => property.state)],
                    ["city", "City", properties.filter((property) => !assignmentFilters.state || property.state === assignmentFilters.state)
                        .map((property) => property.city)],
                    ["manager", "Responsible Manager", properties.map((property) => property.responsibleManagerEmail)],
                    ["agent", "Assigned Agent", properties.map(agentEmail)],
                ].map(([field, label, values]) => (
                    <label key={field}><span>{label}</span>
                        <select className="form-select" value={assignmentFilters[field] || ""}
                            onChange={(event) => setAssignmentFilters({ ...assignmentFilters,
                                ...(field === "state" ? { city: "" } : {}), [field]: event.target.value })}>
                            <option value="">All {field === "city" ? "cities" : field === "category" ? "categories" : field + "s"}</option>
                            {field === "agent" && <option value="__none__">No assigned agent</option>}
                            {[...new Set(values.filter(Boolean))].sort().map((value) => <option key={value} value={value}>
                                {field === "category" ? value.replaceAll("_", " ").toLowerCase()
                                    .replace(/^./, (letter) => letter.toUpperCase()) : value}
                            </option>)}
                        </select>
                    </label>
                ))}
            </div>}

            {!manager && <div className="admin-property-results">
                <strong aria-live="polite">{filteredProperties.length} of {properties.length} properties</strong>
                <div className="admin-property-view-controls">
                    <select className="form-select" aria-label="Sort properties" value={sort} onChange={(event) => setSort(event.target.value)}>
                        <option value="">Default order</option><option value="name-asc">Name A–Z</option>
                        <option value="name-desc">Name Z–A</option><option value="price-low">Price low to high</option>
                        <option value="price-high">Price high to low</option>
                    </select>
                    <button type="button" className="superadmin-properties-view" onClick={resetFilters} title="Reset filters" aria-label="Reset filters"><RotateCcw size={16} /></button>
                    <div className="admin-property-view-toggle" role="group" aria-label="Property layout">
                        <button type="button" aria-pressed={layout === "list"} aria-label="List view" onClick={() => setLayout("list")}><List size={18} /></button>
                        <button type="button" aria-pressed={layout === "grid"} aria-label="Grid view" onClick={() => setLayout("grid")}><Grid2X2 size={18} /></button>
                    </div>
                </div>
            </div>}

            {/* Messages from the backend */}
            {notice && (
                <p className="superadmin-properties-notice" role="status">
                    {notice}
                </p>
            )}

            {mutationError && <p className="superadmin-properties-error" role="alert">{mutationError}</p>}
            {loading && <p>Loading properties...</p>}

            {error && (
                <p className="superadmin-properties-error" role="alert">
                    {error}
                </p>
            )}

            {/* Property listing table */}
            {!loading && !error && (
                <div className="superadmin-properties-table-wrap" hidden={!manager && layout === "grid"}>
                    <table className="superadmin-properties-table">
                        <thead>
                            <tr>
                                {!manager && <th>Image</th>}
                                <th>Property ID</th>
                                <th>Property Name</th>
                                <th>{manager ? "City" : "Address"}</th>
                                <th>Type</th>
                                <th>Price</th>
                                <th>Status</th>
                                {!manager && <th>Responsible Manager</th>}
                                <th>{manager ? "Assigned To" : "Assigned Agent"}</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredProperties.length === 0 ? (
                                <tr>
                                    <td colSpan={manager ? 8 : 10}>No properties found.</td>
                                </tr>
                            ) : (
                                filteredProperties.map((property) => (
                                    <tr key={property.id}>
                                        {!manager && <td><img className="admin-property-thumb" src={getPropertyImage(property)} alt="" loading="lazy" /></td>}
                                        <td>#{property.id}</td>
                                        <td>{property.propertyName ?? property.property_name ?? "—"}</td>
                                        <td>{manager ? property.city ?? "—" : [property.address, property.city].filter(Boolean).join(", ") || "—"}</td>
                                        <td>{property.propertyType ?? property.property_type ?? "—"}
                                            {!manager && property.totalUnits != null && <small className="d-block">{property.totalUnits} units</small>}
                                        </td>
                                        <td>
                                            {property.price != null
                                                ? `₹${Number(property.price).toLocaleString("en-IN")}`
                                                : "—"}
                                        </td>
                                        <td>{property.status ?? "—"}</td>
                                        {!manager && <td>{property.responsibleManagerEmail || "Unassigned"}</td>}
                                        <td className="superadmin-properties-assignee">
                                            {manager ? getAssignmentLabel(property) : agentEmail(property) || "Unassigned"}
                                        </td>
                                        
                                        <td>{propertyActions(property)}</td>

                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {!manager && layout === "grid" && !loading && !error && (
                filteredProperties.length ? <div className="admin-property-grid">
                    {filteredProperties.map((property) => (
                        <article key={property.id} className="admin-property-card">
                            <img src={getPropertyImage(property)} alt="" loading="lazy" />
                            <div className="admin-property-card-body">
                                <div className="admin-property-card-heading">
                                    <h3>{property.propertyName}</h3><span>{property.status}</span>
                                </div>
                                <p>{[property.locality, property.city, property.state].filter(Boolean).join(", ")}</p>
                                <p className="admin-property-card-meta">{property.propertyType}
                                    {property.totalUnits != null && " · " + property.totalUnits + " units"}
                                    {property.price != null && " · ₹" + Number(property.price).toLocaleString("en-IN")}
                                </p>
                                <dl><dt>Responsible Manager</dt><dd>{property.responsibleManagerEmail || "Unassigned"}</dd>
                                    <dt>Assigned Agent</dt><dd>{agentEmail(property) || "Unassigned"}</dd></dl>
                                {propertyActions(property)}
                            </div>
                        </article>
                    ))}
                </div> : <p>No properties found.</p>
            )}
            {editor && <PropertyEditor property={editor.property} request={propertyRequest}
                onClose={() => setEditor(null)} onSaved={(saved) => {
                    setProperties((current) => editor.property
                        ? current.map((property) => property.id === saved.id ? { ...property, ...saved } : property)
                        : [{ ...saved, canManage: true }, ...current]);
                    setNotice(editor.property ? "Property updated." : "Property added.");
                    setEditor(null);
                    refreshAfterChange();
                }} />}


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
                                {manager ? "Team agent" : "Manager or agent"}
                            </label>

                            <select
                                id="superadmin-property-assignee"
                                value={selectedUserId}
                                onChange={(event) => setSelectedUserId(event.target.value)}
                                disabled={saving || assigneesLoading || assignees.length === 0}
                                required
                            >
                                <option value="">{assigneesLoading ? "Loading accounts…" : !assignees.length ? "No eligible accounts" : manager ? "Select a team agent" : "Select a manager or agent"}</option>

                                {assignees.map((user) => (
                                    <option key={user.id} value={user.id}>
                                        {user.email} — {user.role}
                                    </option>
                                ))}
                            </select>

                            {assigneesLoading && <p>Loading eligible accounts…</p>}

                            {!assigneesLoading && assignees.length === 0 && !modalError && (
                                <p>{manager ? "No agents are linked to your team. A Super Admin can link an agent to your account in User Management, or create a team agent there." : "Create a manager or agent in User Management first."}</p>
                            )}

                            {modalError && (
                                <p className="superadmin-properties-error" role="alert">
                                    {modalError}
                                </p>
                            )}

                            <div className="superadmin-properties-modal-actions">
                                {hasCurrentAssignment && (!manager || selectedProperty.assignedUserRole === "AGENT") && (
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
                                    disabled={saving || assigneesLoading || !assignees.some(user => String(user.id) === selectedUserId)}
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

                    {!manager && <PropertyOversight key={viewProperty.id} propertyId={viewProperty.id} />}
                    {!manager && viewProperty.propertyType?.toLowerCase().includes("apartment") && (
                        <button type="button" className="superadmin-properties-view mt-3" onClick={() => {
                            setUnitProperty(viewProperty);
                            setViewProperty(null);
                        }}>Manage Units</button>
                    )}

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
