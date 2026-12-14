# Saatvik Vaidya · developer handoff

This is the application **source**, not a customer database or a turnkey clinical system. Keep this archive and its server-side trade catalogue private. It does not include production data, private course recordings, DNS access, merchant credentials or a production deployment token. Demo credentials are delivered separately by the project owner.

## Run locally

Use **Node.js 24 LTS** with its bundled npm (tested on Node 24.22.3). A modern browser and a few tens of megabytes of free disk space are sufficient for a basic run. The app has no npm package dependencies; no package installation, API keys, database password or cloud account is needed for the standard local preview.

1. Unzip into a private project directory. Open a terminal in the folder **containing `package.json`, `dist/`, `drizzle/`, and `.openai/hosting.json`**. Keep the hidden manifest when copying the project.
2. Run:

   ```sh
   node --version
   npm test
   npm run build
   npm run validate
   npm run dev -- --host 127.0.0.1 --port 5173
   ```

3. On the **same computer**, open **http://127.0.0.1:5173/**. The preview preserves the loopback hostname for same-origin requests. If the port is in use, change the `--port` and browse to that same port. Use Ctrl+C to stop. The script otherwise defaults to an all-interface bind; use the explicit loopback option above and **never expose the demo server to the internet**.
4. Directly open `/dr-tool`, `/build-your-brand`, `/top-brands`, `/partner`, or `/orders`. Try `?lang=hi` for Hindi. In local preview only, `/__layout-check?view=dr-tool&width=390` gives a device-width frame; use browser device tools for a real touch/zoom check.

`npm run dev` builds once at startup; there is **no hot reload**. Restart after edits. Restarting **erases all local test data**. An experimental `node:sqlite` notice does not by itself indicate a failure; a missing module generally means the wrong Node version. Run build **before** validate. A clean archive may omit generated output; the build recreates it.

## Where to change things

The four light home discovery tiles use the quiz cards’ tinted-to-ivory treatment in `dist/experience.css`; Dr. Talk and Top Brands keep their dark green treatment. Catalogue and course sidebar styles live in `dist/sidebar.css`. The Dr. Talk specimen photograph’s **Image credits** link opens its source attribution; preserve that link and the license if changing the card.

Dr. Tool annual offers are ₹3,000 (Clinic Desk), ₹5,000 (Therapy Centre) and ₹7,500 (Hospital Suite), compared against the same ₹10,000 reference rate. New requests use the current server price. Billing verifies a previously saved request against its recorded amount.

| Area | Files |
|---|---|
| Homepage, shell, navigation and section routing | `dist/index.html`, `dist/portal.html`, `dist/practice-home.js`, `dist/shell.js`, `dist/portal.js` and accompanying CSS. Unlike many projects, **`dist/` contains editable frontend source and original assets**. Do not delete it as a build-cleaning step. |
| Public product cards, pack/design imagery and commerce interface | `dist/shop-flow.js`, `dist/shop-flow.css`, `dist/product-media.js`, `dist/product-photos/`, `dist/flowgra-data.js`, `dist/commerce-v8.js`, `dist/commerce-v8.css`. Public artwork is not a source of prices. |
| Authoritative pack IDs, pricing and orders | `live-server/commerce-packs.json` and `live-server/commerce-v8.mjs`. Match **exact SKU and pack size**, not just name. In the catalogue tuple, index 3 is the BYB base unit net in **integer paise**, index 4 the order minimum, index 5 the sourced Top Brands MRP in paise where established. Treat missing amounts as unknown, never zero or an invented MRP. Change quantity/eligibility/discount rules server-side and retest cards, quotes and saved invoices together; do not add private member prices to static JS. |
| Dr. Tool plans, preview and entitlement | `dist/tool-access.js/.css`, `live-server/tool-access.mjs`, private `live-server/dr-tool-workspace.js`; see `live-server/DR-TOOL-OPERATIONS.md` for payment verification/activation. |
| Identity, Dr. Talk, courses, live, quiz, partners | `live-server/auth-v8.mjs`, `social-v8.mjs`, `classroom-v8.mjs`, `api.mjs` (live rooms), `league*.mjs` and `partner-v9.mjs`; the matching UI modules are in `dist/`. `dist/course-files/` is for **public** resources only. |
| Request dispatch, build and tests | `live-server/transport.mjs` maps routes, resources and share metadata; `scripts/build-worker.mjs` bundles static bytes and server modules into **`dist/server/index.js`**, an ES-module Worker. Never manually patch this generated file. Test suites live in `scripts/*.test.mjs` and `live-server/*.test.mjs`; `scripts/validate-worker.mjs` checks the **compiled** Worker. |

**Reconcile prices against the approved source files:** the release maps 341 pack rows: 222 BYB net rates, 115 Top Brands MRPs and four Sabka “coming soon” packs with no confirmed MRP. The confidential master files are not required to run the app. For a source audit, obtain the matching editions of the master workbook and three original PDFs from the owner, install Python's `openpyxl` and Poppler's `pdftotext` in your development environment, then run:

```sh
python3 scripts/verify-commerce-rates.py "$WORKBOOK" "$SABKA_PDF" "$AYURVEDA_PDF" "$UNANI_PDF"
```

Set those four local path variables to the original files first. The script is read-only by default and checks their hashes before mapping rows. For a new approved price list, reconcile the **mapping and hashes** before publishing; do not bypass the edition checks or drop the workbook into the public asset directory.

## Storage and authentication

- **D1 binding `DB`**: operational data such as accounts' application records, subscriptions, posts, quizzes, private classrooms, trade orders and partner enquiries. Ordered schema migrations are in `drizzle/*.sql`. **Append** new migrations; never rewrite an applied migration. For a non-Sites deployment, configure your migration tool to use this directory and apply all **pending** migrations to staging before applying to the intended production D1 database. Back up first and verify the migration history.
- **Private R2 binding `COURSE_MEDIA`**: protected lesson recordings and notes. Place real files in the private bucket, then configure their exact object keys, lesson schedules and entitlements in the classroom. Do not make that bucket public or insert paid files into `dist/`. Trade proofs and uploaded brand logos use **order-protected database storage**, not the public product photo folder.
- **Local preview**: `scripts/preview-worker.mjs` invokes the Worker with **only** a disposable SQLite-backed D1 adapter from `scripts/preview-db.mjs`. It applies the migrations at startup. It does not expose real D1, R2, privileged identity or the production env settings below. Exporting role environment variables does **not** grant local admin access. For operator/permission flows use the automated tests and authenticated staging; never add a public “act as admin” switch.
- **Production identity**: Sites handles the top-level sign-in/out routes and supplies trusted authenticated account headers. The local server strips all incoming `oai-*` headers, so the normal Sites login does not work on a bare local server. Isolated demo accounts use a secure HttpOnly cookie, one active sandbox session per ID and a configured expiry. Use the owner's separate test credentials only; use HTTPS staging if your browser will not retain the secure cookie on localhost. Do not weaken cookies to make a public HTTP demo work.
- **Private data**: real partner and trade requests, proof images, brand logos and paid assets must not be moved to anonymous asset URLs, analytics payloads, logs, Git, screenshots or handoff ZIPs. Demo accounts use sample data and do not unlock real operations. Dr. Tool in this release is a **training workspace**, not a live patient-record system; payment and progress screenshots alone do not establish settlement or identity.

## Runtime configuration and roles

Configure bindings/variables in the **deployment environment**, not in committed frontend files. These are names, not credentials:

| Name | Purpose |
|---|---|
| `DB`, `COURSE_MEDIA` | D1 database and private R2 bucket bindings, not strings, as declared in the root hosting manifest. |
| `SAATVIK_SOCIAL_ADMIN_IDS` | Site-scoped user IDs allowed to review professional verification in Dr. Talk. |
| `DR_TOOL_BILLING_ADMIN_IDS` | Staff allowed to confirm eligible paid Dr. Tool requests. Independent from other admin roles. |
| `COURSE_ADMIN_IDS`, `COURSE_LIVE_HOSTS` | Course staff site IDs; exact approved meeting hostnames for real HTTPS live-session links, comma-separated. |
| `TRADE_ADMIN_IDS`, `TRADE_QR_URL` | Trade operations staff site IDs; approved HTTPS image URL for the **actual** merchant QR. The image is visible to an eligible payer; it must not be a private access token or a fabricated QR. |
| `PARTNER_ADMIN_IDS` | Staff allowed to review real Partner & Grow enquiries and update their status. |
| `SAATVIK_LIVE_ADMIN_IDS`, `SAATVIK_LIVE_OWNER_EMAIL` | Live and league administration. Prefer explicit Site account IDs; the optional owner email is checked against trusted signed-in identity, not form data. |
| `SAATVIK_LEAGUE_ROWS` | Supported leaderboard size (see allowed capacities in `live-server/league.mjs`). |
| `SAATVIK_DEMO_DISABLED` | Disable sandbox authentication outside the intended test window; see `auth-v8.mjs` for flag and expiry handling. |
| `HOST`, `PORT` | Node preview listener only, overridden by the CLI options shown above. |

**Provision a staff user:** have them sign in with their own normal account on that specific site. They can view their own Site-scoped ID in the same-origin `/api/member` response (`user.id`). The owner independently verifies the staff member, adds that exact ID to **only** the relevant comma-separated role list in the trusted deployment settings and applies the environment revision. Test both an authorized and ordinary account. Do not use a display name, email from an application form, demo ID, or someone else's token. Ordinary product-discount eligibility is based on approved profile verification; being signed in alone is insufficient.

## Deploying, testing and limitations

**On the existing Sites project**: retain the project identity, audience and bindings in `.openai/hosting.json`. Via the owning Sites account/workflow, sync the tested source commit, build/package that exact version, save a Site version, deploy it and confirm final success. The archive alone conveys **no access** to the hosted project, production data, domain or billing account. A branded domain requires owner-controlled DNS, platform verification and active HTTPS; pointing DNS without configuring the host is not a deployment.

**On another host**: a static file server alone will not run login, orders, proof storage or protected lessons. The generated ES module uses a Worker-style `fetch(request, env)` handler, web streams and Web Crypto. For Cloudflare-compatible hosting supply your own deployment configuration, D1/R2 bindings, migration handling, hosting quota, domain and authentication integration; no standalone production Wrangler configuration is supplied. For a Node/VPS host, implement and test equivalent adapters and a proper production database/object store. The preview adapter is intentionally disposable. **Never publish the Worker or Node adapter behind a public origin that accepts caller-supplied identity headers.** Implement real OIDC/session verification in a trusted gateway or in-app auth; strip identity/role headers from public requests, block direct bypass of that gateway, and adapt all handlers that consume trusted identity (including live and league). Preserve HTTPS, same-origin write checks, account-based access control, cookie protections and private/no-store responses. The source archive is not an automatic export of paid content or media rights.

**Release checklist**

1. Run all four commands above, then inspect the affected sections on narrow phones, desktop and in Hindi. Confirm no clipping, all keyboard actions work and the next plan is reachable.
2. In staging use guest, unverified, verified buyer, staff and separate-owner accounts. Compare product/detail/cart/invoice prices with the signed-off SKU source. Test each quantity slab, missing-rate handling, mixed Top Brands baskets, and the exact ₹10,000 boundary versus a basket just above it. Test label upload, preview, approval and repeat order; ensure an unrelated account cannot retrieve a logo or receipt.
3. Have the owner verify the merchant QR destination, tax/freight policy, invoices and fulfilment process. Staff must independently reconcile money before marking payment verified. Demo checkouts must take no money. Do not assume a payment gateway, automatic logistics integration or historical orders were imported.
4. Load only approved material into the private course bucket. Check paid entitlement, sequential playback/notes, attendance and sample vs real certificates. Browser-side controls cannot guarantee screenshot/recording prevention.
5. Verify role allowlists, backups, restore procedure, personal-data retention and operational contact routes. Keep secrets and test credentials out of source, disable demos when no longer needed, test a rollback in staging, and verify site/share links after deployment. HTML-only redeploys do not undo database migrations: separately plan backwards-compatible schemas and recovery. Large new media should use appropriate object storage—the build enforces a compressed Worker-size limit.
