import CompanySummary from "../company/CompanySummary";
import TeamBusiness from "../superadmin/TeamBusiness";
import AssignmentProperties from "../superadmin/Properties/Properties";
import { useCallback, useEffect, useState } from "react";


// Dashboard sections and shared components.
import Tenants from "./Tenants";
import Enquiries from "./Enquiries";
import EnquiryTracking from "./EnquiryTracking";
import SiteVisits from "./SiteVisits";
import Reports from "./Reports";
import Settings from "./Settings";
import PropertyUnits from "./PropertyUnits";
import AssignmentRequests from "../manager/AssignmentRequests";
import Chatbot from "../components/chatbot/Chatbot";
import { getPropertyImage } from "../utils/propertyImages";
import { LayoutDashboard, Building2, House, KeyRound, Building, Users, 
  UserRound, MessageSquare, SearchCheck, CalendarDays,
  ChartNoAxesCombined, Settings as SettingsIcon,  PlusCircle, UserPlus, CircleCheck, BadgeCheck, Tags, DoorOpen,
  RefreshCw,  ClipboardList, Search, ArrowDownWideNarrow, RotateCcw, ChevronDown, UserCircle, Pencil, LogOut } from "lucide-react";


// Styles used only by the dashboard
import "./ManagerDashboard.css";

// Dashboard API configuration and default form values.
const API = `${import.meta.env.VITE_API_URL || "http://localhost:8080"}/api`;
const emptyProperty = {

  propertyName: "",
  propertyType: "Apartment",
  address: "",
  price: "",
  status: "Available",
  imageUrl: "",
};

const emptyOwner = {
  name: "",
  email: "",
  phone: "",
  address: "",
};

/*code for suffel the catagery wise  */
    
      function filterPropertiesByCategory(propertyList, category) {
        if (category === "ALL") {
          return propertyList;
        }

        const getIntent = (property) =>
          String(property.intent || "").toUpperCase().trim();

        switch (category) {
          case "BUY_HOME":
            return propertyList.filter((property) => {
              const type = String(property.propertyType || "").toLowerCase();
              return (
                type.includes("apartment") &&
                getIntent(property) === "BUY_HOME"
              );
            });

          case "RENT_HOME":
            return propertyList.filter((property) => {
              const type = String(property.propertyType || "").toLowerCase();
              return (
                type.includes("apartment") &&
                getIntent(property) === "RENT_HOME"
              );
            });

          case "BUY_LAND":
            return propertyList.filter(
              (property) => getIntent(property) === "BUY_LAND"
            );

          case "PG_COLIVING":
            return propertyList.filter(
              (property) => getIntent(property) === "PG_COLIVING"
            );

          case "COMMERCIAL":
            return propertyList.filter((property) =>
              ["BUY_COMMERCIAL", "LEASE_COMMERCIAL"].includes(
                getIntent(property)
              )
            );

          default:
            return propertyList;
        }
      }

        
const stateCityMap = {
  Maharashtra: ["Mumbai", "Pune", "Nagpur", "Nashik"],
  Telangana: ["Hyderabad"],
  Karnataka: ["Bengaluru"],
  Gujarat: ["Ahmedabad", "Surat"],
  "Madhya Pradesh": ["Bhopal", "Indore"],
  Rajasthan: ["Jaipur"],
  "Uttar Pradesh": ["Lucknow"],
  Goa: ["Margao", "Panaji"],
  Delhi: ["New Delhi"],
};

    // Icons for the HomeSpace sidebar menu.
  const sidebarIcons = {
  Dashboard: LayoutDashboard,
   "All Properties": Building2,
  Business: ClipboardList,
  "Manage Assignments": ClipboardList,
  "Assignment Requests": ClipboardList,
  Owners: Users,
  Tenants: UserRound,
  Enquiries: MessageSquare,
  "Track Enquiry": SearchCheck,
  "Site Visits": CalendarDays,
  Reports: ChartNoAxesCombined,
  Settings: SettingsIcon,
};
// Main dashboard component: properties, owners, reports, and settings.
function ManagerDashboard() {

  
  // Adjustable sidebar width for desktop and laptop.
const [sidebarWidth, setSidebarWidth] = useState(300);


function startSidebarResize(event) {
  if (event.button !== 0) return;

  event.preventDefault();

  const startX = event.clientX;
  const startWidth = sidebarWidth;

  function handleMove(moveEvent) {
    const newWidth = Math.max(
      80,
      Math.min(420, startWidth + moveEvent.clientX - startX)
    );

    setSidebarWidth(newWidth);
  }

  function handleUp() {
    window.removeEventListener("pointermove", handleMove);
    window.removeEventListener("pointerup", handleUp);
  }

  window.addEventListener("pointermove", handleMove);
  window.addEventListener("pointerup", handleUp);
}

  const [page, setPage] = useState(() => {
  const path = window.location.pathname;

  if (path === "/enquiries") return "Enquiries";
  if (path === "/track-enquiry") return "Track Enquiry";
  if (path === "/properties") return "All Properties";

  if (path === "/manager" || path === "/dashboard") {
    const savedPage = sessionStorage.getItem("managerActivePage");
    // Migrate saved navigation from the previous sidebar.
    const oldPages = ["Properties", "Buy a Home", "Rent a Home", "Buy Land", "PG / Co-living", "Commercial Property"];
    return oldPages.includes(savedPage) ? "All Properties" : savedPage || "Dashboard";
  }

  return "Dashboard";
});

useEffect(() => {
  sessionStorage.setItem("managerActivePage", page);
}, [page]);

  const [properties, setProperties] = useState([]);
  const [owners, setOwners] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [siteVisits, setSiteVisits] = useState([]);
  const [stats, setStats] = useState({});
  const [currency, setCurrency] = useState(() => {
  try {
    const saved = JSON.parse(
      localStorage.getItem("homespacePreferences") || "{}"
    );
    return saved.currency || "INR";
  } catch {
    return "INR";
  }
});

  // for the exchange-rate  INR to US we use frankfurther api
  const [inrToUsdRate, setInrToUsdRate] = useState(() => {
  try {
    const saved = JSON.parse(
      localStorage.getItem("homespaceExchangeRate") || "null"
    );
    return saved?.rate || null;
  } catch {
    return null;
  }
});

  const [propertyUnitPurposes, setPropertyUnitPurposes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [sortOrder, setSortOrder] = useState("default");
  // Controls the visibility of the property sorting popup.
const [showSortMenu, setShowSortMenu] = useState(false);

// Close the sorting popup when clicking outside or pressing Escape.
      useEffect(() => {
        if (!showSortMenu) return;

        function handleOutsideClick(event) {
          if (!event.target.closest(".manager-sort-wrapper")) {
            setShowSortMenu(false);
          }
        }

        function handleEscape(event) {
          if (event.key === "Escape") {
            setShowSortMenu(false);
          }
        }

        document.addEventListener("click", handleOutsideClick);
        document.addEventListener("keydown", handleEscape);

        return () => {
          document.removeEventListener("click", handleOutsideClick);
          document.removeEventListener("keydown", handleEscape);
        };
      }, [showSortMenu]);

  // Location filters for the unified property catalogue.
  const [stateFilter, setStateFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [showPropertyForm, setShowPropertyForm] = useState(false);
  const [editingPropertyId, setEditingPropertyId] = useState(null);
  const [propertyForm, setPropertyForm] = useState(emptyProperty);
  const [showOwnerForm, setShowOwnerForm] = useState(false);
  const [editingOwnerId, setEditingOwnerId] = useState(null);
  const [ownerForm, setOwnerForm] = useState(emptyOwner);
  const [selectedUnitProperty, setSelectedUnitProperty] = useState(null);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const [profileMode, setProfileMode] = useState("settings");
  // Controls the sidebar on mobile devices.
const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  

      useEffect(() => {
        function handleOutsideClick(event) {
          if (!event.target.closest(".user-menu-wrapper")) {
            setShowUserMenu(false);
          }
        }
        document.addEventListener("click", handleOutsideClick);
        

        return () => {
          document.removeEventListener("click", handleOutsideClick);
        };
      }, []);

const [propertyView, setPropertyView] = useState("list");
const userEmail = localStorage.getItem("email") || "Logged-in user";

// Open the Manager profile in read-only mode.
function handleViewProfile() {
  setProfileMode("view");
  setPage("Settings");
  setShowUserMenu(false);
  setError("");
  setNotice("");
}

// Open the Manager profile in editable mode.
function handleEditProfile() {
  setProfileMode("edit");
  setPage("Settings");
  setShowUserMenu(false);
  setError("");
  setNotice("");
}

// Open normal account settings.
function handleAccountSettings() {
  setProfileMode("settings");
  setPage("Settings");
  setShowUserMenu(false);
  setError("");
  setNotice("");
}

function handleLogout() {
  localStorage.removeItem("token");
  localStorage.removeItem("email");
  localStorage.removeItem("role");

  sessionStorage.removeItem("manageFlatsPropertyId");
  window.location.assign("/login");
}

 
async function request(url, options = {}) {
  const token = localStorage.getItem("token");

  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const details = Array.isArray(body.message)
      ? body.message.join(", ")
      : body.message || body.error || `Request failed (${response.status})`;

    throw new Error(details);
  }


  if (response.status === 204) {
    return null;
  }
  

  return response.json();
}

  const loadData = useCallback(async () => {
  setLoading(true);
  setError("");

    try {
          const [
          propertyData,
          ownerData,
          statsData,
          enquiryData,
          siteVisitData,
        ] = await Promise.all([
          request(`${API}/properties`),
          request(`${API}/owners`),
          request(`${API}/dashboard/statistics`),
          request(`${API}/enquiries`).catch((err) => {
            console.error("Failed to load enquiries:", err);
            return [];
          }),
          request(`${API}/site-visits`).catch((err) => {
            console.error("Failed to load site visits:", err);
            return [];
          }),
        ]);

    // Determine which apartment properties have available flats for sale or rent.
    const purposeEntries = await Promise.all(
      propertyData.map(async (property) => {
        const type = String(property.propertyType || property.type || "").toLowerCase();
        if (!type.includes("apartment")) {
          return [property.id, { SALE: false, RENT: false }];
        }

        const [saleUnits, rentUnits] = await Promise.all([
          request(`${API}/properties/${property.id}/units/available?purpose=SALE`)
            .catch(() => []),
          request(`${API}/properties/${property.id}/units/available?purpose=RENT`)
            .catch(() => []),
        ]);

        return [
          property.id,
          {
            SALE: Array.isArray(saleUnits) && saleUnits.length > 0,
            RENT: Array.isArray(rentUnits) && rentUnits.length > 0,
          },
        ];
      })
    );
    setPropertyUnitPurposes(Object.fromEntries(purposeEntries));

    console.log("Dashboard API properties:", propertyData);
    console.log("Total properties:", propertyData.length);
      setProperties((previousProperties) => {
        if (!previousProperties.length) {
          return propertyData;
        }

        const updatedProperties = new Map(
          propertyData.map((property) => [property.id, property])
        );

        const existingOrder = previousProperties
          .map((property) => updatedProperties.get(property.id))
          .filter(Boolean);

        const existingIds = new Set(
          previousProperties.map((property) => property.id)
        );

        const newProperties = propertyData.filter(
          (property) => !existingIds.has(property.id)
        );

        return [...existingOrder, ...newProperties];
      });
    setOwners(ownerData);
    setStats(statsData);
    setEnquiries(Array.isArray(enquiryData) ? enquiryData : []);
    setSiteVisits(Array.isArray(siteVisitData) ? siteVisitData : []);
  } catch (err) {
    setError(err.message || "Could not load data.");
  } finally {
    setLoading(false);
  }
}, []);

  useEffect(() => {
  const timer = setTimeout(() => {
    loadData();
  }, 0);

  return () => clearTimeout(timer);
}, [loadData]);

          
useEffect(() => {
  let cancelled = false;

  async function updateExchangeRate() {
    try {
      const response = await fetch(
        "https://api.frankfurter.dev/v2/rate/INR/USD"
      );

      if (!response.ok) {
        throw new Error("Unable to fetch exchange rate");
      }

      const data = await response.json();

      if (!data.rate || data.rate <= 0) {
        throw new Error("Invalid exchange rate");
      }

      const rateData = {
        rate: data.rate,
        date: data.date,
        fetchedAt: Date.now(),
      };

      if (!cancelled) {
        setInrToUsdRate(data.rate);

        localStorage.setItem(
          "homespaceExchangeRate",
          JSON.stringify(rateData)
        );
      }
    } catch (error) {
      console.error("Exchange rate update failed:", error);
    }
  }

  updateExchangeRate();

  const timer = window.setInterval(
    updateExchangeRate,
    24 * 60 * 60 * 1000
  );

  return () => {
    cancelled = true;
    window.clearInterval(timer);
  };
}, []);


            useEffect(() => {
        const handleCurrencyChange = (event) => {
          setCurrency(event.detail || "INR");
        };

        window.addEventListener(
          "homespaceCurrencyChange",
          handleCurrencyChange
        );

        return () => {
          window.removeEventListener(
            "homespaceCurrencyChange",
            handleCurrencyChange
          );
        };
      }, []);

        
function formatPrice(price) {
  const amount = Number(price) || 0;

  if (currency === "USD") {
    if (!inrToUsdRate) {
      return "Loading exchange rate...";
    }

    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    }).format(amount * inrToUsdRate);
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

  function showMessage(message) {
    setNotice(message);
    setError("");
  }

  // Open the existing Add Property form.

  function openNewPropertyForm() {
    setEditingPropertyId(null);
    setPropertyForm(emptyProperty);
    setShowPropertyForm(true);
    setError("");
  }

  // Populate the existing Edit Property form.

  function openEditPropertyForm(property) {
    setEditingPropertyId(property.id);
    setPropertyForm({
      propertyName: property.propertyName || "",
      propertyType: property.propertyType || "Apartment",
      address: property.address || "",
      state: property.state || "",
      city: property.city || "",
      locality: property.locality || "",
      pinCode: property.pinCode || "",
      price: property.price ?? "",
      status: property.status || "Available",
      totalUnits: property.totalUnits ?? "",
      imageUrl: property.imageUrl || "",
    });

    
    setShowPropertyForm(true);
    setError("");
  }
  
      // Save property using the existing POST or PUT API.
  
      async function saveProperty(event) {
        event.preventDefault();
        setError("");
        setNotice("");

        const payload = {
          ...propertyForm,
          price: Number(propertyForm.price),
          totalUnits:
            propertyForm.totalUnits === "" ||
            propertyForm.totalUnits == null
              ? null
              : Number(propertyForm.totalUnits),
        };

        // Remember the current scroll position
        const scrollPosition = window.scrollY;

        try {
          const editing = editingPropertyId !== null;

          await request(
            editing
              ? `${API}/properties/${editingPropertyId}`
              : `${API}/properties`,
            {
              method: editing ? "PUT" : "POST",
              body: JSON.stringify(payload),
            }
          );

          setShowPropertyForm(false);

          await loadData();

          setNotice(
            editing
              ? "Property updated successfully."
              : "Property added successfully."
          );

          // Restore the previous scroll position after React updates
          requestAnimationFrame(() => {
            window.scrollTo({
              top: scrollPosition,
              behavior: "instant",
            });
          });
        } catch (err) {
          setError(err.message);
        }
      }


  // Confirm and delete using the existing DELETE API.


  async function deleteProperty(id) {
    if (!window.confirm("Are you sure you want to delete this property?")) {
      return;
    }

    try {
      await request(`${API}/properties/${id}`, { method: "DELETE" });
      await loadData();
      showMessage("Property deleted successfully.");
    } catch (err) {
      setError(err.message);
    }
  }

  function openNewOwnerForm() {
    setEditingOwnerId(null);
    setOwnerForm(emptyOwner);
    setShowOwnerForm(true);
    setError("");
  }

  function openEditOwnerForm(owner) {
    setEditingOwnerId(owner.id);
    setOwnerForm({
      name: owner.name || "",
      email: owner.email || "",
      phone: owner.phone || "",
      address: owner.address || "",
    });

    setShowOwnerForm(true);
    setError("");
  }

  async function saveOwner(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      const editing = editingOwnerId !== null;
      await request(
        editing
          ? `${API}/owners/${editingOwnerId}`
          : `${API}/owners`,
        {
          method: editing ? "PUT" : "POST",
          body: JSON.stringify(ownerForm),
        }
      );
      setShowOwnerForm(false);
      await loadData();
      showMessage(editing ? "Owner updated successfully." : "Owner added successfully.");
   }catch (err) {
      setError(err.message);
    }

  }

  async function deleteOwner(id) {
    if (!window.confirm("Are you sure you want to delete this owner?")) {
      return;
    }
    try {
      await request(`${API}/owners/${id}`, { method: "DELETE" });
      await loadData();
      showMessage("Owner deleted successfully.");
    } catch (err) {
      setError(err.message);
    }
  }

  // Generate filter choices from the existing property records.
  const uniqueValues = (items, field) => [...new Set(items.map(item => item[field]).filter(Boolean))].sort();
  const availablePropertyTypes = uniqueValues(properties, "propertyType");
  const availableStates = uniqueValues(properties, "state");
  const availableCities = uniqueValues(properties.filter(p => !stateFilter || p.state === stateFilter), "city");
  const availableStatuses = uniqueValues(properties, "status");

  // Reset catalogue filters without changing any property records.
  function clearPropertyFilters() {
    setSearch("");
    setSearchTerm("");
    setTypeFilter("");
    setStatusFilter("");
    setSelectedCategory("ALL");
    setStateFilter("");
    setCityFilter("");
    setSortOrder("default");
  }

  // Apply filters while retaining the existing category and unit logic.
  const filteredProperties = properties.filter((property) => {
  const term = search.trim().toLowerCase();

  const matchesSearch =
  !term ||
  property.propertyName?.toLowerCase().includes(term) ||
  property.address?.toLowerCase().includes(term) ||
  property.propertyType?.toLowerCase().includes(term) ||
  property.intent?.toLowerCase().includes(term);

  const matchesType =
    !typeFilter || property.propertyType === typeFilter;

  const matchesStatus =
    !statusFilter || property.status === statusFilter;

  const propertyType = (property.propertyType || "").toLowerCase();
  const intent = (property.intent || "").toUpperCase();

  const unitPurposes = propertyUnitPurposes[property.id] || {};

    const matchesCategory =
      selectedCategory === "ALL" ||
      intent === selectedCategory ||
      (selectedCategory === "BUY_HOME" &&
      (
        unitPurposes.SALE ||
        intent === "BUY_HOME" ||
        (
          !unitPurposes.RENT &&
          intent !== "RENT_HOME" &&
          !["RENTED", "RENT", "LEASED"].includes(
            (property.status || "").toUpperCase()
          ) &&
          (
            propertyType.includes("villa") ||
            propertyType.includes("house") ||
            propertyType.includes("bungalow") ||
            propertyType.includes("apartment")
          )
        )
      )) ||
      (selectedCategory === "RENT_HOME" &&
        (unitPurposes.RENT || intent === "RENT_HOME")) ||
      (selectedCategory === "BUY_LAND" &&
        (intent === "BUY_LAND" || propertyType.includes("land"))) ||
      (selectedCategory === "PG_COLIVING" &&
        (intent === "PG_COLIVING" ||
          propertyType.includes("pg") ||
          propertyType.includes("co-living") ||
          propertyType.includes("coliving"))) ||
      (selectedCategory === "COMMERCIAL" &&
        (["BUY_COMMERCIAL", "LEASE_COMMERCIAL"].includes(intent) ||
          propertyType.includes("commercial")));


  return (
    matchesSearch &&
    matchesType &&
    matchesStatus &&
    matchesCategory &&
    (!stateFilter || property.state === stateFilter) &&
    (!cityFilter || property.city === cityFilter)
  );
});


const sortedProperties = [...filteredProperties].sort((a, b) => {
  switch (sortOrder) {
    case "az":
      return (a.propertyName || "").localeCompare(
        b.propertyName || ""
      );

    case "za":
      return (b.propertyName || "").localeCompare(
        a.propertyName || ""
      );

    case "priceLow":
      return (Number(a.price) || 0) - (Number(b.price) || 0);

    case "priceHigh":
      return (Number(b.price) || 0) - (Number(a.price) || 0);

    default:
      return 0;
  }
});


        useEffect(() => {
          const propertyId = sessionStorage.getItem("manageFlatsPropertyId");

          if (!propertyId || properties.length === 0) return;

          const property = properties.find(
            (item) => String(item.id) === propertyId
          );

          if (property) {
            sessionStorage.removeItem("manageFlatsPropertyId");

            // Defer the state update until after the effect completes.
            queueMicrotask(() => {
              setSelectedUnitProperty(property);
            });
          }
        }, [properties]);
  
if (selectedUnitProperty) {
  return (
    <PropertyUnits
      property={selectedUnitProperty}
      API={API}
      request={request}
      onClose={() => {
        setSelectedUnitProperty(null);
        loadData();
      }}
    />
  );
}

  return (
   <div
      className={`portal resizable-portal ${
        sidebarWidth < 150 ? "sidebar-icons-only" : ""
      }`}
      style={{ "--sidebar-width": `${sidebarWidth}px` }}
  >
      <aside className={`sidebar ${mobileMenuOpen ? "sidebar-open" : ""}`}>
        {/* Drag this handle left or right to resize the sidebar */}
          <div
            className="sidebar-resize-handle"
            onPointerDown={startSidebarResize}
            role="separator"
            aria-label="Resize sidebar"
            aria-orientation="vertical"
            title="Drag left or right to resize sidebar"
          >
            <span className="resize-indicator">↔</span>
          </div>
                    {/* HomeSpace company logo */}
          {/* HomeSpace branding */}
            <div className="brand homespace-brand">
              <img
                src="/images/logo.png"
                alt="HomeSpace - Real Estate Management"
                className="homespace-brand-image"

              />
            </div>
         
        <div className="menu-label">MAIN MENU</div>

        {/* Consolidated Manager sidebar navigation. */}
        {Object.keys(sidebarIcons).map((item) => (
          <button
            key={item}
            title={item}
            className={`nav-item ${page === item ? "active" : ""}`}
            onClick={() => {
              if (item === "All Properties") clearPropertyFilters();
              // Open normal account settings from the sidebar.
              if (item === "Settings") {
                setProfileMode("settings");
              }
              setPage(item);
              setError("");
              setNotice("");

              // Close the sidebar after selecting a menu on mobile.
              setMobileMenuOpen(false);
            }}
           
            type="button"
          >
            {/* Display the icon and name of each sidebar menu */}
            {(() => {
              const MenuIcon = sidebarIcons[item];

              return (
                <>
                  <MenuIcon
                    size={20}
                    className="sidebar-menu-icon"
                  />
                  <span className="sidebar-item-label">
                    {item}
                  </span>
                </>
              );
            })()}
          </button>
        ))}

        <div className="sidebar-footer">
          <strong>Real Estate Portal</strong>
          <small>Property management made simple</small>
        </div>
      </aside>

      <main className="content">

        
    <header className="page-header">
      {/* Mobile navigation button */}
    <button
      type="button"
      className="mobile-menu-button"
      onClick={() => setMobileMenuOpen(true)}
      aria-label="Open navigation menu"
      aria-expanded={mobileMenuOpen}
    >
      ☰
    </button>
  <div className="page-heading">
    <h2>{page}</h2>
  </div>

  {/* Manager profile avatar and account dropdown */}
<div className="user-menu-wrapper manager-profile-wrapper">

  {/* Open or close the profile dropdown */}
  <button
    type="button"
    className="manager-profile-trigger"
    onClick={(event) => {
      event.stopPropagation();
      setShowUserMenu((open) => !open);
    }}
    aria-label="Open Manager profile menu"
    aria-expanded={showUserMenu}
  >
    <span className="manager-profile-avatar">
      {userEmail.charAt(0).toUpperCase()}
    </span>

    <ChevronDown
      size={16}
      className={`manager-profile-chevron ${
        showUserMenu ? "expanded" : ""
      }`}
    />
  </button>

  {/* Display the account menu when the avatar is clicked */}
  {showUserMenu && (
    <div className="manager-profile-dropdown">

      {/* Logged-in Manager account information */}
      <div className="manager-profile-header">
        <div className="manager-profile-avatar large">
          {userEmail.charAt(0).toUpperCase()}
        </div>

        <div className="manager-profile-info">
          <strong>Manager</strong>

          <span className="manager-profile-email">
            {userEmail}
          </span>

          <span className="manager-role-badge">
            Manager
          </span>
        </div>
      </div>

      <div className="manager-profile-divider" />

      {/* View personal profile information */}
      <button
        type="button"
        className="manager-profile-menu-item"
        onClick={handleViewProfile}
      >
        <UserCircle size={19} />
        <span>View Profile</span>
      </button>

      {/* Edit personal profile information */}
      <button
        type="button"
        className="manager-profile-menu-item"
        onClick={handleEditProfile}
      >
        <Pencil size={18} />
        <span>Edit Profile</span>
      </button>

      {/* Open the existing Settings component */}
      <button
        type="button"
        className="manager-profile-menu-item"
        onClick={handleAccountSettings}
      >
        <SettingsIcon size={19} />
        <span>Account Settings</span>
      </button>

      <div className="manager-profile-divider" />

      {/* Retain the existing logout functionality */}
      <button
        type="button"
        className="manager-profile-menu-item manager-profile-logout"
        onClick={handleLogout}
      >
        <LogOut size={19} />
        <span>Logout</span>
      </button>

    </div>
  )}
</div>
</header>



        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        {notice && (
          <div className="alert alert-success" role="status">
            {notice}

            <button
              type="button"
              className="btn-close float-end"
              aria-label="Dismiss"
              onClick={() => setNotice("")}
            />
          </div>
        )}

        {loading ? (
          <div className="text-center p-5">
            <div className="spinner-border text-primary" role="status" />
            <p className="mt-2">Loading data...</p>
          </div>

        ) : (
          <>
            {page === "Dashboard" && (
              <>
              {/* Welcome Header and Refresh Button */}
              <section className="manager-welcome mb-4">

                <div>
                  <h2>Welcome Back, Manager!</h2>
                  <p>
                    Monitor your properties and manage daily real estate operations.
                  </p>
                </div>

                <button
                  type="button"
                  className="manager-refresh-btn"
                  onClick={loadData}
                  disabled={loading}
                >
                  <RefreshCw size={18} />
                  Refresh
                </button>

              </section>


              {/* Quick Actions for Manager Dashboard */}
              <section className="manager-section mb-4">

                <div className="manager-section-heading">
                  <h5>Quick Actions</h5>
                  <p>Access frequently used management operations.</p>
                </div>

                <div className="manager-quick-actions">

                  {/* Open Add Property form */}
                  <button
                    type="button"
                    className="manager-action-card"
                    onClick={openNewPropertyForm}
                  >
                    <PlusCircle size={24} />
                    <span>Add Property</span>
                  </button>

                  {/* Open Add Owner form */}
                  <button
                    type="button"
                    className="manager-action-card"
                    onClick={openNewOwnerForm}
                  >
                    <UserPlus size={24} />
                    <span>Add Owner</span>
                  </button>

                  {/* Navigate to Enquiries */}
                  <button
                    type="button"
                    className="manager-action-card"
                    onClick={() => setPage("Enquiries")}
                  >
                    <MessageSquare size={24} />
                    <span>Manage Enquiries</span>
                  </button>

                  {/* Navigate to Site Visits */}
                  <button
                    type="button"
                    className="manager-action-card"
                    onClick={() => setPage("Site Visits")}
                  >
                    <CalendarDays size={24} />
                    <span>Site Visits</span>
                  </button>

                </div>
              </section>
                

               {/* Property Categories heading and category buttons */}
              <section className="property-categories manager-section mb-4">
                <div className="manager-section-heading">
                  <h5>Property Categories</h5>
                  <p>Browse and manage properties by category.</p>
                </div>

                <div className="row g-3">
      {[
        { label: "All Properties", value: "ALL", icon: "🏘️" },
        { label: "Buy a Home", value: "BUY_HOME", icon: "🏠" },
        { label: "Rent a Home", value: "RENT_HOME", icon: "🔑" },
        { label: "Buy Land", value: "BUY_LAND", icon: "🌳" },
        { label: "PG / Co-living", value: "PG_COLIVING", icon: "🛏️" },
        { label: "Commercial Property", value: "COMMERCIAL", icon: "🏢" },
      ].map((category) => (
        <div className="col-6 col-md-4 col-xl-2" key={category.value}>
          <button
            type="button"
            className={`category-card ${
              selectedCategory === category.value ? "selected" : ""
            }`}
            onClick={() => {
              clearPropertyFilters();
              setSelectedCategory(category.value);
              setPage("All Properties");
            }}
          >
            <span className="category-icon">{category.icon}</span>
            <strong>{category.label}</strong>
          </button>
        </div>
      ))}
    </div>
  </section>

                {/* Property Overview Statistics */}
              <section className="manager-section mb-4">

                <div className="manager-section-heading">
                  <h5>Property Overview</h5>
                  <p>Monitor the status of your property portfolio.</p>
                </div>

                <div className="manager-stat-grid">

                  <ManagerStatCard
                    title="Total Properties"
                    value={stats.totalProperties}
                    icon={Building2}
                    color="blue"
                  />

                  <ManagerStatCard
                    title="Available Properties"
                    value={stats.availableProperties}
                    icon={CircleCheck}
                    color="green"
                  />

                  <ManagerStatCard
                    title="Sold Properties"
                    value={stats.soldProperties}
                    icon={BadgeCheck}
                    color="orange"
                  />

                  <ManagerStatCard
                    title="Rented Properties"
                    value={stats.rentedProperties}
                    icon={KeyRound}
                    color="purple"
                  />

                  <ManagerStatCard
                    title="Total Apartments"
                    value={stats.totalApartments}
                    icon={Building}
                    color="cyan"
                  />

                </div>
              </section>

                {/* Apartment and Flat Overview Statistics */}
                  <section className="manager-section mb-4">

                    <div className="manager-section-heading">
                      <h5>Apartment & Flat Overview</h5>
                      <p>Track individual apartment units and their availability.</p>
                    </div>

                    <div className="manager-stat-grid">

                      <ManagerStatCard
                        title="Total Flats"
                        value={stats.totalFlats}
                        icon={Building2}
                        color="blue"
                      />

                      <ManagerStatCard
                        title="Available Flats"
                        value={stats.availableFlats}
                        icon={DoorOpen}
                        color="green"
                      />

                      <ManagerStatCard
                        title="Sold Flats"
                        value={stats.soldFlats}
                        icon={BadgeCheck}
                        color="orange"
                      />

                      <ManagerStatCard
                        title="Rented Flats"
                        value={stats.rentedFlats}
                        icon={KeyRound}
                        color="purple"
                      />

                      <ManagerStatCard
                        title="Flats for Sale"
                        value={stats.flatsForSale}
                        icon={Tags}
                        color="cyan"
                      />

                      <ManagerStatCard
                        title="Flats for Rent"
                        value={stats.flatsForRent}
                        icon={House}
                        color="pink"
                      />

                    </div>
                  </section>

                {/* Management Overview Statistics */}
                      <section className="manager-section mb-4">

                        <div className="manager-section-heading">
                          <h5>Management Overview</h5>
                          <p>Monitor owners, tenants, enquiries and site visits.</p>
                        </div>

                        <div className="manager-stat-grid">

                          <ManagerStatCard
                            title="Total Owners"
                            value={stats.totalOwners}
                            icon={Users}
                            color="blue"
                          />

                          <ManagerStatCard
                            title="Total Tenants"
                            value={stats.totalTenants}
                            icon={UserRound}
                            color="purple"
                          />

                          <ManagerStatCard
                            title="Total Enquiries"
                            value={stats.totalEnquiries}
                            icon={MessageSquare}
                            color="orange"
                          />

                          <ManagerStatCard
                            title="Total Site Visits"
                            value={stats.totalSiteVisits}
                            icon={CalendarDays}
                            color="cyan"
                          />

                        </div>
                      </section>
              </>
            )}

            {/* Unified property management page. */}
            {page === "All Properties" && (
              <>
                <div className="panel mb-4">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
                    <div>
                      <h5 className="mb-1">Manage Properties</h5>
                      <small className="text-secondary">
                        Add, search, update and remove property records.
                      </small>
                    </div>

                    <button className="btn btn-primary" onClick={openNewPropertyForm}>
                      + Add Property
                    </button>
                  </div>
                    
                  {/* Property catalogue search and filters */}
                  {/* Compact property search and filtering section */}
<div className="manager-property-toolbar">

  {/* Search bar and toolbar action buttons */}
  <div className="manager-toolbar-top">

    {/* Property search input with search icon */}
    <div className="manager-search-wrapper">
      <Search size={18} className="manager-search-icon" />

      <input
        type="text"
        className="form-control manager-search-input"
        placeholder="Search properties..."
        aria-label="Search properties"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
    </div>

    {/* Compact sorting icon and dropdown menu */}
    <div className="manager-sort-wrapper">

      <button
        type="button"
        className={`manager-toolbar-icon ${
          sortOrder !== "default" ? "active" : ""
        }`}
        title="Sort properties"
        aria-label="Sort properties"
        aria-expanded={showSortMenu}
        onClick={() => setShowSortMenu((open) => !open)}
      >
        <ArrowDownWideNarrow size={19} />
      </button>

      {/* Display sorting options only when opened */}
      {showSortMenu && (
        <div className="manager-sort-popup">

          <div className="manager-sort-heading">
            Sort Properties
          </div>

          {[
            ["default", "Default Order"],
            ["az", "Name: A to Z"],
            ["za", "Name: Z to A"],
            ["priceLow", "Price: Low to High"],
            ["priceHigh", "Price: High to Low"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`manager-sort-option ${
                sortOrder === value ? "selected" : ""
              }`}
              onClick={() => {
                setSortOrder(value);
                setShowSortMenu(false);
              }}
            >
              <span>{label}</span>

              {sortOrder === value && (
                <span className="manager-sort-check">✓</span>
              )}
            </button>
          ))}

        </div>
      )}

    </div>

    {/* Small reset icon instead of large Clear Filters button */}
    <button
      type="button"
      className="manager-toolbar-icon"
      title="Clear all filters"
      aria-label="Clear all filters"
      onClick={() => {
        clearPropertyFilters();
        setShowSortMenu(false);
      }}
    >
      <RotateCcw size={18} />
    </button>

  </div>

  {/* Property filter dropdowns */}
  <div className="manager-filter-grid">

    {/* Filter by property category */}
    <select
      className="form-select"
      aria-label="Property category"
      value={selectedCategory}
      onChange={(event) =>
        setSelectedCategory(event.target.value)
      }
    >
      <option value="ALL">All Categories</option>
      <option value="BUY_HOME">Buy a Home</option>
      <option value="RENT_HOME">Rent a Home</option>
      <option value="BUY_LAND">Buy Land</option>
      <option value="PG_COLIVING">PG / Co-living</option>
      <option value="COMMERCIAL">Commercial Property</option>
    </select>

    {/* Filter by property type */}
    <select
      className="form-select"
      aria-label="Property type"
      value={typeFilter}
      onChange={(event) =>
        setTypeFilter(event.target.value)
      }
    >
      <option value="">All Types</option>

      {availablePropertyTypes.map((type) => (
        <option key={type} value={type}>
          {type}
        </option>
      ))}
    </select>

    {/* Filter by state */}
    <select
      className="form-select"
      aria-label="State"
      value={stateFilter}
      onChange={(event) => {
        setStateFilter(event.target.value);
        setCityFilter("");
      }}
    >
      <option value="">All States</option>

      {availableStates.map((state) => (
        <option key={state} value={state}>
          {state}
        </option>
      ))}
    </select>

    {/* Filter cities based on the selected state */}
    <select
      className="form-select"
      aria-label="City"
      value={cityFilter}
      onChange={(event) =>
        setCityFilter(event.target.value)
      }
    >
      <option value="">All Cities</option>

      {availableCities.map((city) => (
        <option key={city} value={city}>
          {city}
        </option>
      ))}
    </select>

    {/* Filter by property availability status */}
    <select
      className="form-select"
      aria-label="Property status"
      value={statusFilter}
      onChange={(event) =>
        setStatusFilter(event.target.value)
      }
    >
      <option value="">All Statuses</option>

      {availableStatuses.map((status) => (
        <option key={status} value={status}>
          {status}
        </option>
      ))}
    </select>

  </div>

</div>
                </div>
                
                  <PropertyList
                    properties={sortedProperties}
                    searchTerm={searchTerm}
                    formatPrice={formatPrice}
                    onEdit={openEditPropertyForm}
                    onView={(property) =>
                      window.location.assign(`/properties/${property.id}`)
                    }
                    onDelete={deleteProperty}
                    onAdd={openNewPropertyForm}
                    propertyView={propertyView}
                    setPropertyView={setPropertyView}
                    setSelectedUnitProperty={setSelectedUnitProperty}
                  />
              </>
            )}

            {page === "Owners" && (
              <section className="panel">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
                  <div>
                    <h5 className="mb-1">Manage Owners</h5>
                    <small className="text-secondary">
                      Keep owner contact details up to date.
                    </small>
                  </div>

                  <button className="btn btn-primary" onClick={openNewOwnerForm}>
                    + Add Owner
                  </button>
                </div>

                {owners.length === 0 ? (
                  <EmptyState message="No owners have been added yet." />
                ) : (
                  <div className="table-responsive">
                    <table className="table table-hover align-middle">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Email</th>
                          <th>Phone</th>
                          <th>Address</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {owners.map((owner) => (
                          <tr key={owner.id}>
                            <td className="fw-semibold">{owner.name}</td>
                            <td>{owner.email}</td>
                            <td>{owner.phone}</td>
                            <td>{owner.address}</td>
                            <td>

                              <div className="d-flex gap-2">
                                <button
                                  className="btn btn-sm btn-outline-primary"
                                  onClick={() => openEditOwnerForm(owner)}
                                >
                                  Edit
                                </button>

                                <button
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => deleteOwner(owner.id)}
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
            )}
          </>
        )}

        {page === "Tenants" && (<Tenants />)}
        {page === "Enquiries" && <Enquiries />}
        {page === "Track Enquiry" && <EnquiryTracking />}
        {page === "Site Visits" && <SiteVisits properties={properties} />}
        {/* Agent Property Assignment Requests */}
        {page === "Business" && <><CompanySummary role="Manager"/><TeamBusiness manager/></>}
        {page === "Manage Assignments" && <AssignmentProperties manager />}
        {page === "Assignment Requests" && (<AssignmentRequests />)}
        {page === "Reports" && (<Reports
                            properties={properties}
                             owners={owners}
                             enquiries={enquiries}
                          siteVisits={siteVisits}/>)}
        {/* Open Settings with the selected profile mode */}
        {page === "Settings" && (
          <Settings
            key={profileMode}
            profileMode={profileMode}
          />
        )}
      </main>

      {showPropertyForm && (
        <div className="modal-backdrop-custom">
          <div className="form-dialog">
            <div className="d-flex justify-content-between align-items-center mb-4">
              <h5 className="mb-0">
                {editingPropertyId !== null ? "Edit Property" : "Add Property"}
              </h5>
              <button
                className="btn-close"
                onClick={() => setShowPropertyForm(false)}
                aria-label="Close"
              />
            </div>


            <form onSubmit={saveProperty}>
              <div className="mb-3">
                <label className="form-label">Property Name</label>
                <input
                  className="form-control"
                  required
                  maxLength={100}
                  value={propertyForm.propertyName}
                  onChange={(event) =>
                    setPropertyForm({ ...propertyForm, propertyName: event.target.value })
                  }
                  placeholder="e.g. Green Valley Apartment"
                />
              </div>

              <div className="mb-3">
                <label className="form-label">Property Type</label>
                <select
                  className="form-select"
                  value={propertyForm.propertyType}
                  onChange={(event) =>
                    setPropertyForm({ ...propertyForm, propertyType: event.target.value })
                  }

                >
                  <option>Apartment</option>
                  <option>House</option>
                  <option>Villa</option>
                  <option>Commercial</option>
                  <option>Land</option>
                </select>
              </div>

              <div className="mb-3">
                <label className="form-label">Address</label>
                <textarea
                  className="form-control"
                  required
                  rows="2"
                  value={propertyForm.address}
                  onChange={(event) =>
                    setPropertyForm({ ...propertyForm, address: event.target.value })
                  }

                  placeholder="Enter full property address"
                />
              </div>
                  
                

                    <div className="mb-3">
                      <label className="form-label">State</label>
                      <select
                        className="form-select"
                        required
                        value={propertyForm.state || ""}
                        
                        onChange={(event) => {
                          setPropertyForm({
                            ...propertyForm,
                            state: event.target.value,
                            city: "",
                          });
                        }}
                      >
                        <option value="">Select State</option>
                        <option value="Delhi">Delhi</option>
                        <option value="Goa">Goa</option>
                        <option value="Gujarat">Gujarat</option>
                        <option value="Karnataka">Karnataka</option>
                        <option value="Madhya Pradesh">Madhya Pradesh</option>
                        <option value="Maharashtra">Maharashtra</option>
                        <option value="Rajasthan">Rajasthan</option>
                        <option value="Telangana">Telangana</option>
                        <option value="Uttar Pradesh">Uttar Pradesh</option>
                      </select>
                    </div>
                    
                       <div className="mb-3">
                            <label className="form-label">City</label>
                            <select
                              className="form-select"
                              required
                              value={propertyForm.city || ""}
                              onChange={(event) =>
                                setPropertyForm({
                                  ...propertyForm,
                                  city: event.target.value,
                                })
                              }
                              disabled={!propertyForm.state}
                            >
                              <option value="">Select City</option>
                              {(stateCityMap[propertyForm.state] || []).map((city) => (
                                <option key={city} value={city}>
                                  {city}
                                </option>
                              ))}
                            </select>
                          </div>

  
                    <div className="mb-3">
                      <label className="form-label">PIN Code</label>
                      <input
                        type="text"
                        className="form-control"
                        required
                        maxLength={6}
                        pattern="[0-9]{6}"
                        title="Please enter a valid 6-digit PIN code"
                        value={propertyForm.pinCode || ""}
                        onChange={(event) =>
                          setPropertyForm({
                            ...propertyForm,
                            pinCode: event.target.value.replace(/\D/g, "").slice(0, 6),
                          })
                        }
                        placeholder="Enter 6-digit PIN code"
                      />
                    </div>


              
                <label className="form-label">Locality
                  <input className="form-control" maxLength={255} value={propertyForm.locality || ""}
                    onChange={(event) => setPropertyForm({ ...propertyForm, locality: event.target.value })} />
                </label>

                {(propertyForm.propertyType || "")
                  .toLowerCase()
                  .includes("apartment") && (
                    <div className="mb-3">
                      <label className="form-label">Total Units / Flats</label>
                      <input
                        type="number"
                        className="form-control"
                        value={propertyForm.totalUnits ?? 0}
                        readOnly
                      />
                      <small className="text-muted">
                        Automatically updated when flats are added or deleted in Manage Flats.
                      </small>
                    </div>
                  )}


              <div className="mb-3">
                <label className="form-label">Property Image URL</label>
                <input
                  type="url"
                  className="form-control"
                  placeholder="https://example.com/property.jpg"
                  value={propertyForm.imageUrl || ""}
                  onChange={(event) =>
                    setPropertyForm({ ...propertyForm, imageUrl: event.target.value })
                  }
                />

                <small className="text-secondary">Paste a direct link to the property photo.</small>
                {propertyForm.imageUrl && (
                  <img
                    src={propertyForm.imageUrl}
                    alt="Property preview"
                    style={{ width: 160, height: 100, objectFit: "cover", display: "block", marginTop: 12, borderRadius: 8 }}
                  />
                )}

              </div>
              <div className="mb-3">
                <label className="form-label">Price (₹)</label>
                <input
                  className="form-control"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={propertyForm.price}
                  onChange={(event) =>
                    setPropertyForm({ ...propertyForm, price: event.target.value })
                  }
                />
              </div>

              <div className="mb-4">
                <label className="form-label">Status</label>
                <select
                  className="form-select"
                  value={propertyForm.status}
                  onChange={(event) =>
                    setPropertyForm({ ...propertyForm, status: event.target.value })
                  }

                >
                  <option>Available</option>
                  <option>Rented</option>
                  <option>Sold</option>
                </select>
              </div>

              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => setShowPropertyForm(false)}
                >
                  Cancel
                </button>

                <button className="btn btn-primary" type="submit">
                  {editingPropertyId !== null ? "Save Changes" : "Add Property"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showOwnerForm && (
        <div className="modal-backdrop-custom">
          <div className="form-dialog">
            <div className="d-flex justify-content-between align-items-center mb-4">
              <h5 className="mb-0">
                {editingOwnerId !== null ? "Edit Owner" : "Add Owner"}
              </h5>
              <button
                className="btn-close"
                onClick={() => setShowOwnerForm(false)}
                aria-label="Close"
              />
            </div>

            <form onSubmit={saveOwner}>
              <div className="mb-3">
                <label className="form-label">Owner Name</label>
                <input
                  className="form-control"
                  required
                  maxLength={100}
                  value={ownerForm.name}
                  onChange={(event) =>
                    setOwnerForm({ ...ownerForm, name: event.target.value })
                  }
                  placeholder="Enter full name"
                />
              </div>

              <div className="mb-3">
                <label className="form-label">Email</label>
                <input
                  className="form-control"
                  type="email"
                  required
                  value={ownerForm.email}
                  onChange={(event) =>
                    setOwnerForm({ ...ownerForm, email: event.target.value })
                  }

                  placeholder="name@example.com"
                />
              </div>

              <div className="mb-3">
                <label className="form-label">Phone</label>
                <input
                  className="form-control"
                  type="tel"
                  required
                  pattern="[0-9+() -]{7,20}"
                  title="Enter a valid phone number"
                  value={ownerForm.phone}
                  onChange={(event) =>
                    setOwnerForm({ ...ownerForm, phone: event.target.value })
                  }

                  placeholder="Enter phone number"
                />
              </div>

              <div className="mb-4">
                <label className="form-label">Address</label>
                <textarea
                    className="form-control"
                    required
                    rows="2"
                    value={ownerForm.address}
                    onChange={(event) =>
                      setOwnerForm({
                        ...ownerForm,
                        address: event.target.value,
                      })
                    }
                    placeholder="Enter full owner address"
                  />
                </div>

              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => setShowOwnerForm(false)}
                >
                  Cancel
                </button>
                <button className="btn btn-primary" type="submit">
                  {editingOwnerId !== null ? "Save Changes" : "Add Owner"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Shared chatbot used on the homepage and dashboard. */}
      <Chatbot />
          </div>
  
  );
  }
    // Reusable statistics card for the Manager Dashboard.
    // Displays dynamic values received from the backend API.
          function ManagerStatCard({
            title,
            value,
            icon: Icon,
            color = "blue",
          }) {
            return (
              <div className="manager-stat-card">

                <div className={`manager-stat-icon manager-icon-${color}`}>
                  <Icon size={24} strokeWidth={2} />
                </div>

                <div className="manager-stat-content">

                  <p className="manager-stat-label">
                    {title}
                  </p>

                  <h3 className="manager-stat-value">
                    {value == null
                      ? "—"
                      : typeof value === "number"
                        ? value.toLocaleString("en-IN")
                        : value}
                  </h3>

                </div>

              </div>
            );
          }

        function PropertyList({
          properties,
          searchTerm,
          formatPrice,
          onEdit,
          onView,
          onDelete,
          onAdd,
          compact = false,
          propertyView,
          setPropertyView,
            selectedCategory = "ALL",
        }) {  


           const categoryFilteredProperties = filterPropertiesByCategory(
  properties,
  selectedCategory
);

    const term = (searchTerm || "").trim().toLowerCase();

      const filteredProperties = categoryFilteredProperties.filter((property) => {
        return (
          !term ||
          property.propertyName?.toLowerCase().includes(term) ||
          property.name?.toLowerCase().includes(term) ||
          property.address?.toLowerCase().includes(term) ||
          property.propertyType?.toLowerCase().includes(term) ||
          property.type?.toLowerCase().includes(term) ||
          property.intent?.toLowerCase().includes(term)
        );
      });

// Display all matching properties in the full catalogue.
const shownProperties = compact ? filteredProperties.slice(0, 6) : filteredProperties;
  return (
    <section className="panel">

      
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3">
        <div>
          <h5 className="mb-1">Properties</h5>
          <small className="text-secondary">
            {compact ? "Recently listed properties" : "Property records"}
          </small>
      </div>


            <div className="d-flex align-items-center gap-3 flex-wrap">
            <div className="property-view-toggle">
            <button
              type="button"
              className={`view-toggle-btn ${
                propertyView === "list" ? "active" : ""
              }`}
              onClick={() => setPropertyView("list")}
              title="List View"
              aria-label="List View"
            >
              ☰ 
            </button>

            <button
              type="button"
              className={`view-toggle-btn ${
                propertyView === "card" ? "active" : ""
              }`}
              onClick={() => setPropertyView("card")}
              title="Card View"
              aria-label="Card View"
            >
              ▦
            </button>
          </div>

    <span className="badge bg-light text-primary">
      {shownProperties.length} properties
    </span>
  </div>
</div>

{shownProperties.length === 0 ? (
  <EmptyState
    message="No properties found. Add your first property to get started."
    action={
      <button className="btn btn-primary" onClick={onAdd}>
        + Add Property
      </button>
    }
  />
) : propertyView === "list" ? (
  <div className="table-responsive">
    <table className="table table-hover align-middle">
      <thead>
        <tr>
          <th>Image</th>
          <th>Property</th>
          <th>Type</th>
          <th>Total Units</th>
          <th>Address</th>
          <th>Price</th>
          <th>Status</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {shownProperties.map((property) => (
          <tr key={property.id}>
            <td>
              <img
                src={property.imageUrl || getPropertyImage(property)}
                alt={property.propertyName || "Property"}
                className="property-thumbnail"
                loading="lazy"
              />
            </td>
            <td className="fw-semibold">
              {property.propertyName || property.name}
            </td>
            <td>{property.propertyType || property.type}</td>

            
            <td>
              {(property.propertyType || property.type || "")
                .toLowerCase()
                .includes("apartment")
                ? property.totalUnits != null && property.totalUnits !== ""
                  ? `${property.totalUnits} Flats`
                  : "Not specified"
                : "N/A"}
            </td>


            <td>{property.address}</td>
            <td>{formatPrice(property.price)}</td>
            <td>
              <span
                className={`badge ${
                  property.status?.toLowerCase() === "available"
                    ? "bg-success"
                    : "bg-secondary"
                }`}
              >
                {property.status || "Available"}
              </span>
            </td>
            <td>
              <div className="property-actions">
                <button
                  className="btn btn-sm btn-info"
                  onClick={() => onView(property)}
                >
                  View Details
                </button>



                <button
                  className="btn btn-sm btn-outline-primary"
                  onClick={() => onEdit(property)}
                >
                  Edit
                </button>
                <button
                  className="btn btn-sm btn-outline-danger"
                  onClick={() => onDelete(property.id)}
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
) : (
  <div className="row g-3">
    {shownProperties.map((property) => (
      <div className="col-12 col-md-6 col-xl-4" key={property.id}>
        <div className="property-grid-card">
          <img
            src={property.imageUrl || getPropertyImage(property)}
            alt={property.propertyName || "Property"}
            className="property-thumbnail"
            loading="lazy"
            onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.src = "/images/property-placeholder.png";
          }}
          />
          <h5 className="mt-3">
            {property.propertyName || property.name}
          </h5>
          <p>{property.address}</p>
          <h5>{formatPrice(property.price)}</h5>
          <span
            className={`badge ${
              property.status?.toLowerCase() === "available"
                ? "bg-success"
                : "bg-secondary"
            }`}
          >
            {property.status || "Available"}
          </span>
          <div className="d-flex flex-wrap gap-2 mt-3">
            <button
              className="btn btn-info"
              onClick={() => onView(property)}
            >
              View Details
            </button>

            <button
              className="btn btn-outline-primary"
              onClick={() => onEdit(property)}
            >
              Edit
            </button>
            <button
              className="btn btn-outline-danger"
              onClick={() => onDelete(property.id)}
            >
              Delete
            </button>

          </div>
        </div>
      </div>
    ))}
  </div>
)}


    </section>
  );
}

function EmptyState({ message, action }) {
  return (
    <div className="empty-state">
      <p>{message}</p>
      {action}
    </div>
  );
}



export default ManagerDashboard;
