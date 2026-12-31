import { lazy, Suspense } from "react";
const CompanyPortal = lazy(() => import("./company/CompanyPortal"));
const BusinessDemo=lazy(()=>import("./superadmin/BusinessDemo.jsx"));
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
// 1. PUBLIC WEBSITE PAGES

const HomePage=lazy(()=>import("./public-site/HomePage"));
const AboutPage=lazy(()=>import("./public-site/AboutPage"));
const ContactPage=lazy(()=>import("./public-site/ContactPage"));
const CustomerSupportPage=lazy(()=>import("./public-site/CustomerSupportPage"));
const LocationsPage=lazy(()=>import("./public-site/LocationsPage"));
const PrivacyPolicyPage=lazy(()=>import("./public-site/PrivacyPolicyPage"));
const PropertySearchPage=lazy(()=>import("./public-site/PropertySearchPage"));
const PropertyTypesPage=lazy(()=>import("./public-site/PropertyTypesPage"));
const PropertyValuationPage=lazy(()=>import("./public-site/PropertyValuationPage"));
const TermsPage=lazy(()=>import("./public-site/TermsPage"));
const VerifiedListingsPage=lazy(()=>import("./public-site/VerifiedListingsPage"));
const PropertyDetails=lazy(()=>import("./public-site/PropertyDetails"));

// 2. AUTHENTICATION PAGES

const Login=lazy(()=>import("./auth/Login"));
const Register=lazy(()=>import("./auth/Register"));

// 3. ROLE-BASED ROUTE PROTECTION

// Uses the separate ProtectedRoute.jsx file.
// Checks login token and allowed user roles.

import ProtectedRoute from "./auth/ProtectedRoute";

// 4. EXISTING DASHBOARDS
const ManagerDashboard=lazy(()=>import("./manager/ManagerDashboard"));
const SuperAdminDashboard=lazy(()=>import("./superadmin/SuperAdminDashboard"));
const AgentDashboard=lazy(()=>import("./agent/AgentDashboard"));

// AgentDashboard and CustomerDashboard will be
// imported after we create those components.
// 5. MAIN APPLICATION CSS
import "./App.css";

// 6. MAIN HOMESPACE APPLICATION
function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<p role="status">Opening HomeSpace…</p>}>
      <Routes>
        {Object.entries({
          "/company/register":"apply", "/company/status":"status", "/company/login":"login", "/company/client":"client", "/company/reset":"reset",
          "/company/access":"redeem", "/company":"workspace", "/platform":"platform"
        }).map(([path,page])=><Route key={path} path={path} element={
          <Suspense fallback={<p>Opening HomeSpace…</p>}><CompanyPortal key={page} page={page}/></Suspense>
        }/>)}
        <Route path="/business-demo" element={<BusinessDemo />} />

        {/* PUBLIC WEBSITE - NO LOGIN REQUIRED*/}

        <Route path="/" element={<HomePage />} />

        <Route path="/about" element={<AboutPage />} />

        <Route path="/contact" element={<ContactPage />} />

        <Route
          path="/customer-support"
          element={<CustomerSupportPage />}
        />

        <Route path="/locations" element={<LocationsPage />} />

        <Route
          path="/privacy-policy"
          element={<PrivacyPolicyPage />}
        />

        <Route
          path="/property-search"
          element={<PropertySearchPage />}
        />

        <Route
          path="/property-types"
          element={<PropertyTypesPage />}
        />

        <Route
          path="/property-valuation"
          element={<PropertyValuationPage />}
        />

        <Route path="/terms" element={<TermsPage />} />

        <Route
          path="/verified-listings"
          element={<VerifiedListingsPage />}
        />

        {/* ============================================
            LOGIN AND REGISTRATION
        ============================================ */}

        <Route path="/login" element={<Login />} />

        <Route path="/register" element={<Register />} />

        {/* ============================================
            SUPER ADMIN DASHBOARD
            ACCESS: SUPER_ADMIN ONLY
        ============================================ */}

        <Route
          path="/superadmin"
          element={
            <ProtectedRoute allowedRoles={["SUPER_ADMIN"]}>
              <SuperAdminDashboard />
            </ProtectedRoute>
          }
        />

        {/* ============================================
            MANAGER DASHBOARD
            ACCESS: MANAGER ONLY
        ============================================ */}

        <Route
          path="/manager"
          element={
            <ProtectedRoute allowedRoles={["MANAGER"]}>
              <ManagerDashboard />
            </ProtectedRoute>
          }
        />

        {/* ============================================
            MANAGER PROPERTY MANAGEMENT
            ACCESS: MANAGER ONLY
        ============================================ */}

        <Route
          path="/properties"
          element={
            <ProtectedRoute allowedRoles={["MANAGER"]}>
              <ManagerDashboard />
            </ProtectedRoute>
          }
        />

        {/* ============================================
            PROPERTY DETAILS AND FLAT MANAGEMENT
            ACCESS: MANAGER ONLY
        ============================================ */}

        <Route
    path="/properties/:id"
    element={
        <ProtectedRoute allowedRoles={["MANAGER", "AGENT"]}>
            <PropertyDetails
                onManageFlats={(property) => {

                    // Store the selected property ID.
                    sessionStorage.setItem(
                        "manageFlatsPropertyId",
                        String(property.id)
                    );

                    // Open the appropriate dashboard.
                    const role = localStorage.getItem("role");

                    if (role === "AGENT") {
                        window.location.href = "/agent";
                    } else if (role === "MANAGER") {
                        window.location.href = "/manager";
                    }
                }}
            />
        </ProtectedRoute>
     }
    />

        {/* ============================================
            MANAGER ENQUIRIES
            ACCESS: MANAGER ONLY
        ============================================ */}

        <Route
          path="/enquiries"
          element={
            <ProtectedRoute allowedRoles={["MANAGER"]}>
              <ManagerDashboard />
            </ProtectedRoute>
          }
        />

        {/* ============================================
            MANAGER ENQUIRY TRACKING
            ACCESS: MANAGER ONLY
        ============================================ */}

        <Route
          path="/track-enquiry"
          element={
            <ProtectedRoute allowedRoles={["MANAGER"]}>
              <ManagerDashboard />
            </ProtectedRoute>
          }
        />

        {/* ============================================
            AGENT DASHBOARD 
        ============================================ */}

        <Route
            path="/agent"
            
            element={
              <ProtectedRoute allowedRoles={["AGENT"]}>
                <AgentDashboard />
              </ProtectedRoute>
            }
          />{import.meta.env.DEV && (
            <Route
              path="/agent-preview"
              element={<AgentDashboard />}
            />
          )}

        <Route path="/dashboard" element={
          <ProtectedRoute>
            <main className="auth-page homespace-login">
              <section className="auth-card">
                <h2>My HomeSpace</h2>
                <p>{localStorage.getItem("email")}</p>
                <nav className="company-links">
                  <a href="/property-search">Browse properties</a>
                  <a href="/company">Company workspace</a>
                  <a href="/customer-support">Get support</a>
                  <button type="button" className="auth-link" onClick={()=>{
                    ["token","email","role"].forEach(key=>localStorage.removeItem(key));
                    window.location.replace("/login");
                  }}>Sign out</button>
                </nav>
              </section>
            </main>
          </ProtectedRoute>
        } />
        {/* UNKNOWN URL REDIRECTION */}

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
