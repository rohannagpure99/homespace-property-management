
import { useEffect, useState } from "react";
import "./Settings.css";

const API = `${import.meta.env.VITE_API_URL || "http://localhost:8080"}/api`;

function Settings({
  role = "MANAGER",
  profileMode = "settings"
}) {
  // Prevent profile editing in View Profile mode.
  const isProfileReadOnly = profileMode === "view";  // Agents can manage their own account, not company-wide details.
  const isAgent = role === "AGENT";
  const [activeTab, setActiveTab] = useState("Profile");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");
  const [loading, setLoading] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [profile, setProfile] = useState({
    name: "",
    email: localStorage.getItem("email") || "",
    phone: "",
    role: "USER",
  });

  const [company, setCompany] = useState(() => {
    try {
      return {
        companyName: "HomeSpace",
        businessType: "Real Estate Agency",
        email: "",
        phone: "",
        website: "",
        address: "",
        city: "",
        state: "",
        pinCode: "",
        ...JSON.parse(localStorage.getItem("homespaceCompany") || "{}"),
      };
    } catch {
      return {
        companyName: "HomeSpace",
        businessType: "Real Estate Agency",
        email: "",
        phone: "",
        website: "",
        address: "",
        city: "",
        state: "",
        pinCode: "",
      };
    }
  });

  const [notifications, setNotifications] = useState(() => {
    try {
      return {
        newEnquiries: true,
        siteVisits: true,
        propertyUpdates: false,
        ...JSON.parse(
          localStorage.getItem("homespaceNotifications") || "{}"
        ),
      };
    } catch {
      return {
        newEnquiries: true,
        siteVisits: true,
        propertyUpdates: false,
      };
    }
  });

  const [preferences, setPreferences] = useState(() => {
    try {
      return {
        currency: "INR",
        dateFormat: "DD-MM-YYYY",
        theme: "Light",
        ...JSON.parse(
          localStorage.getItem("homespacePreferences") || "{}"
        ),
      };
    } catch {
      return {
        currency: "INR",
        dateFormat: "DD-MM-YYYY",
        theme: "Light",
      };
    }
  });

  // Apply the selected theme to the whole application.
  useEffect(() => {
    document.documentElement.setAttribute(
      "data-theme",
      preferences.theme === "Dark" ? "dark" : "light"
    );
  }, [preferences.theme]);

  // Load the logged-in user's profile from the backend.
  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      const token = localStorage.getItem("token");

      if (!token) {
        setMessageType("error");
        setMessage("Please log in to view your profile.");
        return;
      }

      try {
        const response = await fetch(`${API}/settings/profile`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load your profile."
          );
        }

        if (!cancelled) {
          setProfile((previous) => ({
            ...previous,
            name: data.name || "",
            email: data.email || previous.email,
            phone: data.phone || "",
            role: data.role || "USER",
          }));
        }
      } catch (error) {
        if (!cancelled) {
          setMessageType("error");
          setMessage(error.message || "Unable to load your profile.");
        }
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, []);

  function handleProfileChange(event) {
    const { name, value } = event.target;

    setProfile((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function handleCompanyChange(event) {
    const { name, value } = event.target;

    setCompany((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function showMessage(text, type = "success") {
    setMessage(text);
    setMessageType(type);
  }

  // Save the profile to the backend and other settings locally.
  async function handleSave() {

  // Prevent saving personal details in View Profile mode.
  if (activeTab === "Profile" && isProfileReadOnly) {
    return;
  }

  setMessage("");

    if (isAgent && activeTab === "Company") {
      showMessage("Company settings are not available to Agents.", "error");
      return;
    }

    if (activeTab === "Profile") {
      const token = localStorage.getItem("token");

      if (!token) {
        showMessage("Please log in again before saving your profile.", "error");
        return;
      }

      if (!profile.name.trim() || !profile.phone.trim()) {
        showMessage("Please enter your name and phone number.", "error");
        return;
      }

      setLoading(true);

      try {
        const response = await fetch(`${API}/settings/profile`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name: profile.name.trim(),
            phone: profile.phone.trim(),
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to save your profile."
          );
        }

        setProfile((previous) => ({
          ...previous,
          name: data.name ?? previous.name,
          email: data.email ?? previous.email,
          phone: data.phone ?? previous.phone,
          role: data.role ?? previous.role,
        }));

        showMessage("Profile updated successfully.");
      } catch (error) {
        showMessage(
          error.message || "Something went wrong while saving your profile.",
          "error"
        );
      } finally {
        setLoading(false);
      }

      return;
    }

    try {
      if (activeTab === "Company") {
        localStorage.setItem("homespaceCompany", JSON.stringify(company));
      }

      if (activeTab === "Notifications") {
        localStorage.setItem(
          "homespaceNotifications",
          JSON.stringify(notifications)
        );
      }

      if (activeTab === "Preferences") {
        localStorage.setItem(
          "homespacePreferences",
          JSON.stringify(preferences)
        );
      }

      showMessage(`${activeTab} settings saved successfully.`);
    } catch {
      showMessage("Unable to save settings in this browser.", "error");
    }
  }

  function handleReset() {
    if (activeTab === "Security") {
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setMessage("");
      return;
    }

    if (activeTab === "Profile") {
      // Reload the profile from the server instead of clearing it.
      setMessage("");
      window.location.reload();
      return;
    }

    if (activeTab === "Company") {
      try {
        const saved = JSON.parse(
          localStorage.getItem("homespaceCompany") || "{}"
        );

        setCompany({
          companyName: "HomeSpace",
          businessType: "Real Estate Agency",
          email: "",
          phone: "",
          website: "",
          address: "",
          city: "",
          state: "",
          pinCode: "",
          ...saved,
        });
      } catch {
        showMessage("Unable to restore company settings.", "error");
      }
    }

    if (activeTab === "Notifications") {
      try {
        setNotifications({
          newEnquiries: true,
          siteVisits: true,
          propertyUpdates: false,
          ...JSON.parse(
            localStorage.getItem("homespaceNotifications") || "{}"
          ),
        });
      } catch {
        showMessage("Unable to restore notification settings.", "error");
      }
    }

    if (activeTab === "Preferences") {
      try {
        setPreferences({
          currency: "INR",
          dateFormat: "DD-MM-YYYY",
          theme: "Light",
          ...JSON.parse(
            localStorage.getItem("homespacePreferences") || "{}"
          ),
        });
      } catch {
        showMessage("Unable to restore preferences.", "error");
      }
    }

    if (activeTab !== "Security") {
      setMessage("");
    }
  }

  function renderProfile() {
    return (
      <div className="settings-card">
        {/* Display heading according to the selected profile mode */}
            <h3>
              {profileMode === "view"
                ? "My Profile"
                : profileMode === "edit"
                  ? "Edit Profile"
                  : "Profile Settings"}
            </h3>

            <p>
              {isProfileReadOnly
                ? "View your personal account information."
                : "Manage your personal account information."}
            </p>

        <div className="settings-form-grid">
          <div className="settings-field">
              <label htmlFor="profile-name">Full Name</label>
              <input
                id="profile-name"
                type="text"
                name="name"
                value={profile.name}
                onChange={handleProfileChange}
                readOnly={isProfileReadOnly}
                placeholder="Enter your full name"
                autoComplete="name"
                required
              />
            </div>

          <div className="settings-field">
            <label htmlFor="profile-email">Email Address</label>
            <input
              id="profile-email"
              type="email"
              name="email"
              value={profile.email}
              readOnly
              placeholder="Your account email"
              autoComplete="email"
            />
          </div>

          <div className="settings-field">
            <label htmlFor="profile-phone">Phone Number</label>
             <input
                id="profile-phone"
                type="tel"
                name="phone"
                value={profile.phone}
                onChange={handleProfileChange}
                readOnly={isProfileReadOnly}
                placeholder="Enter your phone number"
                autoComplete="tel"
                required
              />
          </div>

          <div className="settings-field">
            <label htmlFor="profile-role">Role</label>
            <input
              id="profile-role"
              type="text"
              value={profile.role}
              readOnly
            />
          </div>
        </div>
      </div>
    );
  }

  function renderCompany() {
    return (
      <div className="settings-card">
        <h3>Company Settings</h3>
        <p>Manage your real estate business information.</p>

        <div className="settings-form-grid">
          <div className="settings-field">
            <label htmlFor="company-name">Company Name</label>
            <input
              id="company-name"
              name="companyName"
              value={company.companyName}
              onChange={handleCompanyChange}
            />
          </div>

          <div className="settings-field">
            <label htmlFor="business-type">Business Type</label>
            <select
              id="business-type"
              name="businessType"
              value={company.businessType}
              onChange={handleCompanyChange}
            >
              <option>Real Estate Agency</option>
              <option>Property Builder / Developer</option>
              <option>Property Management Company</option>
              <option>Rental Agency</option>
            </select>
          </div>

          <div className="settings-field">
            <label htmlFor="company-email">Company Email</label>
            <input
              id="company-email"
              type="email"
              name="email"
              value={company.email}
              onChange={handleCompanyChange}
              placeholder="company@example.com"
            />
          </div>

          <div className="settings-field">
            <label htmlFor="company-phone">Company Phone</label>
            <input
              id="company-phone"
              type="tel"
              name="phone"
              value={company.phone}
              onChange={handleCompanyChange}
              placeholder="Enter company phone"
            />
          </div>

          <div className="settings-field">
            <label htmlFor="company-website">Website</label>
            <input
              id="company-website"
              type="url"
              name="website"
              value={company.website}
              onChange={handleCompanyChange}
              placeholder="https://example.com"
            />
          </div>

          <div className="settings-field">
            <label htmlFor="company-address">Office Address</label>
            <input
              id="company-address"
              name="address"
              value={company.address}
              onChange={handleCompanyChange}
              placeholder="Enter office address"
            />
          </div>

          <div className="settings-field">
            <label htmlFor="company-city">City</label>
            <input
              id="company-city"
              name="city"
              value={company.city}
              onChange={handleCompanyChange}
              placeholder="Enter city"
            />
          </div>

          <div className="settings-field">
            <label htmlFor="company-state">State</label>
            <input
              id="company-state"
              name="state"
              value={company.state}
              onChange={handleCompanyChange}
              placeholder="Enter state"
            />
          </div>

          <div className="settings-field">
            <label htmlFor="company-pin">PIN Code</label>
            <input
              id="company-pin"
              name="pinCode"
              value={company.pinCode}
              onChange={handleCompanyChange}
              placeholder="Enter PIN code"
            />
          </div>
        </div>
      </div>
    );
  }

  function handlePasswordChange(event) {
    const { name, value } = event.target;
    setPasswordForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleChangePassword() {
    setMessage("");

    const token = localStorage.getItem("token");
    if (!token) {
      showMessage("Please log in again before changing your password.", "error");
      return;
    }

    const { currentPassword, newPassword, confirmPassword } = passwordForm;

    if (!currentPassword || !newPassword || !confirmPassword) {
      showMessage("Please complete all password fields.", "error");
      return;
    }

    if (newPassword.length < 8) {
      showMessage("Your new password must contain at least 8 characters.", "error");
      return;
    }

    if (newPassword !== confirmPassword) {
      showMessage("New password and confirmation do not match.", "error");
      return;
    }

    if (currentPassword === newPassword) {
      showMessage("Your new password must be different from your current password.", "error");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API}/auth/change-password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Unable to change your password.");
      }

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      showMessage(data.message || "Password changed successfully.");
    } catch (error) {
      showMessage(error.message || "Something went wrong while changing your password.", "error");
    } finally {
      setLoading(false);
    }
  }

  
function renderSecurity() {
  return (
    <div className="settings-card">
      <h3>Security</h3>
      <p>Change your password to keep your account secure.</p>

      <div className="settings-form-grid">
        {/* Current Password */}
        <div className="settings-field">
            <label htmlFor="current-password">Current Password</label>

            <div className="password-input-wrapper">
              <input
                id="current-password"
                type={showCurrentPassword ? "text" : "password"}
                name="currentPassword"
                value={passwordForm.currentPassword}
                onChange={handlePasswordChange}
                autoComplete="current-password"
                placeholder="Enter current password"
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() =>
                  setShowCurrentPassword((previous) => !previous)
                }
                aria-label={
                  showCurrentPassword ? "Hide password" : "Show password"
                }
              >
                {showCurrentPassword ? "🙈" : "👁"}
              </button>
            </div>
          </div>

        {/* New Password */}
        <div className="settings-field">
          <label htmlFor="new-password">
            New Password
          </label>

          <div className="password-input-wrapper">
            <input
              id="new-password"
              type={showNewPassword ? "text" : "password"}
              name="newPassword"
              value={passwordForm.newPassword}
              onChange={handlePasswordChange}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              minLength={8}
              required
            />

            <button
              type="button"
              className="password-toggle"
              onClick={() =>
                setShowNewPassword((previous) => !previous)
              }
              aria-label={
                showNewPassword
                  ? "Hide new password"
                  : "Show new password"
              }
            >
              {showNewPassword ? "🙈" : "👁"}
            </button>
          </div>
        </div>

        {/* Confirm New Password */}
        <div className="settings-field">
          <label htmlFor="confirm-password">
            Confirm New Password
          </label>

          <div className="password-input-wrapper">
            <input
              id="confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              name="confirmPassword"
              value={passwordForm.confirmPassword}
              onChange={handlePasswordChange}
              autoComplete="new-password"
              placeholder="Re-enter new password"
              minLength={8}
              required
            />

            <button
              type="button"
              className="password-toggle"
              onClick={() =>
                setShowConfirmPassword((previous) => !previous)
              }
              aria-label={
                showConfirmPassword
                  ? "Hide confirm password"
                  : "Show confirm password"
              }
            >
              {showConfirmPassword ? "🙈" : "👁"}
            </button>
          </div>
        </div>
      </div>

      <div className="settings-security-actions">
        <button
          type="button"
          className="settings-change-password-btn"
          onClick={handleChangePassword}
          disabled={loading}
        >
          {loading ? "Changing Password..." : "Change Password"}
        </button>
      </div>
    </div>
  );
}

  function renderPreferences() {
    return (
      <div className="settings-card">
        <h3>Portal Preferences</h3>
        <p>Choose your preferred display settings.</p>

        <div className="settings-form-grid">
          <div className="settings-field">
            <label htmlFor="currency">Currency</label>
           <select
              id="currency"
              value={preferences.currency}
              onChange={(event) => {
                const selectedCurrency = event.target.value;

                setPreferences((previous) => ({
                  ...previous,
                  currency: selectedCurrency,
                }));

                window.dispatchEvent(
                  new CustomEvent("homespaceCurrencyChange", {
                    detail: selectedCurrency,
                  })
                );
              }}
            >
              <option value="INR">Indian Rupee (₹)</option>
              <option value="USD">US Dollar ($)</option>
            </select>
          </div>

          <div className="settings-field">
            <label htmlFor="date-format">Date Format</label>
            <select
              id="date-format"
              value={preferences.dateFormat}
              onChange={(event) =>
                setPreferences((previous) => ({
                  ...previous,
                  dateFormat: event.target.value,
                }))
              }
            >
              <option value="DD-MM-YYYY">DD-MM-YYYY</option>
              <option value="MM-DD-YYYY">MM-DD-YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            </select>
          </div>

          <div className="settings-field">
            <label>Theme</label>

            <div className="theme-toggle-row">
              <span className="theme-mode-label">
  {preferences.theme === "Dark" ? "Dark Mode" : "Light Mode"}
</span>

              <button
                type="button"
                className={`toggle-switch ${
                  preferences.theme === "Dark" ? "active" : ""
                }`}
                onClick={() =>
                  setPreferences((previous) => ({
                    ...previous,
                    theme: previous.theme === "Dark" ? "Light" : "Dark",
                  }))
                }
                role="switch"
                aria-checked={preferences.theme === "Dark"}
                aria-label="Toggle light and dark mode"
              >
                <span className="toggle-knob" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  
function renderNotifications() {
  function handleNotificationChange(event) {
    const { name, checked } = event.target;

    setNotifications((previous) => ({
      ...previous,
      [name]: checked,
    }));
  }

  return (
          <div className="settings-card">
            <h3>Notifications</h3>
            <p>Choose which updates you want to receive.</p>

            <div className="settings-notifications-list">
              <label className="settings-notification-option">
                <span className="settings-notification-text">
                  <strong>New Enquiries</strong>
                  <span>Get notified when a new property enquiry arrives.</span>
                </span>

                <span className="settings-toggle">
                  <input
                    type="checkbox"
                    name="newEnquiries"
                    checked={notifications.newEnquiries}
                    onChange={handleNotificationChange}
                  />
                  <span className="settings-toggle-slider"></span>
                </span>
              </label>

              <label className="settings-notification-option">
                <span className="settings-notification-text">
                  <strong>Site Visits</strong>
                  <span>Receive updates about scheduled site visits.</span>
                </span>

                <span className="settings-toggle">
                  <input
                    type="checkbox"
                    name="siteVisits"
                    checked={notifications.siteVisits}
                    onChange={handleNotificationChange}
                  />
                  <span className="settings-toggle-slider"></span>
                </span>
              </label>

              <label className="settings-notification-option">
                <span className="settings-notification-text">
                  <strong>Property Updates</strong>
                  <span>Receive updates about property changes.</span>
                </span>

                <span className="settings-toggle">
                  <input
                    type="checkbox"
                    name="propertyUpdates"
                    checked={notifications.propertyUpdates}
                    onChange={handleNotificationChange}
                  />
                  <span className="settings-toggle-slider"></span>
                </span>
              </label>
            </div>
          </div>

  );
}


  return (
    <div className="settings-page">
      <div className="settings-intro">
        <h2>Settings</h2>
        <p>Manage your account and HomeSpace portal.</p>
      </div>

      <div className="settings-layout">
        <div className="settings-tabs">
          {[
            "Profile",
            "Company",
            "Security",
            "Notifications",
            "Preferences",
          ].filter((tab) => !isAgent || tab !== "Company").map((tab) => (
            <button
              key={tab}
              type="button"
              className={activeTab === tab ? "active" : ""}
              onClick={() => {
                setActiveTab(tab);
                setMessage("");
              }}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="settings-content">
          {activeTab === "Profile" && renderProfile()}
          {activeTab === "Company" && !isAgent && renderCompany()}
          {activeTab === "Security" && renderSecurity()}
          {activeTab === "Notifications" && renderNotifications()}
          {activeTab === "Preferences" && renderPreferences()}

          {message && (
            <div
              className={
                messageType === "error"
                  ? "settings-error"
                  : "settings-success"
              }
              role="status"
            >
              {message}
            </div>
          )}

          {/* Hide Save and Reset buttons in View Profile mode */}
              {!(activeTab === "Profile" && isProfileReadOnly) && (
                <div className="settings-actions">

                  <button
                    type="button"
                    className="settings-reset"
                    onClick={handleReset}
                    disabled={loading}
                  >
                    Reset
                  </button>

                  {activeTab !== "Security" && (
                    <button
                      type="button"
                      className="settings-save"
                      onClick={handleSave}
                      disabled={loading}
                    >
                      {loading ? "Saving..." : "Save Changes"}
                    </button>
                  )}

                </div>
              )}
        </div>
      </div>
    </div>
  );
}

export default Settings;
