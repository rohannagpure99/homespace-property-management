# HomeSpace company portal

## Local walkthrough

Use Node 22.19 or compatible Node 22 with node:sqlite. Run these commands from Homespace_frontend after starting the existing Spring identity backend on port 8080.

    npm ci
    npm ci --prefix business-server
    node --test business-server/companies.test.mjs business-server/business.test.mjs
    npm run build
    .\business-server\start-gmail.ps1

1. Open http://localhost:5173/company/register and use the company CIN, company PAN and a mailbox you control. Verify the six-digit email OTP to submit. Save the private tracking link.
2. Sign in at /login as an existing HomeSpace Super Admin, then open /platform. Check the reference independently before approving. Approval starts a 14-day trial.
3. Open the emailed approval invitation in a separate browser profile. Open it and accept. Each company session belongs to one browser profile. Use different profiles to test different roles.
4. At /company create a branch, invite a manager and an agent and create a lead. Check the follow-up and visibility in each profile. Link a customer to a booking and check their dashboard. Test payments with fictional records only.
5. To test isolation, approve a second organisation. Check that its members cannot see the first organisation's leads, invoices or units. Revoke test staff access and verify the next request fails.

CompanyPortal.jsx handles onboarding. Platform.jsx handles review. Workspace.jsx provides role-specific actions. companyApi.mjs checks identity, handles email and Stripe and sets cookies. companies.mjs owns SQLite persistence and membership. companyRules.mjs enforces business rules. The development database defaults to ~/.homespace-companies/companies.sqlite. Existing Spring data and the Business demo are separate. Never expose the Vite development server publicly.

## Staging

Build from Homespace_frontend with docker build -f Company.Dockerfile -t homespace-company . and mount a private persistent volume at /data writable by the node user. Run one server instance. Keep port 4178 private behind an HTTPS proxy. Route /company, /company/*, /company-api/* and /platform to this service. Serve the matching dist assets on the same origin. Keep /login and the existing HomeSpace staff sign-in flow on that origin so /platform can use the staff token. Check /healthz internally. Apply per-client request limits at the proxy. Never enable COMPANY_LOCAL_CHECK on a deployment.

Inject these settings at runtime through private environment configuration.

- COMPANY_ORIGIN and COMPANY_IDENTITY_ORIGIN must be HTTPS origins without trailing slashes. The identity service must validate bearer tokens at /api/settings/profile.
- COMPANY_PLATFORM_ADMINS contains comma-separated approved platform operator emails. Each must also have SUPER_ADMIN in the identity service.
- COMPANY_STORAGE points to /data. Keep this outside dist.
- BUSINESS_SMTP_HOST, BUSINESS_SMTP_USER and BUSINESS_SMTP_PASSWORD configure email over TLS on port 465. Test invitation delivery and sign-in before onboarding users.
- Optional COMPANY_STRIPE_KEY accepts a test key only. Set COMPANY_WEBHOOK_SECRET and subscribe /company-api/webhook to invoice.paid in the same test environment. Test checkout, duplicate events, renewal, cancellation and expiry before considering live billing.

## Backups and release checks

With COMPANY_STORAGE set to the active data directory, run node business-server/company-backup.mjs <private-directory> with a real destination in place of the placeholder. The script checks SQLite integrity. Schedule encrypted off-host copies. To rehearse recovery, copy a snapshot as companies.sqlite into a fresh private directory and start an isolated instance against it with outbound delivery disabled at the network boundary. Check company counts and access before switching traffic. Never overwrite a running database.

Before accepting real clients, test the proxy and staff login, invitation delivery, provider callbacks, restore, capacity and access boundaries with separate accounts. Review the legacy API independently before exposing it. Manual application review does not verify a registration against a government registry.

## Gmail and properties

Stop the local Vite process before using the PowerShell launcher. Enter the sender address and Gmail app password in the terminal. The launcher verifies SMTP and starts Vite in that process. Supply the credentials on each start. Never put them in VITE_ variables. Development links use localhost and open on the server computer only. Use the HTTPS deployment for employees on other devices.

Registration uses a ten-minute OTP with five attempts and a one-minute resend cooldown. The status link is private. Approval and invitations use one-time access links. CIN and PAN are format checked and stored in the company database. Protect the database and backups as sensitive records.

Open Properties and select a branch. Preview sample rows or choose a CSV with title,type,location,city,amount,status. Amounts are rupees. Confirm the preview to save. Existing staff can open Business with a matching active company email and role to see company totals. Company invitations do not provision platform accounts.