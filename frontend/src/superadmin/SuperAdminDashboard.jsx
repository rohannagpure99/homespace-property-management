import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, Building2, ArrowLeftRight,
  BadgeIndianRupee, ClipboardList, CreditCard, Settings,
  Menu, X, UserRound, ChevronDown, LogOut, Pencil,
  Mail, ShieldCheck, ArrowLeft, Search, Eye, MoreHorizontal, RefreshCw, Save, AlertCircle, UserCog,
} from "lucide-react";

// Import the Super Admin modules.
import Properties from "./Properties/Properties";
import Transactions from "./Transactions/Transactions";
import Commissions from "./Commissions/Commissions";
import ListingPlans from "./ListingPlans/ListingPlans";
import Payments from "./Payments/Payments";
import SettingsPage from "./Settings/Settings";
import Overview from "./Overview/Overview";
// Import the shared property assignment request module.
import AssignmentRequests from "../manager/AssignmentRequests";

import "./SuperAdminDashboard.css";

// Sidebar items for the Super Admin dashboard.
const menuItems = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "User Management", icon: Users },
  { label: "Properties", icon: Building2 },
  { label: "Assignment Requests", icon: ClipboardList },
  { label: "Transactions", icon: ArrowLeftRight },
  { label: "Commissions", icon: BadgeIndianRupee },
  { label: "Listing Plans", icon: ClipboardList },
  { label: "Payments", icon: CreditCard },
  { label: "Settings", icon: Settings },
];

function SuperAdminDashboard() {
  const navigate = useNavigate();

  // Track which page is open inside the dashboard.
  const [activePage, setActivePage] = useState("Overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Sidebar width can be changed by dragging its right edge.
  const [sidebarWidth, setSidebarWidth] = useState(280);
  const resizeCleanup = useRef(null);
  const iconsOnly = sidebarWidth < 170;

  // Profile menu is separate from the sidebar menu.
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const userEmail = localStorage.getItem("email") || "Email unavailable";
  const initials = userEmail !== "Email unavailable"
    ? userEmail.charAt(0).toUpperCase()
    : "A";
   
      // Store the profile details received from Spring Boot.
  const [profile, setProfile] = useState({
      name: "",
      email: "",
      phone: "",
      role: "",
    });

    // Store the editable profile fields.
    const [profileForm, setProfileForm] = useState({
      name: "",
      phone: "",
    });

  // Track profile loading, saving and errors.
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
    

  // Registered users returned by the Super Admin-only API.
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("ALL");
  const [selectedUser, setSelectedUser] = useState(null);
  const [roleDraft, setRoleDraft] = useState("USER");
  const [roleSaving, setRoleSaving] = useState(false);
  const [roleMessage, setRoleMessage] = useState("");
  const [roleError, setRoleError] = useState("");
  const [usersRefreshKey, setUsersRefreshKey] = useState(0);
  const [actionMenuId, setActionMenuId] = useState(null);
  const roles = ["SUPER_ADMIN", "ADMIN", "MANAGER", "AGENT", "VIEWER", "USER"];
  const superAdminCount = users.filter((user) => user.role === "SUPER_ADMIN").length;
  const regularUserCount = users.filter((user) => user.role === "USER").length;

  // Show a user's details without assuming that a display name exists in the database.
  function openUserDetails(user) {
    setSelectedUser(user);
    setRoleDraft(user.role);
    setRoleMessage("");
    setRoleError("");
    setActionMenuId(null);
  }

  // The backend must authorize this request and protect the last Super Admin.
  async function saveUserRole() {
    if (!selectedUser || roleDraft === selectedUser.role) return;
    if (selectedUser.role === "SUPER_ADMIN" && roleDraft !== "SUPER_ADMIN" && superAdminCount <= 1) {
      setRoleError("You cannot remove the last Super Admin.");
      return;
    }
    if (!window.confirm(`Change ${selectedUser.email}'s role to ${roleDraft.replaceAll("_", " ")}?`)) return;

    setRoleSaving(true);
    setRoleError("");
    setRoleMessage("");
    try {
      const token = localStorage.getItem("token");
      if (!token) throw new Error("Your session has expired. Please log in again.");
      const response = await fetch(`http://localhost:8080/api/users/${selectedUser.id}/role`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ role: roleDraft }),
      });
      const body = await response.text();
      let data = {};
      try { data = body ? JSON.parse(body) : {}; } catch { /* Server returned plain text. */ }
      if (!response.ok) {
        if (response.status === 404 || response.status === 405) {
          throw new Error("Role updates are not enabled on the backend yet. Add the secured PUT /api/users/{id}/role endpoint.");
        }
        throw new Error(data.message || (response.status === 403 ? "Only a Super Admin can change roles." : "Unable to update this role."));
      }
      // Refresh the list from the database rather than trusting the submitted role.
      setUsersRefreshKey((key) => key + 1);
      setSelectedUser(null);
      setRoleMessage("User role updated. Refreshing users...");
    } catch (error) {
      setRoleError(error.message || "Unable to update the role.");
    } finally {
      setRoleSaving(false);
    }
  }

  // Only show users that match the selected search and role.
  const filteredUsers = users.filter((user) => {
    const matchesSearch = user.email.toLowerCase().includes(userSearch.trim().toLowerCase())
      || String(user.id).includes(userSearch.trim());
    const matchesRole = userRoleFilter === "ALL" || user.role === userRoleFilter;
    return matchesSearch && matchesRole;
  });

  // Load the user list using the JWT issued at login.
  useEffect(() => {
    let cancelled = false;

    async function loadUsers() {
      try {
        const token = localStorage.getItem("token");
        if (!token) throw new Error("Please log in again.");

        const response = await fetch("http://localhost:8080/api/users", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (response.status === 401 || response.status === 403) {
          throw new Error("Access denied. Please log in with your Super Admin account.");
        }
        if (!response.ok) throw new Error("Unable to load registered users.");

        const data = await response.json();
        if (!Array.isArray(data)) throw new Error("Unexpected user list response.");
        if (!cancelled) {
          setUsers(data);
          setUsersError("");
        }
      } catch (error) {
        if (!cancelled) setUsersError(error.message);
      } finally {
        if (!cancelled) setUsersLoading(false);
      }
    }

    loadUsers();
    return () => { cancelled = true; };
  }, [usersRefreshKey]);

  // Begin dragging the sidebar's right edge.
  function startSidebarResize(event) {
    if (event.button !== 0 || window.innerWidth <= 768) return;
    event.preventDefault();

    const startX = event.clientX;
    const startWidth = sidebarWidth;

    function handlePointerMove(moveEvent) {
      const newWidth = startWidth + moveEvent.clientX - startX;
      setSidebarWidth(Math.max(76, Math.min(420, newWidth)));
    }

    function stopSidebarResize() {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopSidebarResize);
      window.removeEventListener("pointercancel", stopSidebarResize);
      resizeCleanup.current = null;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    }

    resizeCleanup.current?.();
    resizeCleanup.current = stopSidebarResize;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopSidebarResize);
    window.addEventListener("pointercancel", stopSidebarResize);
  }

  // Remove drag listeners when leaving the dashboard.
  useEffect(() => {
    return () => resizeCleanup.current?.();
  }, []);

  // Close the profile menu when clicking outside or pressing Escape.
  useEffect(() => {
    if (!profileMenuOpen) return;

    function handleOutsideClick(event) {
      if (!profileMenuRef.current?.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") setProfileMenuOpen(false);
    }

    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [profileMenuOpen]);


    
  // Load the logged-in user's profile from Spring Boot.
  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      try {
        // Get the JWT saved after login.
        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error("Please log in again.");
        }

        // Request the profile of the authenticated user.
        const response = await fetch(
          "http://localhost:8080/api/settings/profile",
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load profile.");
        }

        if (cancelled) return;

        // Save the actual database details.
        setProfile({
          name: data.name || "",
          email: data.email || "",
          phone: data.phone || "",
          role: data.role || "",
        });

        // Fill the form with the existing details.
        setProfileForm({
          name: data.name || "",
          phone: data.phone || "",
        });

        setProfileError("");
      } catch (error) {
        if (!cancelled) {
          setProfileError(error.message);
        }
      } finally {
        if (!cancelled) {
          setProfileLoading(false);
        }
      }
    }

    loadProfile();

    // Avoid updating state after the component unmounts.
    return () => {
      cancelled = true;
    };
  }, []);


  // Open a dashboard section and close any open menus.
  function openPage(page) {
    setActivePage(page);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  }

  // Remove locally saved login details and return to login.
  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("email");
    localStorage.removeItem("role");
    sessionStorage.removeItem("manageFlatsPropertyId");
    setProfileMenuOpen(false);
    navigate("/login", { replace: true });
  }


    
// Save the updated administrator profile to the database.
async function handleSaveProfile(event) {
  event.preventDefault();

  // Remove unnecessary spaces from the form values.
  const name = profileForm.name.trim();
  const phone = profileForm.phone.trim();

  if (!name || !phone) {
    setProfileError("Name and mobile number are required.");
    return;
  }

  setProfileSaving(true);
  setProfileError("");
  setProfileSuccess("");

  try {
    // Get the login token saved after authentication.
    const token = localStorage.getItem("token");

    if (!token) {
      throw new Error("Please log in again.");
    }

    // Send the updated details to Spring Boot.
    const response = await fetch(
      "http://localhost:8080/api/settings/profile",
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name, phone }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to update profile.");
    }

    // Update the profile information displayed on the page.
    setProfile({
      name: data.name,
      email: data.email,
      phone: data.phone,
      role: data.role,
    });

    setProfileForm({
      name: data.name,
      phone: data.phone,
    });

    setProfileSuccess("Profile updated successfully.");
  } catch (error) {
    setProfileError(error.message || "Unable to update profile.");
  } finally {
    setProfileSaving(false);
  }
}


  return (
    <div
      className={`superadmin-layout ${iconsOnly ? "superadmin-icons-only" : ""}`}
      style={{ "--superadmin-sidebar-width": `${sidebarWidth}px` }}
    >
      {/* Button to open the sidebar on mobile screens. */}
      <button
        type="button"
        className="superadmin-mobile-toggle"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        aria-label="Toggle navigation menu"
      >
        {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
      </button>

      {/* Left sidebar: logo, navigation, footer and resize handle. */}
      <aside className={`superadmin-sidebar ${mobileMenuOpen ? "superadmin-sidebar-open" : ""}`}>
        <div
          className="superadmin-resize-handle"
          onPointerDown={startSidebarResize}
          role="separator"
          aria-label="Resize Super Admin sidebar"
          aria-orientation="vertical"
          title="Drag left or right to resize"
        >
          <span className="superadmin-resize-grip" />
        </div>

        <div className="superadmin-brand">
          <img src="/images/logo.png" alt="HomeSpace" className="superadmin-logo" />
        </div>

        <div className="superadmin-menu-heading">SUPER ADMIN</div>
        <nav aria-label="Super Admin navigation">
          {menuItems.map(({ label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              title={label}
              className={`superadmin-nav-item ${activePage === label ? "active" : ""}`}
              onClick={() => openPage(label)}
            >
              <Icon size={20} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="superadmin-footer">
          <strong>Real Estate Portal</strong>
          <p>Property management made simple</p>
        </div>
      </aside>

      {/* Main area with header, profile menu and page content. */}
      <main className="superadmin-main">
        <header className="superadmin-header">
          <div className="superadmin-heading">
            <h1>Super Admin Dashboard</h1>
            <p>Manage your HomeSpace platform</p>
          </div>

          <div className="superadmin-header-actions">
            <span className="superadmin-role">SUPER ADMIN</span>

            {/* Profile circle in the top-right corner. */}
            <div className="superadmin-profile-wrapper" ref={profileMenuRef}>
              <button
                type="button"
                className="superadmin-profile-button"
                onClick={() => setProfileMenuOpen((open) => !open)}
                aria-label="Open profile menu"
                aria-expanded={profileMenuOpen}
                aria-haspopup="true"
              >
                <span className="superadmin-profile-circle">{initials}</span>
                <ChevronDown size={17} />
              </button>

              {/* Dropdown options for the signed-in account. */}
              {profileMenuOpen && (
                <div className="superadmin-profile-dropdown">
                  <div className="superadmin-profile-info">
                    <span className="superadmin-profile-circle large">{initials}</span>
                    <div>
                      <strong>Super Admin</strong>
                      <small>{userEmail}</small>
                    </div>
                  </div>

                  <button type="button" onClick={() => openPage("View Profile")}>
                    <UserRound size={18} /> View Profile
                  </button>
                  <button type="button" onClick={() => openPage("Edit Profile")}>
                    <Pencil size={18} /> Edit Profile
                  </button>
                  <button type="button" onClick={() => openPage("Settings")}>
                    <Settings size={18} /> Account Settings
                  </button>
                  <div className="superadmin-profile-divider" />
                  <button type="button" className="superadmin-logout-button" onClick={handleLogout}>
                    <LogOut size={18} /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Overview uses the existing user list plus live property and transaction APIs. */}
        {activePage === "Overview" ? (
          <Overview
            users={users}
            usersLoading={usersLoading}
            usersError={usersError}
            onRefreshUsers={() => {
              setUsersLoading(true);
              setUsersRefreshKey((key) => key + 1);
            }}
          />
        ) : activePage === "User Management" ? (
          <section className="superadmin-users-page">
            <div className="superadmin-users-heading">
              <div>
                <span className="superadmin-users-eyebrow">PLATFORM ADMINISTRATION</span>
                <h2>User Management</h2>
                <p>Find accounts, review access, and manage platform roles.</p>
              </div>
              <button type="button" className="superadmin-users-refresh" onClick={() => {
                setUsersLoading(true);
                setUsersRefreshKey((key) => key + 1);
              }}>
                <RefreshCw size={17} /> Refresh users
              </button>
            </div>

            <div className="superadmin-user-metrics">
              <article className="superadmin-user-metric">
                <span className="superadmin-metric-icon"><Users size={21} /></span>
                <span>Total users</span>
                <strong>{usersLoading ? "—" : users.length}</strong>
                <small>Registered accounts</small>
              </article>
              <article className="superadmin-user-metric">
                <span className="superadmin-metric-icon"><ShieldCheck size={21} /></span>
                <span>Super admins</span>
                <strong>{usersLoading ? "—" : superAdminCount}</strong>
                <small>Full platform access</small>
              </article>
              <article className="superadmin-user-metric">
                <span className="superadmin-metric-icon"><UserRound size={21} /></span>
                <span>Regular users</span>
                <strong>{usersLoading ? "—" : regularUserCount}</strong>
                <small>Standard user accounts</small>
              </article>
            </div>

            <div className="superadmin-user-directory">
              <div className="superadmin-directory-heading">
                <div><h3>All users</h3><p>Accounts registered on HomeSpace</p></div>
                <span className="superadmin-directory-total">{users.length} accounts</span>
              </div>
              <div className="superadmin-users-toolbar">
                <label className="superadmin-user-search">
                  <Search size={19} />
                  <input type="search" aria-label="Search users by email or ID"
                    placeholder="Search by email or user ID" value={userSearch}
                    onChange={(event) => setUserSearch(event.target.value)} />
                </label>
                <select aria-label="Filter users by role" value={userRoleFilter}
                  onChange={(event) => setUserRoleFilter(event.target.value)}>
                  <option value="ALL">All roles</option>
                  {roles.map((role) => <option key={role} value={role}>{role.replaceAll("_", " ")}</option>)}
                </select>
              </div>
              {roleMessage && <p role="status" className="superadmin-user-success">{roleMessage}</p>}
              {usersLoading ? (
                <div className="superadmin-user-empty" role="status">Loading registered users...</div>
              ) : usersError ? (
                <div className="superadmin-user-empty" role="alert">{usersError}</div>
              ) : (
                <>
                  <div className="superadmin-users-count">Showing {filteredUsers.length} of {users.length} users</div>
                  <div className="superadmin-users-table-wrap">
                    <table className="superadmin-users-table">
                      <thead><tr><th scope="col">User</th><th scope="col">User ID</th><th scope="col">Role</th><th scope="col">Actions</th></tr></thead>
                      <tbody>
                        {filteredUsers.length === 0 ? (
                          <tr><td colSpan={4} className="superadmin-no-results">No users match your search or filter.</td></tr>
                        ) : filteredUsers.map((user) => (
                          <tr key={user.id}>
                            <td><div className="superadmin-user-identity">
                              <span className="superadmin-user-avatar">{(user.email || "U").charAt(0).toUpperCase()}</span>
                              <div><strong>{user.email?.split("@")[0] || "User"}</strong><small>{user.email}</small></div>
                            </div></td>
                            <td className="superadmin-user-id">#{user.id}</td>
                            <td><span className={`superadmin-user-role-tag ${user.role === "SUPER_ADMIN" ? "is-admin" : ""}`}>{user.role.replaceAll("_", " ")}</span></td>
                            <td><div className="superadmin-user-actions">
                              <button type="button" className="superadmin-user-view" onClick={() => openUserDetails(user)}><Eye size={16} /> View</button>
                              <div className="superadmin-user-menu-wrap">
                                <button type="button" className="superadmin-user-more" aria-label={`Actions for ${user.email}`}
                                  aria-expanded={actionMenuId === user.id}
                                  onClick={() => setActionMenuId(actionMenuId === user.id ? null : user.id)}><MoreHorizontal size={19} /></button>
                                {actionMenuId === user.id && <div className="superadmin-user-menu">
                                  <button type="button" onClick={() => openUserDetails(user)}><UserCog size={16} /> View / manage role</button>
                                </div>}
                              </div>
                            </div></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            {selectedUser && (
              <div className="superadmin-user-modal-backdrop" onMouseDown={(event) => {
                if (event.target === event.currentTarget && !roleSaving) setSelectedUser(null);
              }}>
                <section className="superadmin-user-modal" role="dialog" aria-modal="true" aria-labelledby="superadmin-user-modal-title">
                  <div className="superadmin-user-modal-header">
                    <div><span className="superadmin-users-eyebrow">ACCOUNT DETAILS</span><h3 id="superadmin-user-modal-title">User profile</h3></div>
                    <button type="button" aria-label="Close user profile" disabled={roleSaving} onClick={() => setSelectedUser(null)}><X size={20} /></button>
                  </div>
                  <div className="superadmin-user-modal-identity">
                    <span className="superadmin-user-avatar large">{(selectedUser.email || "U").charAt(0).toUpperCase()}</span>
                    <div><strong>{selectedUser.email?.split("@")[0] || "User"}</strong><small>{selectedUser.email}</small></div>
                  </div>
                  <div className="superadmin-user-detail-grid">
                    <div><small>User ID</small><strong>#{selectedUser.id}</strong></div>
                    <div><small>Current role</small><strong>{selectedUser.role.replaceAll("_", " ")}</strong></div>
                  </div>
                  <label className="superadmin-user-role-label" htmlFor="superadmin-edit-role">Change user role</label>
                  <select id="superadmin-edit-role" value={roleDraft} disabled={roleSaving} onChange={(event) => setRoleDraft(event.target.value)}>
                    {roles.map((role) => <option key={role} value={role}>{role.replaceAll("_", " ")}</option>)}
                  </select>
                  <p className="superadmin-user-role-help">Role changes require Super Admin permission and are validated by the backend.</p>
                  {roleError && <p className="superadmin-user-error" role="alert"><AlertCircle size={17} /> {roleError}</p>}
                  <div className="superadmin-user-modal-footer">
                    <button type="button" className="superadmin-user-cancel" disabled={roleSaving} onClick={() => setSelectedUser(null)}>Cancel</button>
                    <button type="button" className="superadmin-primary-button" disabled={roleSaving || roleDraft === selectedUser.role} onClick={saveUserRole}>
                      <Save size={16} /> {roleSaving ? "Saving..." : "Save role"}
                    </button>
                  </div>
                </section>
              </div>
            )}
          </section>
        ) : activePage === "View Profile" ? (
          /* Profile information: read-only until a profile API is connected. */
          <section className="superadmin-panel superadmin-account-panel">
            <button type="button" className="superadmin-back-link" onClick={() => openPage("Overview")}>
              <ArrowLeft size={17} /> Back to Overview
            </button>
            <h2>My Profile</h2>
            <p>View your HomeSpace administrator account information.</p>

            <div className="superadmin-account-hero">
              <span className="superadmin-profile-circle extra-large">{initials}</span>
              <div>
                {/* Display the name received from the backend. */}
                  <h3>{profile.name || "Super Admin"}</h3>
                <span className="superadmin-account-role">SUPER ADMIN</span>
              </div>
            </div>

            <div className="superadmin-account-details">
              <div><Mail size={20} /><div><small>Email address</small>{/* Show the registered email address. */}
              <strong>{profile.email || userEmail}</strong></div></div>
              <div><ShieldCheck size={20} /><div><small>Account role</small><strong>Super Admin</strong></div></div>
              <div><UserRound size={20} /><div><small>Account type</small><strong>Administrator</strong></div></div>
            </div>

            <p className="superadmin-account-note">
              These details are currently shown from the login session. We'll connect
              the verified profile details to the backend in a later step.
            </p>
            <button type="button" className="superadmin-primary-button" onClick={() => openPage("Edit Profile")}>
              <Pencil size={17} /> Edit Profile
            </button>
          </section>
        ) : activePage === "Edit Profile" ? (
          /* Editing requires a backend endpoint; don't pretend to save data. */
          <section className="superadmin-panel superadmin-account-panel">
            <button type="button" className="superadmin-back-link" onClick={() => openPage("View Profile")}>
              <ArrowLeft size={17} /> Back to Profile
            </button>
            <h2>Edit Profile</h2>

            {/* Show the loading message while getting profile details. */}
            {profileLoading && <p>Loading your profile...</p>}

            {/* Show an error if the profile request fails. */}
            {profileError && (
              <p role="alert" className="superadmin-profile-error">
                {profileError}
              </p>
            )}

            {/* Show a message after a successful update. */}
            {profileSuccess && (
              <p role="status" className="superadmin-profile-success">
                {profileSuccess}
              </p>
            )}

            {/* Allow the administrator to edit their name and phone number. */}
            {/* Save the updated profile when the form is submitted. */}    
              <form onSubmit={handleSaveProfile}>
              <label htmlFor="admin-name">Full Name</label>
              <input
                id="admin-name"
                type="text"
                value={profileForm.name}
                onChange={(event) =>
                  setProfileForm({
                    ...profileForm,
                    name: event.target.value,
                  })
                }
                disabled={profileLoading || profileSaving}
              />

              <label htmlFor="admin-phone">Mobile Number</label>
              <input
                id="admin-phone"
                type="tel"
                value={profileForm.phone}
                onChange={(event) =>
                  setProfileForm({
                    ...profileForm,
                    phone: event.target.value,
                  })
                }
                disabled={profileLoading || profileSaving}
              />

              {/* Saving remains disabled until the backend update API is verified. */}
              <button type="submit" disabled>
                {profileSaving ? "Saving..." : "Save Changes (Coming Soon)"}
              </button>
            </form>
            <div className="superadmin-account-details">
              <div><Mail size={20} /><div><small>Current email</small>{/* Show the registered email address. */}
              <strong>{profile.email || userEmail}</strong></div></div>
            </div>
          </section>
              //other admin sections 
                ) : activePage === "Properties" ? (
                  // Display the Properties Management page.
                  <Properties />

                ) : activePage === "Transactions" ? (
                  // Display the Transactions Management page.
                  <Transactions />

                ) : activePage === "Assignment Requests" ? (
                  // Display agent property assignment requests.
                  // Super Admin can approve or reject pending requests.
                  <AssignmentRequests />

                ) : activePage === "Commissions" ? (
                  // Display the Commissions Management page.
                  <Commissions />

                ) : activePage === "Listing Plans" ? (
                  // Display the Listing Plans Management page.
                  <ListingPlans />

                ) : activePage === "Payments" ? (
                  // Display the Payments Management page.
                  <Payments />

                ) : activePage === "Settings" ? (
                  // Display the Settings page.
                  <SettingsPage />

                ) : (
                  // Show a fallback for any page that is not yet available.
                  <section className="superadmin-panel">
                    <h2>{activePage}</h2>
                    <p>This section is not available yet.</p>
                  </section>
                )}
      </main>

      {/* Backdrop closes the mobile navigation drawer. */}
      {mobileMenuOpen && (
        <button
          type="button"
          className="superadmin-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
    </div>
  );
}

export default SuperAdminDashboard;
