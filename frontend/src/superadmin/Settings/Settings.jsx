
import { useEffect, useState } from "react";
import "./Settings.css";

// 1. Spring Boot settings endpoint.
const SETTINGS_API = "http://localhost:8080/api/settings";

// 2. Default HomeSpace settings.
// These are frontend values, not backend configuration.
const DEFAULT_SETTINGS = {
  // General settings
  platformName: "HomeSpace",
  supportEmail: "",
  supportPhone: "",
  currency: "INR",

  // Commission settings
  rentalRate: 5,
  rentalStaffPool: 33.333333,
  saleRate: 0.5,
  saleStaffPool: 66.666667,

  // Direct Super Admin deal
  directAdmin: 100,

  // Manager deal
  managerAdmin: 20,
  managerShare: 80,

  // Agent deal
  agentAdmin: 20,
  agentManager: 20,
  agentShare: 60,

  // Payment settings
  paymentGateway: "NOT_CONFIGURED",
  allowManualVerification: false,
  ownerSettlementMode: "TRACKING_ONLY",

  // Notification settings
  newPropertyAlert: true,
  newTransactionAlert: true,
  paymentAlert: true,
  commissionAlert: true,

  // Security settings
  maintenanceMode: false,
  requireStrongPassword: true,
  sessionTimeout: 30,
};

// 3. Settings navigation menu.
const SECTIONS = [
  { id: "general", label: "General Settings" },
  { id: "commission", label: "Commission Settings" },
  { id: "listing", label: "Listing Plans" },
  { id: "payment", label: "Payment Settings" },
  { id: "notifications", label: "Notifications" },
  { id: "security", label: "Security" },
];

// 4. Reusable text and number input.
function SettingInput({
  label,
  name,
  value,
  onChange,
  type = "text",
  min,
  max,
  step,
  disabled = false,
  hint,
}) {
  return (
    <label className="hs-setting-field">
      <span>{label}</span>

      <input
        type={type}
        name={name}
        value={value}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={(event) =>
          onChange(name, event.target.value)
        }
      />

      {hint && <small>{hint}</small>}
    </label>
  );
}

// 5. Reusable ON/OFF toggle switch.
// This replaces the visible square checkbox.
function SettingToggle({
  label,
  description,
  name,
  checked,
  onChange,
  disabled = false,
}) {
  return (
    <label
      className={`hs-setting-toggle ${
        disabled ? "hs-setting-toggle-disabled" : ""
      }`}
    >
      {/* Left: setting information */}
      <div className="hs-setting-toggle-info">
        <strong>{label}</strong>
        <p>{description}</p>
      </div>

      {/* Right: sliding toggle switch */}
      <div className="hs-toggle-control">
        <input
          type="checkbox"
          className="hs-toggle-input"
          checked={checked}
          disabled={disabled}
          onChange={(event) =>
            onChange(name, event.target.checked)
          }
        />

        <span className="hs-toggle-track">
          <span className="hs-toggle-thumb" />
        </span>

        <span className="hs-toggle-status">
          {checked ? "ON" : "OFF"}
        </span>
      </div>
    </label>
  );
}

// 6. Format money in Indian currency.
function formatMoney(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// 7. Format percentages.
function formatPercent(value) {
  return `${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 6,
  })}%`;
}

// 8. Main Settings Management component.
export default function Settings() {
  const [activeSection, setActiveSection] =
    useState("general");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [hasChanges, setHasChanges] = useState(false);
  
 
  // 9. Load settings from Spring Boot / Supabase when page opens.
  const [settings, setSettings] = useState({ ...DEFAULT_SETTINGS });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSettings() {
      try {
        const response = await fetch(SETTINGS_API, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Unable to load settings from Spring Boot.");
        const data = await response.json();
        if (!controller.signal.aborted) {
          setSettings({ ...DEFAULT_SETTINGS, ...data });
          setError("");
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadSettings();
    return () => controller.abort();
  }, []);

  // 10. Update any setting.
  function updateSetting(name, value) {
    setSettings((previous) => ({
      ...previous,
      [name]: value,
    }));

    setHasChanges(true);
    setMessage("");
    setError("");
  }

  // 11. Check whether a percentage is valid.
  function validPercent(value) {
    return (
      value !== "" &&
      Number.isFinite(Number(value)) &&
      Number(value) >= 0 &&
      Number(value) <= 100
    );
  }

  // 12. Validate settings before saving.
  function validateSettings() {
    const percentageFields = [
      "rentalRate",
      "rentalStaffPool",
      "saleRate",
      "saleStaffPool",
      "directAdmin",
      "managerAdmin",
      "managerShare",
      "agentAdmin",
      "agentManager",
      "agentShare",
    ];

    for (const field of percentageFields) {
      if (!validPercent(settings[field])) {
        return "Commission percentages must be between 0 and 100.";
      }
    }

    const sum = (...values) =>
      values.reduce(
        (total, value) => total + Number(value),
        0
      );

    // Direct deal must allocate the entire staff pool.
    if (
      Math.abs(Number(settings.directAdmin) - 100) >
      0.001
    ) {
      return "Direct deal distribution must equal 100%.";
    }

    // Manager deal shares must total 100%.
    if (
      Math.abs(
        sum(
          settings.managerAdmin,
          settings.managerShare
        ) - 100
      ) > 0.001
    ) {
      return "Manager deal distribution must total 100%.";
    }

    // Agent deal shares must total 100%.
    if (
      Math.abs(
        sum(
          settings.agentAdmin,
          settings.agentManager,
          settings.agentShare
        ) - 100
      ) > 0.001
    ) {
      return "Agent deal distribution must total 100%.";
    }

    if (!settings.platformName.trim()) {
      return "Platform name is required.";
    }

    if (
      !Number.isInteger(Number(settings.sessionTimeout)) ||
      Number(settings.sessionTimeout) < 5 ||
      Number(settings.sessionTimeout) > 240
    ) {
      return "Session timeout must be between 5 and 240 minutes.";
    }

    return "";
  }

  // 13. Save the settings in Supabase using the Spring Boot API.
  async function saveSettings() {
    const validationError = validateSettings();
    if (validationError) {
      setError(validationError);
      setMessage("");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(SETTINGS_API, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save settings.");
      setSettings({ ...DEFAULT_SETTINGS, ...data });
      setHasChanges(false);
      setMessage("Settings saved successfully in Supabase.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // 14. Reset settings to default values.
  function resetSettings() {
    const confirmed = window.confirm(
      "Restore all demo settings to their default values?"
    );

    if (!confirmed) return;

    setSettings({ ...DEFAULT_SETTINGS });
    setHasChanges(true);
    setMessage("");
    setError("");
  }

  // 15. Calculate example rental commission.
  // This is only a frontend preview.
  const exampleRent = 30000;

  const rentalBrokerage =
    (exampleRent * Number(settings.rentalRate)) / 100;

  const rentalStaffPool =
    (rentalBrokerage *
      Number(settings.rentalStaffPool)) / 100;

  const rentalRetained =
    rentalBrokerage - rentalStaffPool;

  const ownerPayable =
    exampleRent - rentalBrokerage;

  // 16. Calculate example property sale commission.
  const exampleSalePrice = 4500000;

  const saleBrokerage =
    (exampleSalePrice * Number(settings.saleRate)) / 100;

  const saleStaffPool =
    (saleBrokerage *
      Number(settings.saleStaffPool)) / 100;

  const saleRetained =
    saleBrokerage - saleStaffPool;

  return (
    <div className="hs-settings">

      {/* 17. Page header */}
      <div className="hs-settings-header">
        <div>
          <h2>Settings Management</h2>
          <p>
            Manage HomeSpace platform settings,
            commission rates, payments and security.
          </p>
        </div>

        <div className="hs-settings-actions">
          <button
            type="button"
            className="hs-settings-secondary"
            onClick={resetSettings}
          >
            Reset Defaults
          </button>

          <button
            type="button"
            className="hs-settings-primary"
            onClick={saveSettings}
            disabled={!hasChanges || loading || saving}
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </div>

      {/* 18. Frontend testing notice */}
      <div className="hs-settings-notice">
        <strong>Database-backed Settings</strong>
        <p>
          These settings are saved through Spring Boot to Supabase.
          Payment processing, notification delivery, security enforcement
          and commission payouts still require separate backend integration.
        </p>
      </div>

      {/* 19. Feedback messages */}
      {message && (
        <div className="hs-settings-success" role="status">
          {message}
        </div>
      )}

      {error && (
        <div className="hs-settings-error" role="alert">
          {error}
        </div>
      )}

      {/* 20. Settings layout */}
      <div className="hs-settings-layout">

        {/* Left-side navigation */}
        <nav
          className="hs-settings-navigation"
          aria-label="Settings navigation"
        >
          {SECTIONS.map((section) => (
            <button
              key={section.id}
              type="button"
              className={
                activeSection === section.id
                  ? "hs-settings-nav-item active"
                  : "hs-settings-nav-item"
              }
              onClick={() =>
                setActiveSection(section.id)
              }
            >
              {section.label}
            </button>
          ))}
        </nav>

        {/* Right-side settings content */}
        <div className="hs-settings-content">

          {/* 21. General Settings */}
          {activeSection === "general" && (
            <section className="hs-settings-card">
              <h3>General Settings</h3>

              <p className="hs-settings-description">
                Configure basic HomeSpace information.
              </p>

              <div className="hs-settings-grid">
                <SettingInput
                  label="Platform Name"
                  name="platformName"
                  value={settings.platformName}
                  onChange={updateSetting}
                />

                <SettingInput
                  label="Support Email"
                  name="supportEmail"
                  type="email"
                  value={settings.supportEmail}
                  onChange={updateSetting}
                />

                <SettingInput
                  label="Support Phone"
                  name="supportPhone"
                  type="tel"
                  value={settings.supportPhone}
                  onChange={updateSetting}
                />

                <SettingInput
                  label="Currency"
                  name="currency"
                  value={settings.currency}
                  onChange={updateSetting}
                  disabled
                  hint="HomeSpace currently uses Indian Rupees."
                />
              </div>
            </section>
          )}

          {/* 22. Commission Settings */}
          {activeSection === "commission" && (
            <section className="hs-settings-card">
              <h3>Commission Settings</h3>

              <p className="hs-settings-description">
                Configure brokerage percentages
                and commission distribution.
              </p>

              <h4>Brokerage Rates</h4>

              <div className="hs-settings-grid">
                <SettingInput
                  label="Rental Brokerage (%)"
                  name="rentalRate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={settings.rentalRate}
                  onChange={updateSetting}
                />

                <SettingInput
                  label="Sale Brokerage (%)"
                  name="saleRate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={settings.saleRate}
                  onChange={updateSetting}
                />

                <SettingInput
                  label="Rental Staff Pool (%)"
                  name="rentalStaffPool"
                  type="number"
                  min="0"
                  max="100"
                  step="0.000001"
                  value={settings.rentalStaffPool}
                  onChange={updateSetting}
                  hint="Approximately one-third of rental brokerage."
                />

                <SettingInput
                  label="Sale Staff Pool (%)"
                  name="saleStaffPool"
                  type="number"
                  min="0"
                  max="100"
                  step="0.000001"
                  value={settings.saleStaffPool}
                  onChange={updateSetting}
                  hint="Approximately two-thirds of sale brokerage."
                />
              </div>

              <h4>Direct Super Admin Deal</h4>

              <div className="hs-settings-grid">
                <SettingInput
                  label="Super Admin Share (%)"
                  name="directAdmin"
                  type="number"
                  min="0"
                  max="100"
                  value={settings.directAdmin}
                  onChange={updateSetting}
                />
              </div>

              <h4>Manager Deal</h4>

              <div className="hs-settings-grid">
                <SettingInput
                  label="Super Admin Share (%)"
                  name="managerAdmin"
                  type="number"
                  min="0"
                  max="100"
                  value={settings.managerAdmin}
                  onChange={updateSetting}
                />

                <SettingInput
                  label="Manager Share (%)"
                  name="managerShare"
                  type="number"
                  min="0"
                  max="100"
                  value={settings.managerShare}
                  onChange={updateSetting}
                />
              </div>

              <h4>Agent Deal</h4>

              <div className="hs-settings-grid">
                <SettingInput
                  label="Super Admin Share (%)"
                  name="agentAdmin"
                  type="number"
                  min="0"
                  max="100"
                  value={settings.agentAdmin}
                  onChange={updateSetting}
                />

                <SettingInput
                  label="Manager Share (%)"
                  name="agentManager"
                  type="number"
                  min="0"
                  max="100"
                  value={settings.agentManager}
                  onChange={updateSetting}
                />

                <SettingInput
                  label="Agent Share (%)"
                  name="agentShare"
                  type="number"
                  min="0"
                  max="100"
                  value={settings.agentShare}
                  onChange={updateSetting}
                />
              </div>

              {/* 23. Rental commission preview */}
              <div className="hs-settings-preview">
                <h4>Rental Commission Preview</h4>

                <p>
                  <span>Monthly Rent</span>
                  <strong>
                    {formatMoney(exampleRent)}
                  </strong>
                </p>

                <p>
                  <span>
                    Brokerage ({formatPercent(settings.rentalRate)})
                  </span>
                  <strong>
                    {formatMoney(rentalBrokerage)}
                  </strong>
                </p>

                <p>
                  <span>Owner Payable</span>
                  <strong>
                    {formatMoney(ownerPayable)}
                  </strong>
                </p>

                <p>
                  <span>Staff Commission Pool</span>
                  <strong>
                    {formatMoney(rentalStaffPool)}
                  </strong>
                </p>

                <p>
                  <span>HomeSpace Retained</span>
                  <strong>
                    {formatMoney(rentalRetained)}
                  </strong>
                </p>
              </div>

              {/* 24. Sale commission preview */}
              <div className="hs-settings-preview">
                <h4>Property Sale Commission Preview</h4>

                <p>
                  <span>Example Sale Price</span>
                  <strong>
                    {formatMoney(exampleSalePrice)}
                  </strong>
                </p>

                <p>
                  <span>
                    Brokerage ({formatPercent(settings.saleRate)})
                  </span>
                  <strong>
                    {formatMoney(saleBrokerage)}
                  </strong>
                </p>

                <p>
                  <span>Staff Commission Pool</span>
                  <strong>
                    {formatMoney(saleStaffPool)}
                  </strong>
                </p>

                <p>
                  <span>HomeSpace Retained</span>
                  <strong>
                    {formatMoney(saleRetained)}
                  </strong>
                </p>

                <small>
                  HomeSpace retained amounts are before
                  applicable taxes, gateway fees and expenses.
                  These calculations are estimates only.
                </small>
              </div>
            </section>
          )}

          {/* 25. Listing Plans */}
          {activeSection === "listing" && (
            <section className="hs-settings-card">
              <h3>Listing Plans</h3>

              <p className="hs-settings-description">
                Current listing plan reference prices.
              </p>

              <div className="hs-settings-plan-list">
                {[
                  { name: "Basic", price: 0 },
                  { name: "Standard", price: 499 },
                  { name: "Premium", price: 1499 },
                  { name: "Business", price: 4999 },
                ].map((plan) => (
                  <div
                    key={plan.name}
                    className="hs-settings-plan"
                  >
                    <strong>{plan.name}</strong>
                    <span>{formatMoney(plan.price)}</span>
                  </div>
                ))}
              </div>

              <p className="hs-settings-help">
                Listing plan prices are displayed
                for reference only. Manage actual
                plans in Listing Plan Management.
              </p>
            </section>
          )}

          {/* 26. Payment Settings */}
          {activeSection === "payment" && (
            <section className="hs-settings-card">
              <h3>Payment Settings</h3>

              <p className="hs-settings-description">
                Configure payment preferences.
              </p>

              <div className="hs-settings-grid">
                <label className="hs-setting-field">
                  <span>Payment Gateway</span>

                  <select
                    value={settings.paymentGateway}
                    onChange={(event) =>
                      updateSetting(
                        "paymentGateway",
                        event.target.value
                      )
                    }
                  >
                    <option value="NOT_CONFIGURED">
                      Not Configured
                    </option>

                    <option value="RAZORPAY_PLANNED">
                      Razorpay (Planned)
                    </option>

                    <option value="CASHFREE_PLANNED">
                      Cashfree (Planned)
                    </option>
                  </select>
                </label>

                <label className="hs-setting-field">
                  <span>Owner Settlement Mode</span>

                  <select
                    value={settings.ownerSettlementMode}
                    onChange={(event) =>
                      updateSetting(
                        "ownerSettlementMode",
                        event.target.value
                      )
                    }
                  >
                    <option value="TRACKING_ONLY">
                      Tracking Only
                    </option>

                    <option value="PROVIDER_PLANNED">
                      Provider Settlement (Planned)
                    </option>
                  </select>
                </label>
              </div>

              {/* Payment verification toggle */}
              <SettingToggle
                label="Manual Payment Verification"
                description="Enable the demo preference for manual payment verification."
                name="allowManualVerification"
                checked={settings.allowManualVerification}
                onChange={updateSetting}
              />

              <div className="hs-settings-notice">
                <strong>Payment Gateway Not Integrated</strong>

                <p>
                  Changing these settings does not
                  enable payment collection, gateway
                  verification, owner transfers or payouts.
                </p>
              </div>
            </section>
          )}

          {/* 27. Notification Settings */}
          {activeSection === "notifications" && (
            <section className="hs-settings-card">
              <h3>Notification Settings</h3>

              <p className="hs-settings-description">
                Manage HomeSpace notification preferences.
              </p>

              <SettingToggle
                label="New Property Alerts"
                description="Notify when a new property is submitted."
                name="newPropertyAlert"
                checked={settings.newPropertyAlert}
                onChange={updateSetting}
              />

              <SettingToggle
                label="Transaction Alerts"
                description="Notify when a property transaction is created."
                name="newTransactionAlert"
                checked={settings.newTransactionAlert}
                onChange={updateSetting}
              />

              <SettingToggle
                label="Payment Alerts"
                description="Notify about payment status updates."
                name="paymentAlert"
                checked={settings.paymentAlert}
                onChange={updateSetting}
              />

              <SettingToggle
                label="Commission Alerts"
                description="Notify about commission activity."
                name="commissionAlert"
                checked={settings.commissionAlert}
                onChange={updateSetting}
              />

              <p className="hs-settings-help">
                These toggles save notification
                preferences in Supabase. Notifications
                will require backend integration.
              </p>
            </section>
          )}

          {/* 28. Security Settings */}
          {activeSection === "security" && (
            <section className="hs-settings-card">
              <h3>Security Settings</h3>

              <p className="hs-settings-description">
                Manage platform security preferences.
              </p>

              <SettingToggle
                label="Strong Password Policy"
                description="Require users to create strong passwords."
                name="requireStrongPassword"
                checked={settings.requireStrongPassword}
                onChange={updateSetting}
              />

              <SettingToggle
                label="Maintenance Mode"
                description="Temporarily restrict public access to HomeSpace."
                name="maintenanceMode"
                checked={settings.maintenanceMode}
                onChange={updateSetting}
              />

              <div className="hs-settings-security-field">
                <SettingInput
                  label="Session Timeout (Minutes)"
                  name="sessionTimeout"
                  type="number"
                  min="5"
                  max="240"
                  step="1"
                  value={settings.sessionTimeout}
                  onChange={updateSetting}
                />
              </div>

              <div className="hs-settings-notice">
                <strong>Security Reminder</strong>

                <p>
                  These controls store database preferences. Password rules, session
                  expiry, maintenance mode and permissions
                  must be enforced by the backend.
                </p>
              </div>
            </section>
          )}

        </div>
      </div>
    </div>
  );
}
