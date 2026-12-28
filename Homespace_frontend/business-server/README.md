# HomeSpace Business on localhost

Open [the demo](http://localhost:5173/business-demo) or open Business in Super Admin. Choose **Open live workspace** to use real records. Demo edits live in memory and reset on leaving. The three example dashboards do not share edits. Each company has three branches. Each branch has three staff and three examples per record type.

## Local development

Use Node 22.19 or compatible newer Node with node:sqlite. In Homespace_frontend, install the frontend and the separate server dependencies with `npm ci` and `npm ci --prefix business-server`. Run `npm run dev` on localhost port 5173. Business is mounted on the Vite dev server, not included in static dist hosting. The current Spring backend on 127.0.0.1 port 8080 validates the current session with GET /api/settings/profile and provides the existing staff list with GET /api/users for Super Admin. No legacy writes are needed. Avoid restarting Spring against the old database with automatic schema updates enabled if you want it unchanged.

Business records, uploaded files and authenticator secrets are stored in the local user's .homespace-business/workspace.sqlite outside the web root. Restrict access to the computer and backups. This is development storage, without encryption at rest or malware scanning. Do not use it for real identity documents. Existing Java business routes do not share or synchronise this store. The separate Inventory page still needs its Java backend.

## Use

1. In Super Admin → Business, add a company and select it. Add a branch.
2. In Team, add existing manager and agent accounts. Select view, update progress, no access, or a named custom policy for leads, tasks, support and targets.
3. Create assignments in that branch. Managers see authorised branch work. Agents see authorised items assigned to them. Super Admin remains global. The rules only apply to this workspace.
4. Use Services for attachments, payments, AI prompts, reminders, test subscriptions, map pins and optional authenticator setup. Save the authenticator backup privately before enrolling. Verification applies to Business sessions for 30 minutes. It does not change login elsewhere.
5. Use the language selector for Business navigation. The mobile web manifest opens the independent demo. A native app and remote access are not included.

## Optional providers

Set server process environment variables before starting Vite. Never prefix secrets with VITE_ or commit them.

- Stripe test mode only uses BUSINESS_STRIPE_KEY and BUSINESS_MONTHLY_PRICE for a recurring price. Verify checkout manually after returning. No webhook or subscription lifecycle sync. Receipts for test payments go to the signed-in operator. Recorded receipts can be downloaded separately.
- SMTP uses BUSINESS_SMTP_HOST, BUSINESS_SMTP_USER and BUSINESS_SMTP_PASSWORD with TLS port 465.
- WhatsApp uses BUSINESS_WA_PHONE_ID, BUSINESS_WA_TOKEN, BUSINESS_WA_VERSION, BUSINESS_WA_TEMPLATE and optionally BUSINESS_WA_LANGUAGE. Use an approved reminder template with one date parameter. Messages require explicit confirmation in the UI. There is no scheduled delivery.
- The assistant uses the existing Spring chat provider, only after a prompt is clicked. Opening a map shares the selected coordinates with OpenStreetMap.

Run `node --test business-server/business.test.mjs` for in-memory checks. Authentication is simulated during tests.