# 05 · Behavior of the v10 changes

This is the behavioral contract for the v9 → v10 changes. Adjacent existing controls are included to show where each changed interaction starts and ends. “Real” identifies executable behavior in the source, not a claim that an external provider, operator, content license or production setting was independently verified. Counts are from local execution of the v10 catalogue functions against the committed records. EN is the default; `lang=hi` selects Hindi.

## Patient Orders → All products → Disease / care area

**Real:** local pack lookup, filters, draft editing, in-page navigation and text download. **Demo:** every patient, clinical record, prescription, quote, payment, order, dispatch, return and Friday settlement in this workspace. The filter does not suggest a medicine. There is no patient order network request, fulfillment event, clinical signing, patient link dispatch, or bank transfer from this view.

**Entry:** `/patient-orders` or `/portal.html?view=patient-orders`. The screen starts at `catalogue`, not an editor. `patientSpace()` creates a single `careDesk()` for the life of this render. Switching Patient Orders tabs preserves that object. A reload or new instance starts over; the disease field is not a URL parameter, cookie or saved profile preference.

### Source data and categories

`window.SaatvikShop.patientCatalogue()` exposes records with `id`, `name`, `pack`, `brand`, `form`, `careAreas`, `image`, `available` and `price`. The last two are null. `image` may be null. Only rows in branded groups `sv`, `pra`, `flowgra` are supplied. The patient desk applies ID pattern `^TOP-[A-Z]+-[A-Z0-9]+$`. It uses pack IDs, not the distinct-product key of the shop. The 119 included packs consist of 42 Sabka Vaidya, 74 Pranacharya and 3 Flowgra. The two Flowgra product names cover three pack rows.

`tagsFor(r)` applies the existing case-insensitive regular expressions to the product name `r.n` only. It returns every matching key. No lookup in a diagnosis table, image inspection at runtime, synonym model or recommendation API is involved. The exact expressions are in `dist/shop-flow.js:383–394`. The new `catalogueCareAreas()` returns the label list without expressions. Patient Orders removes tags absent from the whole eligible catalogue, not from the current brand or search subset. It appends an untagged choice when needed. The current data has 43 tagged packs, 76 untagged and no multitag packs.

| Key | English | Hindi | Packs before other filters | Present in select |
|---|---|---|---:|---|
| empty string | All diseases / care areas | सभी रोग / देखभाल क्षेत्र | 119 | Yes, default |
| `digestion` | Digestion & piles | पाचन व बवासीर | 10 | Yes |
| `renal` | Kidney & urinary | गुर्दा व मूत्र | 5 | Yes |
| `liver` | Liver health | लिवर | 3 | Yes |
| `metabolic` | Metabolic & thyroid | मेटाबोलिक व थायरॉइड | 3 | Yes |
| `joints` | Joint & muscle | जोड़ व मांसपेशी | 9 | Yes |
| `skin` | Skin & hair | त्वचा व बाल | 6 | Yes |
| `respiratory` | Respiratory | श्वसन | 4 | Yes |
| `women` | Women’s health | महिला स्वास्थ्य | 3 | Yes |
| `veins` | Vein care | नसों की देखभाल | 0 | No; declared by shop only |
| `untagged` | No care-area tag | बिना देखभाल टैग | 76 | Yes |

### Input and button contract

| Control / event | Validation and operation | Result |
|---|---|---|
| Search catalogue · `data-care-search` | Native search, autocomplete off, maxlength 120, value sliced to 120. Trim and locale-lowercase for matching. Single contiguous substring in the space-joined ID, name, raw pack and brand. Not a set of independent words; does not search form or tag labels. | On input, limit returns to 12; only `data-care-results` is replaced. Whitespace-only raw input still exposes Clear filters even though the trimmed query matches every row. |
| Brand · `data-ssf="rxbrand"` | Empty string or exact brand label from unique catalogue values; `filterBrand` assigns the selection directly. No secondary allowlist. | ANDs with remaining predicates. Limit 12, rerender, return focus to the select. |
| Disease / care area · `data-ssf="rxdisease"` | One select value. Unknown key falls back to empty string. `untagged` accepts missing or empty arrays; otherwise array must include key. | ANDs with brand and text. Limit 12, rerender, restore select focus. Never modifies chart directions. |
| Clear filters · `rxclear` | Appears if raw query, brand or disease is nonempty. | Clears all three; restores limit 12 and hides itself. No medicine or food map reset. After removal of the button, focus falls back to the panel heading. |
| Show more packs · `rxmore` | Appears only if full hit count exceeds current limit. | Adds 18 to limit, retaining all earlier rows in catalogue order. |
| Add to Rx · `rxadd:ID` | Requires indexed ID and absence from medication map for insertion. | Adds a blank record for dose, frequency, duration, use and timing, invalidates locked quote, updates editor count, shows the notice “Pack added. Open Prescription & charts to write directions.” The pack button becomes disabled “Added” with a check. |
| Edit prescription (count) · `pt:plan` | No minimum count. | Opens Prescription & charts. “Browse all products” / All products returns to the current filters. “Remove” deletes the selected row and invalidates the quote. |
| Preview patient copy · `pt:care` | Button in the editor disabled unless at least one medicine or diet row exists. The separate Patient copy tab can still open an empty view. | Renders a practice copy. “Download practice copy” appears when there are rows and creates `saatvik-sample-patient-chart.txt` from a browser data URI. “Edit charts” returns to the editor. |
| Prepare sample quote · `rxquote` | Maps only `TOP-SAB-004`, `TOP-SAB-005`, `TOP-SAB-010` into priced demo lines. Keeps draft lines for matching indices; new ones start with quantity 1, discount 0. | Opens the sample-quote composer. Other packs remain in the practice prescription, not in the priced draft. |

The editor is an existing downstream screen. Dose & unit, Frequency and Duration are optional text, each capped at 100 characters. Route / how to use is capped at 240. Meal timing accepts blank, `before`, `with`, `after`, `other`. Diet item buttons add Rice, Roti, Dal, Cooked vegetables, Fruit, Curd, Soup or Other food (blank name); name limit 80, portion/preparation limit 160. Meal/time stores a string index for Choose meal / time, Breakfast, Lunch, Dinner, Snack, Other. No form completeness or medical validation is added. A row with no medicine directions displays “No directions entered.”

| State | Rendered behavior |
|---|---|
| Initial / success | “119 matching packs”, first 12; `role="status"` reports total hits, not visible card count. “1 matching pack” for one hit; Hindi uses “मिलते-जुलते पैक”. No retail price or stock status. Image uses lazy loading and async decoding; absent image uses a box icon. |
| Empty | “0 matching packs” and “No matching packs. Change or clear the filters to see more products.” Active criteria reveal Clear filters. |
| Loading | No async filter fetch, spinner or intermediate state. |
| Error | No dedicated filter error. Missing optional catalogue getter falls back to an empty list. A key outside the populated disease list resets to all. |
| Disclosure | “Care-area tags help you browse the catalogue; they are not prescribing advice.” / “देखभाल टैग उत्पाद खोजने के लिए हैं, दवा लिखने की सलाह नहीं।” |

**Reference interaction:** Select Flowgra, Joint & muscle, search `40 tablets`. One row remains, Joint O Care Tablet (`TOP-FLO-152`). Add it, open the editor and return. All three filters remain. Switch the category to Liver health to get zero. Clear filters restores 119 with “Edit prescription (1)”. Hindi untagged results include Sanjeevni Kadha.

**Source:** `dist/shop-flow.js:346–350,379–397,683–685`; `dist/platform-sections.js:56–105,126–156,185`; `dist/platform-sections.css:22–24,36–44`; `scripts/patient-orders.test.mjs:19–40`.

## Dr. Tool → annual offers, requests and activation

**Real:** price display, sign-in/access query, saved request, operator review endpoints, receipt deduplication and one-year entitlement record when configured. **External/manual:** invoicing, payment, independent payment verification, and sending the prefilled WhatsApp message. **Demo/training:** the public sample, sandbox and gated clinical workspace all use fictional data. The operator role is not the demo administrator.

### Card and dialog data

| Key | EN / HI plan name | Seat text | Annual INR | Badge |
|---|---|---|---:|---|
| `clinic` | Clinic Desk / क्लिनिक डेस्क | 1–2 doctors | ₹3,000 | 70% OFF / 70% छूट |
| `daycare` | Therapy Centre / थेरेपी सेंटर | 2–3 doctors · up to 6 therapists | ₹5,000 | 50% OFF / 50% छूट |
| `hospital` | Hospital Suite / हॉस्पिटल सूट | 5–10 doctors · up to 20 therapists | ₹7,500 | 25% OFF / 25% छूट |

The client defines `standardAnnual=10000`, formats `'₹'+n.toLocaleString('en-IN')` in both languages and computes `Math.round((standardAnnual-n)*100/standardAnnual)`. The common comparison uses a `del` element. The hero reads the first row's price, not a database minimum. The server independently owns the same three offer amounts in rupees. The client and server do not fetch a shared pricing table. Seat text is descriptive; the request does not collect or validate seat counts. The comparison is a planned reference, not a prior sale. There is no discount-code field.

### Member flow and states

1. Open `/dr-tool` or `/portal.html?view=dr-tool`. The rail `#dt-plan-list` in `#dr-annual` renders the three cards before access resolves. Previous/next move one card stop; left/right arrows and Home/End work when the rail itself is focused. Edge controls are disabled within 2px. Repainting restores prior horizontal offset. Scroll behavior is smooth unless reduced motion is requested.
2. `GET /api/dr-tool/access` runs without cache on mount and on the member event when the desk slot exists. Returns sign-in, active subscription, pending request, and for authorized users operator status. While unknown or after a failed check, selecting a plan opens “Check subscription access” and asks the user to refresh. There is no empty price list or price-fetch spinner.
3. Guest → “Choose plan” opens the comparison, offer, seats and “Sign in to choose plan”. Sign-in opens the member dialog if present; fallback goes to the hosting sign-in path with a return to Dr. Tool. It does not auto-purchase. A demo user sees “Demo account”, cannot make a real request and may have an “Open admin sandbox” action. An active subscriber sees “View plan status” on all cards; selecting one opens the actual owned plan and links to “Open training workspace”.
4. A signed-in member with no active subscription sees “View my request” only when both plan ID and `amountInr` exactly match the card. Otherwise “Choose plan” opens a confirmation dialog. Any returned recognized request is also shown below the rail, including earlier quotes. Merely viewing the screen changes no price or entitlement.
5. “Confirm plan request” sets a busy flag, disables the button and sends only the plan ID. Success repaints the cards and opens “Request received” with the plan, reference, saved amount and no-payment notice. “Contact subscription team” opens a new tab at `https://wa.me/919220358400?text=` plus URL-encoded `Hello Saatvik, please review my Dr. Tool subscription request {reference}.` No message sends automatically. Failure opens “Request not confirmed” and instructs the user to refresh before retrying. Closing the dialog pauses any contained video and restores focus.
6. A current entitlement permits `GET /api/dr-tool/workspace.js`; opening a failed script shows “Cannot open this workspace”. An active administrator sandbox gets the hospital-mode training script in sandbox mode, not a real subscription. The public 30-second desk timer starts on opening a sample, not on page load. Its session-storage key is `sv-dr-tool-preview-30-v2`. The 28-second free walkthrough is independent of the plan request.

### Billing operator flow

1. An operator matched against `DR_TOOL_BILLING_ADMIN_IDS` can open “Subscription operations”. No configured IDs means no billing operator via this check. The modal loads `GET /api/dr-tool/billing` and lists up to 100 pending requests, oldest update first: reference, plan, contact email or dash and amount. Empty: “No pending requests.” Failure: “Billing list unavailable”.
2. “Review payment” opens the chosen row. Reference, plan and amount are displayed from the row, not editable. The only entered values are a trimmed transaction-reference string, maxlength 80, and a checkbox confirming independent full-amount verification. The client requires `^[A-Za-z0-9._:-]{6,80}$` and the box checked, otherwise “Enter the verified reference and confirm the payment check.”
3. “Activate paid subscription” blocks duplicate clicks with `busy` and sends the displayed row identity, recorded amount, receipt and boolean. Success: “Subscription activated”, reference, “See pending requests” to reload. A non-OK response gives “Not activated. Refresh the list and verify payment and operator permissions.” A thrown fetch error gives “Activation not confirmed. Reload the billing list.” The code does not independently contact a bank or payment provider.

### API and persistence

| Endpoint | Inputs and validation | Success and failure behavior |
|---|---|---|
| `GET /api/dr-tool/access` | Server-resolved identity. Non-demo ID must be nonempty, at most 200 characters, without whitespace or ASCII control/DEL. | Missing/invalid ID returns signed out with null subscription and request. Real member sees a nonrevoked entitlement with start ≤ now and end > now if its plan is recognized, and any unactivated intent. Demo response has null subscription and request; `sandboxAccess` requires tool permission and unexpired session. |
| `POST /api/dr-tool/subscription-request` | Exactly one JSON object key, `plan`, with a string matching one of the three plan keys. No amount, email or reference accepted from the form. | 200 with `request:{reference,plan,amountInr}`, `charged:false`, `active:false`. 400 invalid selection; 409 already active. |
| `GET /api/dr-tool/billing` | Only allowlisted operator. | 200 with `pending` array; fields `reference`, `plan`, `amountInr`, `contactEmail`, `updatedAt`. Missing operator access: 403. |
| `POST /api/dr-tool/activate` | Operator only. Reference matches `^DT-[A-F0-9]{8}-[A-F0-9]{3}$`; valid plan key; amount a positive safe integer; `verified` exactly true; receipt matches the reference-input expression above. The reference, plan and amount must match the same stored request. | 200 with `activated:true`. 400 invalid format/verification; 403 self-approval or nonoperator; 409 if request changed, already active/unavailable, or duplicate receipt/request. |
| `GET /api/dr-tool/workspace.js` | Active subscriber or eligible demo sandbox. | Private JavaScript containing the allowed plan/mode. Inactive non-demo: 403. Missing workspace source for active subscriber: 503. |

For both POSTs: same-origin check, JSON content type, maximum 384 bytes including streamed payload; wrong media type 415, oversized body 413, empty or invalid JSON 400. Wrong method 405. Non-demo protected actions with no valid identity return 401, cross-origin POSTs 403, missing DB for real service operations 503. Demo accounts are denied real billing actions with 403. The worker wraps uncaught service failures as 503.

- `sv_dr_tool_intents`: one row per account. The server takes up to 254 characters from trimmed trusted email and stores null without `@`. New references use `DT-` plus the first 12 uppercased characters of a random UUID. A pending reconfirmation retains reference, replaces plan and amount with the current server quote and updates email and timestamp. A previously activated reference is replaced on a subsequent eligible request.
- `sv_dr_tool_activations` and `sv_dr_tool_entitlements`: the server hashes the uppercased receipt via SHA-256. A DB batch records activation and grants a year using UTC calendar-year increment, not a fixed 365-day constant. A matching request is checked again in the insert. Unique receipt and request constraints and the active-entitlement check prevent duplicate grants. Activation is not automatic renewal.
- Legacy example from the regression test: an unconfirmed `daycare` intent at ₹20,000 rejects activation at ₹5,000 with 409, accepts its recorded ₹20,000 if all checks pass, or can be reconfirmed before activation at the current ₹5,000. No job reprices historical records.

**Source:** `dist/tool-access.js:3–21,36–50,52–104`; `live-server/tool-access.mjs:3–78`; `live-server/transport.mjs:37–39`; `drizzle/0002_dr_tool_subscriptions.sql`; `scripts/build-worker.mjs:65–74`; `live-server/tool-access.test.mjs:62–98`; `scripts/tool-prices.test.mjs:39–52`.

## Courses → Topics and course actions

**Real, local:** counts, filtering, link generation, downloads and player controls. **External:** email client, YouTube and organizer pages. **Not implemented by these actions:** payment or confirmed enrollment. The separate classroom is not changed.

| Topic key | Label | Icon key | Count | Programme keys |
|---|---|---|---:|---|
| `all` | All courses | `grid` | 7 | All records |
| `clinical` | Clinical care | `clinical` | 2 | `guru`, `ksharasutra` |
| `renal` | Kidney care | `kidney` | 1 | `kcv` |
| `business` | Business | `case` | 1 | `abc` |
| `therapy` | Therapy | `bowl` | 1 | `panchakarma` |
| `nutrition` | Nutrition | `leaf` | 1 | `pathya` |
| `quality` | Clinic quality | `records` | 1 | `quality` |

1. Open `/courses`, or for example `/courses?topic=renal&lang=hi`. The new counts refer to the full local records grouped by first facet, not the filtered grid. The selected button starts with `aria-pressed="true"`. Select a topic to update heading, selection, result count and cards and replace the current URL state. No server request.
2. Other fields combine by AND. Allowed keys: status `all/archive/proposed`; type `all/fellowship/cme/course/outline`; resource `all/prospectus/afi-video`; sort `all/az/batches`. Unknown choices including topic revert to `all`. The `#proposed` shortcut selects proposed if status is absent. URL `q` is trimmed and sliced to 80 characters. NFKC-normalized, locale-lowercased whitespace-delimited words must each match the combined bilingual title, track, introduction, faculty, facets and topic label. “Clear filters” resets all choices and query, focusing All courses.
3. Empty state: “No matching courses” with reset. Success: localized count and tiles. No dedicated loading/error branch for the local topic list. A course tile opens `/portal.html?view=courses&course=ID` with retained browsing parameters. An unknown course ID falls through to the library. A `classroom` query takes precedence when its module is loaded.
4. Detail side stack and compact duplicate actions use the same three destinations. “Ask about next batch” for archived courses and “Express interest” for proposals both open a prefilled `mailto:ayurvedafederation@gmail.com`. “Register now” would require `enrolmentStatus === 'open'` and an HTTPS registration URL; none of these seven records opens registration. The page does not check whether mail was sent.
5. “Watch course video” or “Watch overview” focuses `#course-video`, not automatic playback. For `kcv` and `abc`, “Play video” mounts a YouTube privacy-enhanced iframe; a separate YouTube fallback link exists. Others use the browser player, local MP4, poster and English VTT. Document actions use `download`: `guru` and `abc` get archived prospectus extracts, `kcv` a guide, the four proposals outlines. No custom success/failed-download modal. The mobile Resources menu closes on link click or Escape.

**Source:** `dist/course-catalogue.js:1–55,73–106,115–183,189–201`, `dist/courses-section.css:89–138,279`, `dist/sidebar.css:3–94`, `scripts/sidebars.test.mjs`.

## Top Brands and Build Your Brand → form rails

**Real, local:** the rail renders inline SVG based on each form, labels and counts from committed product metadata. It does not wait for prices. Changing the styling did not replace card photos, rates, checkout logic or the existing shop disease selector.

| Catalogue scope | All | Tablets & capsules | Liquids | Powders | Oils | Pastes & avaleha | Teas | Personal care | Sets | More forms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Classical / Ayurveda | 148 | 65 | 27 | 22 | 23 | 7 | 1 | 0 | 0 | 3 |
| Classical / Unani | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Patent / Ayurveda | 26 | 11 | 2 | 4 | 2 | 2 | 4 | 0 | 0 | 1 |
| Patent / Unani | 40 | 12 | 14 | 2 | 2 | 3 | 0 | 6 | 0 | 1 |
| Top Brands / All | 118 | 57 | 31 | 14 | 4 | 4 | 0 | 3 | 4 | 1 |
| Sabka Vaidya | 42 | 23 | 5 | 10 | 2 | 1 | 0 | 1 | 0 | 0 |
| Pranacharya | 74 | 33 | 25 | 4 | 2 | 3 | 0 | 2 | 4 | 1 |
| Flowgra | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- Enter `/top-brands` or `/build-your-brand`. Select a brand or a collection and system. Each actual form in scope gets one button. The All button is always present; zero-count form buttons are absent. Counts deduplicate by `r.g + '~' + r.n` within scope, before optional search, pack and topic filters. They are neither pack counts nor live stock totals.
- A form selection sets `form` and removes `pack`; All removes both. Each changes browser history, restores pinned rail/strip scroll and focuses its selected control. Form keys in table order: `tabs`, `liquids`, `powder`, `oil`, `paste`, `tea`, `care`, `sets`, `other`. A missing form in the selected scope resolves to All. A pack key with no match for that form resets to empty. An unknown care-area key also resolves to empty.
- Grid criteria intersect form, pack, tag and search words. Search is capped at 150 characters. Sort is `featured`, `az` or `za`. Initial grid limit 20; Show more products adds 20 and focuses the first newly shown card. Clear filters removes `form`, `pack`, `q`, `topic` but not branch or sort. A card opens its pack detail.
- Empty branch: “No catalogue packs are listed in this range yet.” with a brand/collection alternative. Empty intersection: “No matching packs” with reset. No loading/error state for rail categories themselves. Adjacent rate data uses `GET /api/commerce/catalogue`: checking, ready, “Rate to be confirmed” for missing rates or “Price unavailable” after failure. Count data is unaffected.

**Source:** `dist/shop-flow.js:346–397,411–455,464–489,501–524,592–603,636–680`; `dist/sidebar.css:3–94`. Counts were taken from the category buttons generated with the local fixture in `scripts/catalogue.test.mjs:5–26`.

## Dr. Talk → Haritaki photo attribution

**Real:** the feed is API-backed; the credit itself is static HTML with ordinary external links. Open `/portal.html?view=doctor-talk&thread=haritaki` or locate the card in the feed. When the record ID is `haritaki`, the media renderer uses `/dr-talk-haritaki.jpg` (width attribute 1203, height 1221) and the two links:

| Control | Target |
|---|---|
| Image credits / चित्र का श्रेय | `https://commons.wikimedia.org/wiki/File:Haritaki_(Terminalia_chebula)_fruits.jpg#Summary` |
| CC BY-SA 4.0 | `https://creativecommons.org/licenses/by-sa/4.0/` |

Both use `target="_blank"` and `rel="noopener noreferrer"`. No fields, validation, success message or external-link error handling. The host feed uses `GET /api/social/feed`; it renders a loading message, “No discussions here yet.” if empty, or “The feed could not be loaded.” and “Try again” on failure. The changed caption does not hide the profile, verified badge or article text. No broad name-removal filter exists.

**Source:** `dist/discussion.js:21–35,44,50–52,60–66`, `live-server/discussion.test.mjs:52–58`.

## Home tiles and profile shortcuts

**Real navigation only.** Home links are generated from the shell; there are no new forms, validation, loading, empty, error or success components for the links. Selecting a link performs regular navigation. The four changed fills apply to Home, not to the destination pages. The two unchanged green fills still receive the shared focus style.

| Surface | Control → value of `view` in `/portal.html?view=VALUE` | Icon key |
|---|---|---|
| Home | Dr. Talk → `doctor-talk` | `talk` |
| Home / You | Courses → `courses` | `book` |
| Home | Build Your Brand → `launch-brand` | `leaf` |
| Home | Top Brands → `top-brands` | `bag` |
| Home | Partner & Grow → `partner` | `shield` |
| Home | Real Feedback → `feedback` | `heart` |
| You | Saatvik 20:20 League → `quiz` | `star` |
| You | Coins & rewards → `coins` | `coins` |
| You | Patient Orders → `patient-orders` | `patient` |
| You | My Orders → `track-order` | `truck` |

Hindi shell links append `&lang=hi`. The You page's workspace-account status check and separate external Saatvik account link do not gate the shortcuts. No admin or buyer class is selected by the new visual treatment. The shared icon wraps existing SVG symbols; it does not introduce a library download or additional network request.

**Source:** `dist/practice-home.js:3–11,24`; `dist/shell.js:2–11,19`; `dist/desk.js:10–11,38`; `dist/member-v8.js:26–36`; `dist/portal.js:3–12`; `dist/experience.css:54–82,114`.
