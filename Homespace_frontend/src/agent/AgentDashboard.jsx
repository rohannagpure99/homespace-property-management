import CompanySummary from "../company/CompanySummary";
import TeamBusiness from "../superadmin/TeamBusiness";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
    LayoutDashboard,
    Building2,
    Users,
    CalendarDays,
    UserRound,
    LogOut,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Pencil,
    Settings,
    House,
    CircleCheck,
    BadgeCheck,
    Search,
    MapPin,
    RotateCcw,
    ArrowRight,
    Menu,
    X,
    ShieldCheck,
    ChartNoAxesCombined,
    Eye, List, LayoutGrid, SlidersHorizontal, KeyRound, ClipboardList
} from "lucide-react";

import MyLeads from "./MyLeads";
import MySiteVisits from "./MySiteVisits";
// Reuse the Manager Settings page for Agent accounts.
import SettingsPage from "../manager/Settings";
import Reports from "../manager/Reports";
import "./AgentDashboard.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:8080";

export default function AgentDashboard() {

    const navigate = useNavigate();

    // Sidebar and page controls
    const [activePage, setActivePage] = useState("overview");
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);

    // Dashboard data
    const [stats, setStats] = useState(null);
    const [properties, setProperties] = useState([]);

    // All public platform listings, separate from assigned properties.
    const [allProperties, setAllProperties] = useState([]);
    const [allPropertiesLoading, setAllPropertiesLoading] = useState(false);
    const [allPropertiesError, setAllPropertiesError] = useState("");

    // All Properties controls and property action dialogs.
    const [catalogueSearch, setCatalogueSearch] = useState("");
    const [catalogueType, setCatalogueType] = useState("");
    const [catalogueCategory, setCatalogueCategory] = useState("ALL");
    const [catalogueState, setCatalogueState] = useState("");
    const [catalogueCity, setCatalogueCity] = useState("");
    const [catalogueStatus, setCatalogueStatus] = useState("");
    const [catalogueSort, setCatalogueSort] = useState("default");
    const [catalogueView, setCatalogueView] = useState("list");
    const [selectedCatalogueProperty, setSelectedCatalogueProperty] = useState(null);
    const [catalogueDialog, setCatalogueDialog] = useState("");

    // Assignment request data and API status.
    const [assignmentRequests, setAssignmentRequests] = useState([]);
    const [requestsLoading, setRequestsLoading] = useState(true);
    const [requestsError, setRequestsError] = useState("");
    const [requestSubmitting, setRequestSubmitting] = useState(false);
    const [requestError, setRequestError] = useState("");
    const [requestSuccess, setRequestSuccess] = useState("");
    const [refreshVersion, setRefreshVersion] = useState(0);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Property filters
    const [selectedState, setSelectedState] = useState("");
    const [selectedCity, setSelectedCity] = useState("");
    const [searchText, setSearchText] = useState("");

    const agentEmail = localStorage.getItem("email") || "";

    // Sidebar menu
    // Business access follows branch membership.
    const menuItems = [
        {
            id: "overview",
            name: "Overview",
            icon: LayoutDashboard
        },
        {
            id: "business", name: "Business", icon: ClipboardList },
        {   id: "properties",
            name: "Assigned Properties",
            icon: Building2
        },
        {
            id: "all-properties",
            name: "All Properties",
            icon: House
        },
        {
            id: "my-requests",
            name: "My Assignment Requests",
            icon: ClipboardList
        },
        {
            id: "leads",
            name: "My Leads",
            icon: Users
        },
        {
            id: "visits",
            name: "My Site Visits",
            icon: CalendarDays
        },
        {
            id: "profile",
            name: "My Profile",
            icon: UserRound
        },
        {
            id: "reports",
            name: "My Reports",
            icon: ChartNoAxesCombined
        },
        {
            id: "settings",
            name: "Settings",
            icon: Settings
        }
    ];

    // Load dashboard data for the logged-in Agent
    useEffect(() => {

        const controller = new AbortController();

        async function loadAgentData() {

            const token = localStorage.getItem("token");

            if (!token) {
                setError("Please log in to continue.");
                setLoading(false);
                return;
            }

            try {

                setLoading(true);
                setError("");

                const headers = {
                    Authorization: `Bearer ${token}`
                };

                const [dashboardResponse, propertyResponse] =
                    await Promise.all([
                        fetch(`${API_URL}/api/agent/dashboard`, {
                            headers,
                            signal: controller.signal
                        }),

                        fetch(`${API_URL}/api/agent/properties`, {
                            headers,
                            signal: controller.signal
                        })
                    ]);

                if (!dashboardResponse.ok || !propertyResponse.ok) {

                    if (
                        dashboardResponse.status === 401 ||
                        propertyResponse.status === 401
                    ) {
                        throw new Error(
                            "Your session has expired. Please log in again."
                        );
                    }

                    if (
                        dashboardResponse.status === 403 ||
                        propertyResponse.status === 403
                    ) {
                        throw new Error(
                            "You do not have permission to access Agent data."
                        );
                    }

                    throw new Error("Unable to load Agent Dashboard.");
                }

                const dashboardData = await dashboardResponse.json();
                const propertyData = await propertyResponse.json();

                if (!controller.signal.aborted) {

                    setStats(dashboardData);

                    setProperties(
                        Array.isArray(propertyData)
                            ? propertyData
                            : []
                    );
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
        }

        loadAgentData();

        return () => controller.abort();

    }, [activePage, refreshVersion]);

    

    // Load the full property catalogue only when the Agent opens All Properties.
    // The backend must independently enforce read-only Agent permissions.
    useEffect(() => {
        if (activePage !== "all-properties") return;

        const controller = new AbortController();

        async function loadAllProperties() {
            setAllPropertiesLoading(true);
            setAllPropertiesError("");

            try {
                const token = localStorage.getItem("token");
                const response = await fetch(`${API_URL}/api/properties`, {
                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                    signal: controller.signal
                });

                if (!response.ok) {
                    throw new Error(
                        response.status === 403
                            ? "You do not have permission to view all properties."
                            : "Unable to load all properties."
                    );
                }

                const data = await response.json();
                if (!controller.signal.aborted) {
                    // Supports either an array or a Spring Page response.
                    setAllProperties(
                        Array.isArray(data) ? data :
                        Array.isArray(data.content) ? data.content : []
                    );
                }
            } catch (err) {
                if (err.name !== "AbortError" && !controller.signal.aborted) {
                    setAllPropertiesError(err.message);
                }
            } finally {
                if (!controller.signal.aborted) setAllPropertiesLoading(false);
            }
        }

        loadAllProperties();

        return () => controller.abort();
    }, [activePage]);

    // Load assignment requests belonging to the logged-in Agent.
useEffect(() => {

    if (
        activePage !== "all-properties" &&
        activePage !== "my-requests"
    ) {
        return;
    }

    const controller = new AbortController();

    async function loadAssignmentRequests() {

        try {

            setRequestsLoading(true);
            setRequestsError("");

            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error("Please log in again.");
            }

            const response = await fetch(
                `${API_URL}/api/assignment-requests/my`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    signal: controller.signal
                }
            );

            if (!response.ok) {
                throw new Error(
                    "Unable to load assignment requests."
                );
            }

            const data = await response.json();

            if (!controller.signal.aborted) {
                setAssignmentRequests(
                    Array.isArray(data) ? data : []
                );
            }

        } catch (err) {

            if (
                err.name !== "AbortError" &&
                !controller.signal.aborted
            ) {
                setRequestsError(err.message);
            }

        } finally {

            if (!controller.signal.aborted) {
                setRequestsLoading(false);
            }
        }
    }

    // Load requests when the page opens.
    const initialLoad = setTimeout(
        loadAssignmentRequests,
        0
    );

    return () => {
        clearTimeout(initialLoad);
        controller.abort();
    };

    }, [activePage, refreshVersion]);
    // Change sidebar page
    function openPage(page) {
        setActivePage(page);
        setProfileOpen(false);
        setMobileMenuOpen(false);
    }

    // Expand or reduce sidebar
    function toggleSidebar() {
        setSidebarCollapsed(!sidebarCollapsed);
    }

    // Logout
    function handleLogout() {

        localStorage.removeItem("token");
        localStorage.removeItem("role");
        localStorage.removeItem("email");

        navigate("/login", { replace: true });
    }

    // Dashboard statistics
    const totalAssigned = stats?.totalAssignedProperties ?? 0;
    const available = stats?.availableProperties ?? 0;
    const rented = stats?.rentedProperties ?? 0;
    const sold = stats?.soldProperties ?? 0;

    const statistics = [
        {
            title: "Assigned Properties",
            value: totalAssigned,
            icon: Building2,
            description: "Assigned to your account"
        },
        {
            title: "Available Properties",
            value: available,
            icon: House,
            description: "Available assigned listings"
        },
        {
            title: "Rented Properties",
            value: rented,
            icon: CircleCheck,
            description: "Rented assigned listings"
        },
        {
            title: "Sold Properties",
            value: sold,
            icon: BadgeCheck,
            description: "Sold assigned listings"
        }
    ];

    // State options from assigned properties only
    const states = [...new Set(
        properties
            .map(property => property.state)
            .filter(Boolean)
    )].sort();

    // City options depend on the selected state
    const cities = [...new Set(
        properties
            .filter(property =>
                !selectedState || property.state === selectedState
            )
            .map(property => property.city)
            .filter(Boolean)
    )].sort();

    // Filter only authorized assigned properties
    const filteredProperties = properties.filter(property => {

        const matchesState =
            !selectedState || property.state === selectedState;

        const matchesCity =
            !selectedCity || property.city === selectedCity;

        const keyword = searchText.toLowerCase().trim();

        const matchesSearch =
            !keyword ||
            (property.propertyName || "").toLowerCase().includes(keyword) ||
            (property.propertyType || "").toLowerCase().includes(keyword) ||
            (property.city || "").toLowerCase().includes(keyword);

        return matchesState && matchesCity && matchesSearch;
    });

    // Search and sort the full catalogue without affecting assigned properties.
    const catalogueTypes = [...new Set(allProperties.map(p => p.propertyType).filter(Boolean))].sort();
    const catalogueStatuses = [...new Set(allProperties.map(p => p.status).filter(Boolean))].sort();
    const catalogueStates = [...new Set(allProperties.map(p => p.state).filter(Boolean))].sort();
    const catalogueCities = [...new Set(allProperties
        .filter(p => !catalogueState || p.state === catalogueState)
        .map(p => p.city).filter(Boolean))].sort();

    function resetCatalogueFilters() {
        setCatalogueSearch("");
        setCatalogueCategory("ALL");
        setCatalogueType("");
        setCatalogueState("");
        setCatalogueCity("");
        setCatalogueStatus("");
        setCatalogueSort("default");
    }

    const visibleCatalogue = allProperties.filter(property => {
        const search = catalogueSearch.trim().toLowerCase();
        const text = [property.propertyName, property.address, property.city, property.state]
            .filter(Boolean).join(" ").toLowerCase();
        return (!search || text.includes(search)) &&
            (!catalogueType || property.propertyType === catalogueType) &&
            (!catalogueStatus || property.status === catalogueStatus) &&
            (!catalogueState || property.state === catalogueState) &&
            (!catalogueCity || property.city === catalogueCity) &&
            matchesCatalogueCategory(property, catalogueCategory);
    }).sort((a, b) => {
        const nameA = a.propertyName || "";
        const nameB = b.propertyName || "";
        if (catalogueSort === "az") return nameA.localeCompare(nameB);
        if (catalogueSort === "za") return nameB.localeCompare(nameA);
        if (catalogueSort === "priceLow") return Number(a.price || 0) - Number(b.price || 0);
        if (catalogueSort === "priceHigh") return Number(b.price || 0) - Number(a.price || 0);
        return 0;
    });

   // Open the selected property dialog.
function openCatalogueDialog(property, action) {

    setRequestError("");
    setRequestSuccess("");
    setSelectedCatalogueProperty(property);
    setCatalogueDialog(action);
}

// Close the property dialog.
function closeCatalogueDialog() {

    // Prevent closing while a request is being submitted.
    if (requestSubmitting) return;

    setSelectedCatalogueProperty(null);
    setCatalogueDialog("");
    setRequestError("");
}

// Submit a property assignment request to the backend.
async function submitAssignmentRequest() {

    if (!selectedCatalogueProperty || requestSubmitting) {
        return;
    }

    try {

        setRequestSubmitting(true);
        setRequestError("");
        setRequestSuccess("");

        const token = localStorage.getItem("token");

        if (!token) {
            throw new Error("Please log in again.");
        }

        const response = await fetch(
            `${API_URL}/api/assignment-requests`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },

                body: JSON.stringify({
                    propertyId: selectedCatalogueProperty.id
                })
            }
        );

        const data = await response.json().catch(() => null);

        if (!response.ok) {

            if (response.status === 409) {
                throw new Error(
                    data?.message ||
                    "A request is already pending or this property is already assigned."
                );
            }

            if (response.status === 401) {
                throw new Error(
                    "Your session has expired. Please log in again."
                );
            }

            if (response.status === 403) {
                throw new Error(
                    "You do not have permission to submit this request."
                );
            }

            throw new Error(
                data?.message ||
                "Unable to submit assignment request."
            );
        }

        // Add the newly created request to the local list.
        if (data?.id != null) {

            setAssignmentRequests(previousRequests => [
                data,
                ...previousRequests.filter(
                    request => request.id !== data.id
                )
            ]);
        }

        // Display confirmation after successful submission.
        setRequestSuccess(
            "Assignment request submitted successfully."
        );

        setSelectedCatalogueProperty(null);
        setCatalogueDialog("");

        // Refresh assignment requests and dashboard data.
        setRefreshVersion(previous => previous + 1);

    } catch (err) {

        setRequestError(err.message);

    } finally {

        setRequestSubmitting(false);
    }
        }

        // Check whether the property already has a pending request.
        function hasPendingRequest(propertyId) {

            return assignmentRequests.some(request =>
                String(request.propertyId) === String(propertyId) &&
                request.status === "PENDING"
            );
        }

        // Check whether the property is already assigned to this Agent.
        function isAssignedProperty(propertyId) {

            return properties.some(property =>
                String(property.id) === String(propertyId)
            );
        }

    function clearFilters() {
        setSelectedState("");
        setSelectedCity("");
        setSearchText("");
    }

    const pageTitle =
        activePage === "overview"
            ? "Agent Dashboard"
            : menuItems.find(item => item.id === activePage)?.name;

    return (
        <div className={`agent-layout ${
            sidebarCollapsed ? "agent-is-collapsed" : ""
        }`}>

            {/* Mobile overlay */}
            {mobileMenuOpen && (
                <button
                    type="button"
                    className="agent-mobile-backdrop"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close menu"
                />
            )}

            {/* Sidebar */}
            <aside className={`agent-sidebar ${
                mobileMenuOpen ? "agent-mobile-open" : ""
            }`}>

                <div className="agent-brand-row">

                    <img
                        src="/images/logo.png"
                        alt="HomeSpace"
                        className="agent-brand-logo"
                    />

                    <button
                        type="button"
                        className="agent-sidebar-toggle"
                        onClick={toggleSidebar}
                        title={
                            sidebarCollapsed
                                ? "Expand menu"
                                : "Reduce menu"
                        }
                    >
                        {sidebarCollapsed
                            ? <ChevronRight size={18} />
                            : <ChevronLeft size={18} />}
                    </button>

                </div>

                {!sidebarCollapsed && (
                    <div className="agent-sidebar-heading">
                        AGENT PORTAL
                    </div>
                )}

                <nav className="agent-navigation">

                    {menuItems.map(item => {

                        const Icon = item.icon;

                        return (
                            <button
                                key={item.id}
                                type="button"
                                title={item.name}
                                className={`agent-nav-item ${
                                    activePage === item.id ? "active" : ""
                                }`}
                                onClick={() => openPage(item.id)}
                            >
                                <Icon size={20} />
                                <span>{item.name}</span>
                            </button>
                        );
                    })}

                </nav>

            </aside>

            {/* Main dashboard */}
            <main className="agent-main">

                <header className="agent-header">

                    <div className="agent-header-left">

                        <button
                            type="button"
                            className="agent-mobile-toggle"
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        >
                            {mobileMenuOpen ? <X /> : <Menu />}
                        </button>

                        <div>
                            <h1>{pageTitle}</h1>
                            <p>
                                Manage your HomeSpace properties and clients
                            </p>
                        </div>

                    </div>

                    <div className="agent-header-actions">

                        <span className="agent-role-badge">
                            AGENT
                        </span>

                        <div className="agent-profile-wrapper">

                            <button
                                type="button"
                                className="agent-profile-trigger"
                                onClick={() => setProfileOpen(!profileOpen)}
                            >
                                <span className="agent-avatar">A</span>
                                <ChevronDown size={16} />
                            </button>

                            {profileOpen && (

                                <div className="agent-profile-dropdown">

                                    <div className="agent-dropdown-user">
                                        <span className="agent-avatar">A</span>

                                        <div>
                                            <strong>Agent</strong>
                                            <small>{agentEmail}</small>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => openPage("profile")}
                                    >
                                        <UserRound size={18} />
                                        View Profile
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => openPage("profile")}
                                    >
                                        <Pencil size={18} />
                                        Edit Profile
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => openPage("settings")}
                                    >
                                        <Settings size={18} />
                                        Account Settings
                                    </button>

                                    <div className="agent-dropdown-divider" />

                                    <button
                                        type="button"
                                        className="agent-dropdown-logout"
                                        onClick={handleLogout}
                                    >
                                        <LogOut size={18} />
                                        Logout
                                    </button>

                                </div>
                            )}

                        </div>
                    </div>
                </header>
                {/* Assignment request confirmation message. */}
                {requestSuccess && (

                    <div className="agent-request-success" role="status">

                        <CircleCheck size={20} />

                        <span>{requestSuccess}</span>

                        <button
                            type="button"
                            aria-label="Dismiss message"
                            onClick={() => setRequestSuccess("")}
                        >
                            <X size={18} />
                        </button>

                    </div>

                )}

                {/* Overview */}
                {activePage === "overview" && (

                    <div>
                        <div className="agent-section-intro">
                            <span>AGENT ANALYTICS</span>
                            <h2>Property Overview</h2>
                            <p>
                                Monitor properties assigned to your account.
                            </p>
                        </div>

                        {loading && (
                            <div className="agent-message">
                                Loading dashboard...
                            </div>
                        )}

                        {error && (
                            <div className="agent-error">
                                {error}
                            </div>
                        )}

                        {!loading && !error && (
                            <>

                                <div className="agent-stats-grid">

                                    {statistics.map(card => {

                                        const Icon = card.icon;

                                        return (
                                            <div
                                                className="agent-stat-card"
                                                key={card.title}
                                            >
                                                <div className="agent-stat-top">
                                                    <span>{card.title}</span>

                                                    <div className="agent-stat-icon">
                                                        <Icon size={22} />
                                                    </div>
                                                </div>

                                                <strong className="agent-stat-number">
                                                    {card.value}
                                                </strong>

                                                <small>{card.description}</small>
                                            </div>
                                        );
                                    })}

                                </div>

                                <section className="agent-panel">

                                    <h2>Property Status Overview</h2>

                                    <p className="agent-panel-subtitle">
                                        Current status of your assigned properties
                                    </p>

                                    <div className="agent-overview-grid">

                                        <StatusCard
                                            icon={House}
                                            title="Available Properties"
                                            value={available}
                                        />

                                        <StatusCard
                                            icon={CircleCheck}
                                            title="Rented Properties"
                                            value={rented}
                                        />

                                        <StatusCard
                                            icon={BadgeCheck}
                                            title="Sold Properties"
                                            value={sold}
                                        />

                                    </div>

                                </section>

                                <section className="agent-panel">

                                    <div className="agent-panel-header">

                                        <div>
                                            <h2>My Assigned Properties</h2>
                                            <p className="agent-panel-subtitle">
                                                Properties assigned by your Manager
                                            </p>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => openPage("properties")}
                                        >
                                            View All
                                            <ArrowRight size={17} />
                                        </button>

                                    </div>

                                    <PropertyTable
                                        properties={properties.slice(0, 5)}
                                    />

                                </section>

                            </>
                        )}

                    </div>
                )}

                {/* Assigned Properties */}
                {activePage === "properties" && (

                    <div>

                        <section className="agent-panel">

                            <div className="agent-panel-header">
                                <div>
                                    <h2>Assigned Properties</h2>
                                    <p className="agent-panel-subtitle">
                                        Search your properties by state and city.
                                    </p>
                                </div>
                            </div>

                            <div className="agent-filter-grid">

                                <label>
                                    State

                                    <select
                                        value={selectedState}
                                        onChange={event => {
                                            setSelectedState(event.target.value);
                                            setSelectedCity("");
                                        }}
                                    >
                                        <option value="">All States</option>

                                        {states.map(state => (
                                            <option key={state} value={state}>
                                                {state}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <label>
                                    City

                                    <select
                                        value={selectedCity}
                                        onChange={event =>
                                            setSelectedCity(event.target.value)
                                        }
                                    >
                                        <option value="">All Cities</option>

                                        {cities.map(city => (
                                            <option key={city} value={city}>
                                                {city}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <label>
                                    Search Property

                                    <div className="agent-search-field">
                                        <Search size={18} />

                                        <input
                                            type="text"
                                            placeholder="Property name or type"
                                            value={searchText}
                                            onChange={event =>
                                                setSearchText(event.target.value)
                                            }
                                        />
                                    </div>
                                </label>

                                <button
                                    type="button"
                                    className="agent-clear-filters"
                                    onClick={clearFilters}
                                >
                                    <RotateCcw size={17} />
                                    Clear
                                </button>

                            </div>

                            <div className="agent-results-bar">

                                <span>
                                    <MapPin size={16} />
                                    Showing {filteredProperties.length} assigned properties
                                </span>

                                <span>
                                    <ShieldCheck size={16} />
                                    Authorized listings only
                                </span>

                            </div>

                            {loading ? (
                                <div className="agent-message">
                                    Loading properties...
                                </div>
                            ) : error ? (
                                <div className="agent-error">{error}</div>
                            ) : (
                                <PropertyTable
                                    properties={filteredProperties}
                                />
                            )}

                        </section>

                        <section className="agent-panel agent-access-panel">

                            <h2>Need Access to Another Property?</h2>

                            <p>
                                If you want to handle a property that has not
                                been assigned to you, contact your Manager
                                and request access.
                            </p>

                            <p>
                                Once the Manager assigns the property to your
                                account, it will appear in your Assigned
                                Properties list.
                            </p>

                            <span className="agent-access-note">
                                Property access requests and approvals will
                                be connected to the backend in the next phase.
                            </span>

                        </section>

                    </div>
                )}

                {/* All Properties - shared catalogue with Agent-safe actions */}
                {activePage === "all-properties" && (
                    <section className="agent-panel">
                        <div className="agent-catalogue-heading">
                            <div>
                                <h2>Manage Properties</h2>
                                <p className="agent-panel-subtitle">
                                    Search all HomeSpace listings, view details and request access.
                                </p>
                            </div>
                            <span className="agent-catalogue-readonly"><ShieldCheck size={16} /> Agent access</span>
                        </div>

                        <div className="agent-catalogue-filters">
                            <div className="agent-search-field">
                            <Search size={18} />
                            <input
                                type="search"
                                aria-label="Search properties"
                                placeholder="Search name, city or address..."
                                value={catalogueSearch}
                                onChange={event => setCatalogueSearch(event.target.value)}
                            />
                            </div>
                            <select aria-label="Filter category" value={catalogueCategory}
                                onChange={event => setCatalogueCategory(event.target.value)}>
                                <option value="ALL">All Categories</option>
                                <option value="BUY_HOME">Buy a Home</option>
                                <option value="RENT_HOME">Rent a Home</option>
                                <option value="BUY_LAND">Buy Land</option>
                                <option value="PG_COLIVING">PG / Co-living</option>
                                <option value="COMMERCIAL">Commercial Property</option>
                            </select>
                            <select aria-label="Filter property type" value={catalogueType}
                                onChange={event => setCatalogueType(event.target.value)}>
                                <option value="">All types</option>
                                {catalogueTypes.map(type => <option key={type} value={type}>{type}</option>)}
                            </select>
                            <select aria-label="Filter state" value={catalogueState}
                                onChange={event => {
                                    setCatalogueState(event.target.value);
                                    setCatalogueCity("");
                                }}>
                                <option value="">All States</option>
                                {catalogueStates.map(state => <option key={state} value={state}>{state}</option>)}
                            </select>
                            <select aria-label="Filter city" value={catalogueCity}
                                onChange={event => setCatalogueCity(event.target.value)}>
                                <option value="">All Cities</option>
                                {catalogueCities.map(city => <option key={city} value={city}>{city}</option>)}
                            </select>
                            <select aria-label="Filter property status" value={catalogueStatus}
                                onChange={event => setCatalogueStatus(event.target.value)}>
                                <option value="">All statuses</option>
                                {catalogueStatuses.map(status => <option key={status} value={status}>{status}</option>)}
                            </select>
                            <label className="agent-catalogue-sort">
                                <SlidersHorizontal size={18} />
                                <select aria-label="Sort properties" value={catalogueSort}
                                    onChange={event => setCatalogueSort(event.target.value)}>
                                    <option value="default">Default order</option>
                                    <option value="az">Name: A to Z</option>
                                    <option value="za">Name: Z to A</option>
                                    <option value="priceLow">Price: Low to High</option>
                                    <option value="priceHigh">Price: High to Low</option>
                                </select>
                            </label>
                            <button type="button" className="agent-clear-filters"
                                onClick={resetCatalogueFilters} title="Reset filters" aria-label="Reset filters">
                                <RotateCcw size={17} />
                            </button>
                        </div>

                        <div className="agent-catalogue-controls">
                            <span>{visibleCatalogue.length} properties</span>
                            <div className="agent-catalogue-view-buttons">
                                <button type="button" className={catalogueView === "list" ? "active" : ""}
                                    onClick={() => setCatalogueView("list")}><List size={17} /> List</button>
                                <button type="button" className={catalogueView === "grid" ? "active" : ""}
                                    onClick={() => setCatalogueView("grid")}><LayoutGrid size={17} /> Grid</button>
                            </div>
                        </div>

                        {allPropertiesLoading ? (
                            <div className="agent-message">Loading all properties...</div>
                        ) : allPropertiesError ? (
                            <div className="agent-error">{allPropertiesError}</div>
                        ) : visibleCatalogue.length === 0 ? (
                            <p className="agent-empty">No properties match your filters.</p>
                        ) : catalogueView === "list" ? (
                            <div className="agent-table-wrapper">
                                <table className="agent-table agent-catalogue-table">
                                    <thead><tr><th>Property Name</th><th>Location</th><th>Type</th><th>Price</th><th>Status</th><th>Actions</th></tr></thead>
                                    <tbody>
                                        {visibleCatalogue.map(property => (
                                            <tr key={property.id}>
                                                <td><strong>{property.propertyName || "—"}</strong></td>
                                                <td>{[property.city, property.state].filter(Boolean).join(", ") || "—"}</td>
                                                <td>{property.propertyType || "—"}</td>
                                                <td>{formatAgentPrice(property.price)}</td>
                                                <td><span className={`agent-status agent-status-${(property.status || "").toLowerCase()}`}>{property.status || "Unknown"}</span></td>
                                                <td><CatalogueActions
                                                                    property={property}
                                                                    onAction={openCatalogueDialog}
                                                                    pending={hasPendingRequest(property.id)}
                                                                    assigned={isAssignedProperty(property.id)}
                                                                    checking={requestsLoading || loading}
                                                                    checkFailed={Boolean(requestsError || error)}/>
                                                </td>
                                         </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="agent-catalogue-grid">
                                {visibleCatalogue.map(property => (
                                    <article className="agent-catalogue-card" key={property.id}>
                                        {property.imageUrl || property.image_url ? (
                                            <img className="agent-catalogue-image" src={property.imageUrl || property.image_url}
                                                alt={property.propertyName || "Property"} loading="lazy" />
                                        ) : <div className="agent-catalogue-placeholder"><Building2 size={38} /></div>}
                                        <div className="agent-catalogue-card-body">
                                            <h3>{property.propertyName || "Unnamed property"}</h3>
                                            <p><MapPin size={15} /> {[property.city, property.state].filter(Boolean).join(", ") || "Location unavailable"}</p>
                                            <p>{property.propertyType || "Property"} · {formatAgentPrice(property.price)}</p>
                                            <span className={`agent-status agent-status-${(property.status || "").toLowerCase()}`}>{property.status || "Unknown"}</span>
                                            <CatalogueActions
                                                property={property}
                                                onAction={openCatalogueDialog}
                                                pending={hasPendingRequest(property.id)}
                                                assigned={isAssignedProperty(property.id)}
                                                checking={requestsLoading || loading}
                                                checkFailed={Boolean(requestsError || error)}
                                            />
                                        </div>
                                    </article>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {catalogueDialog && selectedCatalogueProperty && (
                    <div className="agent-dialog-backdrop" onClick={closeCatalogueDialog}>
                        <section className="agent-dialog" role="dialog" aria-modal="true"
                            aria-label="Property action" onClick={event => event.stopPropagation()}>
                            <div className="agent-dialog-heading">
                                <h2>{catalogueDialog === "details" ? "Property Details" :
                                    catalogueDialog === "units" ? "Manage Flats / Units" : "Request Assignment"}</h2>
                                <button type="button" onClick={closeCatalogueDialog} aria-label="Close dialog"><X size={20} /></button>
                            </div>
                            <h3>{selectedCatalogueProperty.propertyName || "Property"}</h3>
                            {catalogueDialog === "details" ? (
                                <div className="agent-detail-list">
                                    <p><strong>Address:</strong> {[selectedCatalogueProperty.address, selectedCatalogueProperty.city, selectedCatalogueProperty.state].filter(Boolean).join(", ") || "—"}</p>
                                    <p><strong>Type:</strong> {selectedCatalogueProperty.propertyType || "—"}</p>
                                    <p><strong>Price:</strong> {formatAgentPrice(selectedCatalogueProperty.price)}</p>
                                    <p><strong>Status:</strong> {selectedCatalogueProperty.status || "—"}</p>
                                    <p><strong>Bedrooms:</strong> {selectedCatalogueProperty.bedrooms ?? "—"}</p>
                                    <p><strong>Bathrooms:</strong> {selectedCatalogueProperty.bathrooms ?? "—"}</p>
                                    <p><strong>Area:</strong> {selectedCatalogueProperty.areaSqFt ?? selectedCatalogueProperty.area_sq_ft ?? "—"} sq. ft.</p>
                                    <p><strong>Amenities:</strong> {selectedCatalogueProperty.amenities || "—"}</p>
                                </div>
                            ) : catalogueDialog === "units" ? (
                                <div className="agent-detail-list">
                                    <p><strong>Total units:</strong> {selectedCatalogueProperty.totalUnits ?? selectedCatalogueProperty.total_units ?? "Not provided"}</p>
                                    <p>Unit records are not included in the current All Properties API response. Connect the existing PropertyUnits component and its endpoint to display individual flats.</p>
                                    <p>Editing units must be limited to properties assigned to this Agent.</p>
                                </div>
                            ) : (
                                <div className="agent-detail-list">

                                    <p>
                                        Are you sure you want to request assignment
                                        for this property?
                                    </p>

                                    <div className="agent-request-property-info">

                                        <p>
                                            <strong>Property:</strong>{" "}
                                            {selectedCatalogueProperty.propertyName}
                                        </p>

                                        <p>
                                            <strong>Location:</strong>{" "}
                                            {[
                                                selectedCatalogueProperty.city,
                                                selectedCatalogueProperty.state
                                            ].filter(Boolean).join(", ")}
                                        </p>

                                        <p>
                                            <strong>Property Type:</strong>{" "}
                                            {selectedCatalogueProperty.propertyType}
                                        </p>

                                        <p>
                                            <strong>Price:</strong>{" "}
                                            {formatAgentPrice(
                                                selectedCatalogueProperty.price
                                            )}
                                        </p>

                                    </div>

                                    <p>
                                        Your request will be reviewed by the Manager
                                        or Super Admin.
                                    </p>

                                    <p>
                                        Once approved, this property will appear
                                        in your Assigned Properties list.
                                    </p>

                                    {requestError && (
                                        <div className="agent-error" role="alert">
                                            {requestError}
                                        </div>
                                    )}

                                </div>
                            )}
                            <div className="agent-dialog-footer">
                                    <button
                                        type="button"
                                        className="agent-dialog-cancel"
                                        disabled={requestSubmitting}
                                        onClick={closeCatalogueDialog}
                                    >
                                        {catalogueDialog === "request"
                                            ? "Cancel"
                                            : "Close"}
                                    </button>

                                    {catalogueDialog === "request" && (

                                        <button
                                            type="button"
                                            disabled={requestSubmitting}
                                            onClick={submitAssignmentRequest}
                                        >
                                            {requestSubmitting
                                                ? "Submitting..."
                                                : "Submit Request"}
                                        </button>

                                    )}

                                </div>
                        </section>
                    </div>
                )}

                {/* My Assignment Requests Page */}
{activePage === "my-requests" && (

    <div className="agent-requests-page">

        {/* Page heading and refresh button */}
        <div className="agent-panel-header">

            <div className="agent-section-intro">

                <h2>My Assignment Requests</h2>

                <p>
                    Track your property assignment requests
                    and approval status.
                </p>

            </div>

            <button
                type="button"
                disabled={requestsLoading}
                onClick={() =>
                    setRefreshVersion(previous => previous + 1)
                }
            >
                <RotateCcw size={17} />
                Refresh
            </button>

        </div>

        {/* Assignment request statistics */}
        {!requestsLoading && !requestsError && (

            <div className="agent-request-stats">

                <div className="agent-request-stat-card">

                    <span>Total Requests</span>

                    <h3>{assignmentRequests.length}</h3>

                </div>

                <div className="agent-request-stat-card pending">

                    <span>Pending Requests</span>

                    <h3>
                        {assignmentRequests.filter(
                            request => request.status === "PENDING"
                        ).length}
                    </h3>

                </div>

                <div className="agent-request-stat-card approved">

                    <span>Approved Requests</span>

                    <h3>
                        {assignmentRequests.filter(
                            request => request.status === "APPROVED"
                        ).length}
                    </h3>

                </div>

                <div className="agent-request-stat-card rejected">

                    <span>Rejected Requests</span>

                    <h3>
                        {assignmentRequests.filter(
                            request => request.status === "REJECTED"
                        ).length}
                    </h3>

                </div>

            </div>

        )}

        {/* Assignment request history */}
        <section className="agent-panel">

            <h2>Request History</h2>

            <p className="agent-panel-subtitle">
                View all your submitted property requests.
            </p>

            {requestsLoading ? (

                <div className="agent-message">
                    Loading assignment requests...
                </div>

            ) : requestsError ? (

                <div className="agent-error">
                    {requestsError}
                </div>

            ) : assignmentRequests.length === 0 ? (

                <div className="agent-request-empty">

                    <ClipboardList size={45} />

                    <h3>No assignment requests found</h3>

                    <p>
                        Browse available properties and
                        submit an assignment request.
                    </p>

                    <button
                        type="button"
                        className="agent-browse-button"
                        onClick={() => openPage("all-properties")}
                    >
                        Browse Properties
                        <ArrowRight size={16} />
                    </button>

                </div>

            ) : (

                <div className="agent-table-wrapper">

                    <table className="agent-table agent-request-table">

                        <thead>

                            <tr>
                                <th>Request ID</th>
                                <th>Property Name</th>
                                <th>Requested Date</th>
                                <th>Status</th>
                                <th>Reviewed By</th>
                                <th>Reviewed Date</th>
                                <th>Rejection Reason</th>
                                <th>Remarks</th>
                            </tr>

                        </thead>

                        <tbody>

                            {assignmentRequests.map(request => (

                                <tr key={request.id}>

                                    <td>#{request.id}</td>

                                    <td>
                                        <strong>
                                            {request.propertyName || "—"}
                                        </strong>
                                    </td>

                                    <td>
                                        {formatRequestDate(
                                            request.requestedAt
                                        )}
                                    </td>

                                    <td>

                                        <span className={
                                            `agent-status agent-status-${
                                                (request.status || "")
                                                    .toLowerCase()
                                            }`
                                        }>
                                            {request.status || "Unknown"}
                                        </span>

                                    </td>

                                    <td>
                                        {request.reviewedByRole
                                            ?.replaceAll("_", " ") || "—"}
                                    </td>

                                    <td>
                                        {formatRequestDate(
                                            request.reviewedAt
                                        )}
                                    </td>

                                    <td>
                                        {request.rejectionReason || "—"}
                                    </td>

                                    <td>
                                        {request.remarks || "—"}
                                    </td>

                                </tr>

                            ))}

                        </tbody>

                    </table>

                </div>

            )}

        </section>

    </div>

        )}

                {/* Reuse the Manager Reports presentation with Agent-assigned properties.
                    Leads and site visits require Agent-scoped API data before reporting them. */}
                {activePage === "reports" && (
                    <div>
                        <div className="agent-panel">
                            <h2>My Reports</h2>
                            <p className="agent-panel-subtitle">
                                Property figures use your assigned listings.
                                Lead, visit, owner and tenant data are not connected to this report yet.
                            </p>
                        </div>
                        {loading ? (
                            <div className="agent-message">Loading reports...</div>
                        ) : error ? (
                            <div className="agent-error">{error}</div>
                        ) : (
                            <Reports
                                properties={properties}
                                owners={[]}
                                tenants={[]}
                                enquiries={[]}
                                siteVisits={[]}
                            />
                        )}
                    </div>
                )}

                {/* Leads */}
                {activePage === "business" && <><CompanySummary role="Agent"/><TeamBusiness/></>}
                {activePage === "leads" && <MyLeads />}

                {/* Site Visits */}
                {activePage === "visits" && <MySiteVisits />}

                {/* Shared account settings for the Agent role */}
                {activePage === "settings" && (
                    <SettingsPage role="AGENT" />
                )}

                {/* Profile */}
                {activePage === "profile" && (

                    <section className="agent-panel">

                        <h2>My Profile</h2>

                        <p><strong>Email:</strong> {agentEmail}</p>

                        <p><strong>Role:</strong> Agent</p>

                        <p className="agent-panel-subtitle">
                            Profile editing and account settings will be
                            connected to the backend.
                        </p>

                    </section>
                )}

            </main>

        </div>
    );
}

// Property status card
function StatusCard({ icon: Icon, title, value }) {

    return (
        <div className="agent-overview-item">

            <Icon size={23} />

            <div>
                <span>{title}</span>
                <strong>{value}</strong>
            </div>

        </div>
    );
}

// Assigned properties table
function PropertyTable({ properties, emptyMessage = "No assigned properties found." }) {

    if (properties.length === 0) {
        return (
            <p className="agent-empty">
                {emptyMessage}
            </p>
        );
    }

    return (
        <div className="agent-table-wrapper">

            <table className="agent-table">

                <thead>
                    <tr>
                        <th>Property Name</th>
                        <th>Location</th>
                        <th>Type</th>
                        <th>Price</th>
                        <th>Status</th>
                    </tr>
                </thead>

                <tbody>

                    {properties.map(property => (

                        <tr key={property.id}>

                            <td>
                                <strong>
                                    {property.propertyName || "—"}
                                </strong>
                            </td>

                            <td>
                                {[property.city, property.state]
                                    .filter(Boolean)
                                    .join(", ") || "—"}
                            </td>

                            <td>
                                {property.propertyType || "—"}
                            </td>

                            <td>
                                {property.price == null
                                    ? "—"
                                    : `₹${Number(property.price)
                                        .toLocaleString("en-IN")}`}
                            </td>

                            <td>
                                <span className={`agent-status agent-status-${
                                    (property.status || "").toLowerCase()
                                }`}>
                                    {property.status || "Unknown"}
                                </span>
                            </td>

                        </tr>
                    ))}

                </tbody>

            </table>

        </div>
    );
}

// Property actions are shared by the catalogue's list and grid views.

// Property actions shared by the list and grid views.
function CatalogueActions({
    property,
    onAction,
    pending,
    assigned,
    checking,
    checkFailed
}) {

    const navigate = useNavigate();

    // Only available properties can be requested.
    const isAvailable =
        (property.status || "").toUpperCase() === "AVAILABLE";

    const requestDisabled =
        pending ||
        assigned ||
        !isAvailable ||
        checking ||
        checkFailed;

    let buttonText = "Request Assignment";

    if (checking) {
        buttonText = "Checking...";
    } else if (checkFailed) {
        buttonText = "Refresh Required";
    } else if (assigned) {
        buttonText = "Already Assigned";
    } else if (pending) {
        buttonText = "Pending Approval";
    } else if (!isAvailable) {
        buttonText = "Unavailable";
    }

    return (

        <div className="agent-catalogue-actions">

            {/* Open the full property details page. */}
            <button
                type="button"
                onClick={() =>
                    navigate(`/properties/${property.id}`)
                }
            >
                <Eye size={15} />
                View Details
            </button>

            {/* Request access to the selected property. */}
            <button
                type="button"
                className={`agent-request-button ${
                    pending ? "request-pending" : ""
                } ${
                    assigned ? "request-assigned" : ""
                }`}
                disabled={requestDisabled}
                onClick={() => onAction(property, "request")}
            >
                <KeyRound size={15} />
                {buttonText}
            </button>

        </div>
    );
}

function formatAgentPrice(value) {
    if (value === null || value === undefined || value === "") return "—";
    const amount = Number(value);
    return Number.isFinite(amount) ? `₹${amount.toLocaleString("en-IN")}` : "—";
}
// Format assignment request dates received from the backend.
function formatRequestDate(value) {

    if (!value) {
        return "—";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}
// Match categories using the property data returned by the existing API.
function matchesCatalogueCategory(property, category) {
    const intent = (property.intent || "").toUpperCase();
    const type = (property.propertyType || "").toLowerCase();
    const isPG = intent === "PG_COLIVING" || /pg|co[- ]?living/.test(type);
    const isLand = intent === "BUY_LAND" || /land|plot/.test(type);
    const isCommercial = ["BUY_COMMERCIAL", "LEASE_COMMERCIAL", "COMMERCIAL"].includes(intent) || type.includes("commercial");
    switch (category) {
        case "ALL": return true;
        case "BUY_HOME": return intent === "BUY_HOME" && !isPG && !isLand && !isCommercial;
        case "RENT_HOME": return intent === "RENT_HOME" && !isPG && !isLand && !isCommercial;
        case "BUY_LAND": return isLand;
        case "PG_COLIVING": return isPG;
        case "COMMERCIAL": return isCommercial;
        default: return false;
    }
}
