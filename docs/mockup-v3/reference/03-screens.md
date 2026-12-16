# 03 — Screen list · v10

The two HTML entry points are `dist/index.html` and `dist/portal.html`. The portal injects one section into `#portal-app`. Rows with a bracketed state describe a selection, panel, dialog or action on the preceding URL, not an extra URL. Braced values are parameters. A fragment names a DOM element, not necessarily a scroll position restored after asynchronous loading. Screen names in this index identify functions or visible surfaces; they are not proposed Next.js components.

## Access key

| Access in tables | Exact boundary |
|---|---|
| All | Visitors, regular buyers, bulk buyers, doctors, students and admins. A button can be visible without permission to complete its action. |
| Member | Signed-in account. The workspace's own demo sessions can reach supported sandbox features. Native identity takes precedence. |
| Native | Signed-in hosting account, not a demo cookie by itself. Live and scored League use this separately from the member resolver. |
| Contributor | Signed-in Dr. Talk doctor, student or social admin. Distributor, stockist and other profiles cannot publish or write comments. |
| Verified contributor | Verified doctor or student, or social admin for publishing. Verification of a professional profile is not a medical endorsement. |
| Buyer | Regular buying through Top Brands or volume buying through Build Your Brand. These are catalogue choices, not stored user roles. Either catalogue permits public browsing and cart editing; both require a verified account for order creation, including server validation of demo orders. Staff status alone does not substitute for purchase verification. |
| Learner | Active enrollment for that classroom, course admin, or an authorised course sandbox account. A classroom device lease is also required for protected lesson access. |
| Tool user | Active annual entitlement or the authorised clinic demo. Inside, staff roles are selectable training views, not different staff credentials. |
| Admin | Scoped per service. Social, course, trade, partner and Dr. Tool billing permissions are independent. Live and League use the same configured admin identifiers or matching owner email. No universal admin page. |

Source: `scripts/build-worker.mjs:64–74`; `live-server/auth-v8.mjs:15–28,50–59`, `social-v8.mjs:61–85,128–156`, `commerce-v8.mjs:71–90`, `classroom-v8.mjs:39–58`, `tool-access.mjs:22–33,62–70`, `api.mjs:11–17`, `league.mjs:9–13`. Normal hosting sign-in/out is provided outside the two pages. No account passwords or user records are required to interpret the tables.

## Router, home and account

| URL or state | Purpose | Access | Components |
|---|---|---|---|
| `/`, `/index`, `/index.html` · `#practice-home` | Home | All | `sx-cover`, SVG window into campaign art, two CTAs, six discovery links, five practice links, Live and League features, brand story image linking to `/brand-story.webp` |
| Both entry points · `#sv-mast`, `#sv-foot` | Shared navigation | All | `sx-skip`, brand, finder trigger, language, Updates, Cart, You, `sx-mainnav`, `sx-worknav`, `sx-dock`, footer About/Partner/telephone/WhatsApp |
| Both entry points · [Search or Ctrl/⌘ + K] | Find sections and offer catalogue/course searches | All | `dialog.sx-finder`, search input, section matches, three `q` links on nonempty text, close button |
| `/portal.html?view={key}`, `/portal?view={key}`, mapped section paths | Mount the requested portal section | All, then section checks | `#portal-app`, shared shell; query `view` takes priority over path. `lang=hi` selects Hindi where provided; English default. |
| `/portal`, `/portal.html` without a view, or unknown ordinary view on portal | Section unavailable | All | “Find a section”, message, home link. This is distinct from an unknown unserved path returning HTTP 404 text. |
| `/profile` · `view=profile` | Account and workspace shortcuts | All | `sx-desk-grid`, `sv8-profile-access` sign-in/out panel, external original account link, courses/quiz/coins/patient orders/my orders shortcuts |
| Portal [member sign-in] | Authenticate or use a supplied sandbox | All | `dialog.sv8-member`, hosted account link, conditional demo login/password form, feedback, close. Hosted redirects: `/signin-with-chatgpt?return_to={encodedPath}` and `/signout-with-chatgpt?return_to={encodedPath}`. |
| `/updates` · `view=updates` [all] | Read three editorial notices | All | `ss-tabs`, `ss-card`, learning/live/orders destinations, read toggles |
| `/updates` [unread] | Filter unread articles in the current browser tab | All | Unread counter, filtered cards, caught-up card, return-to-all action |
| `/about`, `/why-saatvik` · `view=why` | About Saatvik, available from footer and finder | All | Three destination cards, member-guide FAQ disclosures, help desk and phone link |
| `/feedback` · `view=feedback` [All / English / Hindi] | Read two original letters | All | `svf-rail`, language buttons, arrow controls, cards and count. Full-size links load `/feedback-english.jpg` or `/feedback-hindi.jpg` directly. |
| `/coins` · `view=coins` · `#sv-calc` [product] | Estimate product rewards and redemption | All | Amount, balance, recent-use checkbox, `#sv-estimate`, wallet and rules panels |
| `/coins` [course] | Estimate course redemption | All | Same calculator, recent-use input disabled. Wallet opens `https://saatvikvaidya.in/coins`, not an in-app ledger. |

Routing source: `live-server/transport.mjs:3–7,49–62`, `dist/portal.js:2–12`, `dist/shell.js:2–19`, `dist/practice-home.js:5–28`, `dist/desk.js:2–39`, `dist/member-v8.js:5–37`, `dist/platform-sections.js:164–185`. The header Cart always links to the Top Brands cart. Links in the shell use the query-key form. Section URLs below can use the displayed clean path or the corresponding portal key with additional parameters joined by `&`.

## Dr. Talk

| URL or state | Purpose | Access | Components |
|---|---|---|---|
| `/doctor-talk` · `view=doctor-talk` [all] | Latest posts | All: guest sees only the three public seeds; member sees the scoped feed | `ds-hero`, Live link, composer, filters, post cards, expand/collapse, load more, guest gate and sign-in dialog |
| `/doctor-talk` [following] | Posts by followed accounts | Member | `ds-chip`, filtered feed, empty state |
| `/doctor-talk` [saved] | Bookmarks | Member | `ds-chip`, filtered feed, save toggle |
| `/doctor-talk` [search, topic, format or author] | Narrow the current feed | All within accessible posts | Search, topic and kind selects, author filter, reset; these are feed request fields, not shareable query filters |
| `/doctor-talk?thread=haritaki` | Expanded Hindi article and specimen photo | All | `ds-fulltext`, image, source and licence links, post toolbar |
| `/doctor-talk?thread=community-reel` | Shared video | All | `ds-video`, social embed and original link |
| `/doctor-talk?thread=child-course` | Child-health course poll | All to view; member interaction to vote | `ds-poll`, choice buttons; totals and percentage fills after vote |
| `/doctor-talk?thread=referral-note` | Admin seed on referral notes | Member | Question card and toolbar |
| `/doctor-talk?thread=follow-up-notes` | Clinical Desk seed on follow-up notes | Member | Question card and toolbar |
| `/doctor-talk?thread=classical-reference` | Learning Desk citation discussion | Member | Reference card and toolbar |
| `/doctor-talk?thread=teaching-handover` | Fictional teaching handover | Member | Case card and toolbar |
| `/doctor-talk?thread={postId}` | Open one accessible member post | Member in scope | Expanded card; shared links use `/portal.html?view=doctor-talk&thread={postId}` |
| `/doctor-talk` [author] | Inspect a post author | All within accessible posts | `ds-dialog`, avatar, name, badge if verified, role, follower/following counts when available, View posts |
| `/doctor-talk` [share] | Share a thread | All within accessible posts | Native share or clipboard; read-only URL dialog on non-cancellation failure |
| `/doctor-talk` [comments] | Read or add replies | Member after profile setup to open through UI; contributor to write | `ds-thread`, comments, empty prompt, conditional reply form |
| `/doctor-talk` [setup] | First discussion profile | Member with unset role | `ds-dialog`, display name and professional role: doctor, student, distributor, stockist, other |
| `/doctor-talk?profile=verify` [verify] | Request verification, see review status or verified message | All to enter; routes to login, setup, contributor form, pending notice, verified toast or role restriction | Council/college, registration/enrollment reference, submit. No document-upload field. |
| `/doctor-talk` [review] | Review pending profiles | Social admin | Verification queue, applicant reference and institution, approve/decline |
| `/doctor-talk` [compose: text] | Create discussion | Contributor | Heading, body, topic, submit in `ds-dialog`; restricted roles see professional-posting message |
| `/doctor-talk` [compose: image] | Photo post | Verified contributor | Standard post fields plus image picker |
| `/doctor-talk` [compose: video] | Video-link post | Verified contributor | Standard post fields plus Facebook/YouTube URL |
| `/doctor-talk` [compose: poll] | Poll post | Verified contributor | Standard post fields plus four option inputs, first two required |
| `/doctor-talk` [postmenu / commentmenu] | Manage a post or reply | Member | Post: hide, report, delete own. Comment: report, delete own or moderate as social admin. |
| `/doctor-talk` [report] | Submit moderation reason | Member | Target-specific form; spam, abuse, privacy or unsafe information |
| `/doctor-talk` [askdelete] | Confirm removal | Author in UI; admin also for comments | Deletion warning and confirmation; server does not allow removal of seed posts |

Source: `dist/discussion.js:15–16,27–103`, `live-server/social-v8.mjs:3–23,85–186`. The thread query is `thread`, not the API's `post`. Public and signed-in ordering differ: signed-in database posts precede curated rows. Following, likes, saves, voting and the comment toggle prompt unconfigured members for initial profile setup. Social admin permission is not inferred from the displayed name of the Saatvik Admin seed.

## Saatvik Live

| URL or state | Purpose | Access | Components |
|---|---|---|---|
| `/live` · `view=live` | Broadcast hub, linked from community and courses | All | `svl-hero`, tabs, On air now when applicable, upcoming, replays, previously discussed, speaker link; Dr. Talk selected in main nav |
| `/live?speaker={speakerId}` | Speaker-filtered hub | All | Tagged event groups and topic archive. `speaker=dr-abhishek` adds an author-shared YouTube post. |
| `/live` [presenter account ID] | Display own account identifier to share with organiser | Native | `svl-account` disclosure, output, show button |
| `/live` [Admin studio: speaker] | Verify presenter | Live admin | Public speaker ID/name, private account ID, verification checkbox |
| `/live` [Admin studio: schedule] | Schedule approved room | Live admin | Session title, slug, verified presenter, IST start, YouTube ID, optional host/moderator, replay consent |
| `/live` [admin archive] | Unpublished ended rooms | Live admin, no speaker filter | Event group and private room links |
| `/live?session={slug}` [scheduled] | Announced event | All | Session title/time, status, share, speaker link and placeholder |
| `/live?session={slug}` [live] | Watch broadcast | All to watch; Native to interact | Click-to-load YouTube player, fallback link, approved questions, visible audience, likes, ask form and presence controls |
| `/live?session={slug}` [replay] | Watch approved recording | All to watch; Native to like | Same player, approved Q&A, no new questions |
| `/live?session={slug}` [ended, replay not allowed] | Private ended room | Room controllers only | Room information and controls, no public player |
| `/live?session={slug}` [controls] | Open or end room; change replay approval | Live admin, delegated moderator or registered matching host to open/end; only admin for replay permission | `#svl-control`, conditional actions. The encoder is external. |
| `/live?session={slug}` [queue] | Moderate questions | Live admin or assigned moderator | `#svl-queue`, pending/approved rows, approve or hide |

Source: `dist/live-room.js:4–9,32–101`; `live-server/api.mjs:11–17,89–107`. A valid session parameter takes precedence over the hub. These are not the private live lessons in My classroom.

## Courses and My classroom

| URL or state | Purpose | Access | Components |
|---|---|---|---|
| `/courses` · `view=courses` · `#programmes` | Browse seven programmes | All | Academy hero, jump links, topic rail, status/type/sort/resource controls, cards, count and empty/reset state |
| `/courses#proposed` | Preselect proposals unless status is supplied | All | Same grid filtered by status |
| `/courses#course-resources` | Guides and resources | All | Reference shelf and document links |
| `/courses#past-learning` | Past batches and feedback | All | Three course previews, muted autoplay control, YouTube launch buttons, feedback invitation and disclosure; approved learner reel array is empty |
| `/courses?course=guru` | Ayurveda Guru, three completed batches | All | Course detail, local overview, archival prospectus excerpt, guide and feedback |
| `/courses?course=kcv` | Kidney Care Vaidya, three completed batches | All | Course detail, YouTube launch, guide, AFI source and feedback |
| `/courses?course=abc` | AYUSH Business Excellence, one completed batch | All | Course detail, YouTube launch, archival prospectus excerpt, guide, AFI source and feedback |
| `/courses?course=panchakarma` | Panchakarma Day-Care Safety proposal | All | Course detail, local overview, PDF outline, interest link |
| `/courses?course=pathya` | Pathya in Practice proposal | All | Course detail, local overview, PDF outline, interest link |
| `/courses?course=ksharasutra` | Ksharasutra: Case Selection & Referral proposal | All | Course detail, local overview, PDF outline, interest link |
| `/courses?course=quality` | AYUSH Clinic Documentation & NABH Readiness proposal | All | Course detail, local overview, PDF outline, interest link |
| `/courses?course={id}#course-video` | Play the selected preview | All | Inline video or YouTube button mounting an iframe |
| `/courses?course={id}#course-documents` | Retrieve public resources | All | Downloads and conditional source links; `ac-side` action rail or mobile `ac-more` disclosure |
| `/courses?course={archiveId}#past-learning` | Course-specific feedback | All | Learner invitation, publication disclosure and email link. Proposals instead link to the central archive. |
| `/courses?classroom={id}` [access] | Enrolled-learning entry | All see applicable gate | `cl8-hero`, sign-in, no-enrollment or retry panel; eligible-class links, enrollment reference where available |
| `/courses?classroom=guru` | Ayurveda Guru classroom, 24 session slots | Learner | Class nav, progress, session library, assessment and device controls |
| `/courses?classroom=kcv` | Kidney Care Vaidya classroom, 3 slots | Learner | Same classroom components |
| `/courses?classroom=abc` | AYUSH Business Excellence classroom, 8 slots | Learner | Same classroom components |
| `/courses?classroom=orientation` | Classroom orientation, 1 slot | Authorised course demo only | Sandbox class, sample lesson and worksheet |
| Classroom [session tile] | Review session availability | Learner | `cl8-tile`, status, mode, title, optional IST countdown, notes link, join/watch/replay controls when unlocked |
| Classroom [recorded] | Watch and resume | Learner with unlocked recording | `cl8-stage`, watermarked HTML video, saved progress and completion action |
| Classroom [live] | Enter approved meeting | Learner with unlocked live session | `cl8-stage`, private meeting link opening externally, attendance notice |
| Classroom [assessment] | Submit end-of-course answers | Learner, sessions complete and questions available | `cl8-exam`, radio fieldsets, submission, latest result, retry if failed |
| `/api/classroom/{id}/certificate` | Download certificate PDF | Learner after completion and passing at 70% or more | Download action in assessment panel; sample certificate for demo |
| `/api/classroom/{id}/notes?num={n}` | Download session notes | Learner with open session and notes | Conditional PDF link; sample worksheet in demo |
| Classroom [release device] | End active device lease | Learner | Release button, confirmation and Reopen here action |
| Classroom [author] | Add four-choice MCQ | Course admin or sandbox educator | Author studio disclosure, question, four answers and correct choice |
| Classroom [lesson] | Schedule a session | Native course admin | Session number/title, delivery, release, duration, media, optional notes |
| Classroom [enrol] | Confirm paid enrollment | Native course admin | Learner ID, receipt, days, independent payment confirmation |
| Classroom [attendance] | Record verified attendance | Native course admin | Learner ID, live session number and verification checkbox |

Source: `dist/course-catalogue.js:5–56,72–203`, `dist/saatvik-media.js:4–22,49–121`, `dist/classroom-v8.js:4–63`, `live-server/classroom-v8.mjs:2,39–83`. Course filters: `topic=all/clinical/renal/business/therapy/nutrition/quality`, `status=all/archive/proposed`, `type=all/fellowship/cme/course/outline`, `sort=all/az/batches`, `resource=all/prospectus/afi-video`, `q={search}`. Slash-separated values here and below are alternatives. Each detail has audience/modules/outcome and faculty or status panels. No current course object enables registration: the primary action is a mail link. Unknown course IDs render the catalogue; the presence of `classroom` supersedes `course` and unknown classroom keys default to Guru. Session counts are slot counts, not counts of supplied recordings.

## Catalogues and checkout

| URL or state | Purpose | Access | Components |
|---|---|---|---|
| `/top-brands` · `view=top-brands` | All ready-made brands, 119 packs | All; regular buyer flow | `svs-trade`, three steps, brand tabs, category sidebar, filter bar, grouped cards, MRP and cart |
| `/top-brands?brand=sabka-vaidya` | Sabka Vaidya, 42 packs | All | Filtered catalogue including four announcement-only packs |
| `/top-brands?brand=pranacharya` | Pranacharya, 74 packs | All | Filtered catalogue |
| `/top-brands?brand=flowgra` | Flowgra, three packs grouped under two names | All | Filtered catalogue and pack variants |
| `/build-your-brand` · `view=launch-brand` | Build Your Brand, 222 packs across branches | All; bulk buyer flow | `svs-build`, three steps, collection and system tabs, form sidebar, filters, grouped cards, base net and cart |
| `/build-your-brand?collection=classical&system=ayurveda` | Default range, 156 packs under 148 names | All | Classical and Ayurveda tabs, product grid |
| `/build-your-brand?collection=classical&system=unani` | Listed empty range | All | Empty-range panel, switch to Patent |
| `/build-your-brand?collection=patent&system=ayurveda` | 26 packs | All | Patent and Ayurveda tabs, grid |
| `/build-your-brand?collection=patent&system=unani` | 40 packs | All | Patent and Unani tabs, grid |
| Both catalogues · `#svs-catalogue` | Narrow and sort products | All | Search, form rail, pack chips, care-area selector, sort, clear filters, more or empty results |
| `/top-brands?item={packId}` | Product configuration | All; verified member for discounted rate | `svs-detail`, artwork, pack selector when applicable, MRP, verification CTA, quantity, total and add/update |
| `/top-brands?item={announcedId}` | MRP pending | All | Artwork and coming-soon notice instead of pack order form. IDs `TOP-SAB-S030`, `TOP-SAB-S031`, `TOP-SAB-S033`, `TOP-SAB-S034`. |
| `/build-your-brand?item={packId}` | Configure product, artwork and batch | All | `svs-detail`, image gallery where supplied, variants, base rate, tier buttons, quantity, total and add/update |
| `/top-brands?cart=1` | Review ready-made packs | All | `svs-review`, priced rows or empty state, edit quantity, remove, sign-in/verification hint where applicable, continue |
| `/build-your-brand?cart=1` | Review formulation batches | All | Separate `svs-review`, pack counts and designs, totals, remove, personalise |
| Build Your Brand cart [step 1] | Brand details | All with cart; demo substitutes fictional details | `ls-editor`, brand and marketer fields, logo or text only, optional per-pack MRP and estimate |
| Build Your Brand cart [step 2] | Sticker proof approval | All reaching step 2 | `ls-sheet` per pack, reference beside custom panel, edit, full proof and required approval |
| Checkout or saved order [open proof] | Read or print full sticker proof | Checkout participant or authorised saved-order viewer | `dialog.ls-proof-dialog`, toolbar, print/save PDF via browser, close |
| Either cart [step 3] | Delivery and payment review | All see applicable gate; verified buyer and complete rates to submit | Recipient, phone, street, city, state, PIN; item table, estimate, sign-in/verification or submission; fictional delivery for demo. Top Brands starts here. |

Source: `dist/shop-flow.js:6–359,378–455,467–525,529–680`, `dist/flowgra-data.js`, `dist/label-studio.js:14–68`, `live-server/commerce-v8.mjs:17–41,71–101`. Catalogue query fields are `q`, `form`, `pack`, `topic`, `sort`. Form keys: `tabs`, `liquids`, `powder`, `oil`, `paste`, `tea`, `care`, `sets`, `other` where populated. Topics: `digestion`, `renal`, `liver`, `metabolic`, `joints`, `skin`, `respiratory`, `women`, `veins`. Sort: `featured`, `az`, `za`. The router also accepts `product` for `item`, `review=1` for `cart=1`, `sv/pra/flowgra` brand codes and `ay/un` system codes. Collection parsing also accepts `pat`, `ay`, `un`, `ayurveda`, `unani` as Patent. Without a collection, Build Your Brand also reads `brand`. A valid cart switch wins over detail. Checkout steps are in-memory replacements, not permanent routes.

## My Orders

| URL or state | Purpose | Access | Components |
|---|---|---|---|
| `/track-order`, `/orders` · `view=track-order` | Own trade purchases, not patient orders | Visitor sees sign-in; member sees own records | `co-hero`, loading, error/reload, account gate, All/In progress/Delivered/Cancelled, order cards, empty state, pagination |
| `/orders?scope=operations` | Trade inbox | Trade admin; nonstaff requests remain personal | Operations scope switch, same filters and paginated cards |
| `/orders?order={id}` | Inspect purchase | Owner or trade admin for non-demo order | Status card, items, invoice if present, saved proof when compatible, journey timeline, delivery, tracking, support, buy again |
| Order [submitted] | Order received | Authorised viewer | Pending state; owner may cancel after browser confirmation |
| Order [awaiting_payment] | Pay approved invoice externally | Owner | Merchant QR and receipt upload when configured; unavailable notice otherwise; sample receipt for demo; cancellation confirmation |
| Order [proof_review] | Monitor receipt review | Authorised viewer | Review message and protected receipt link for real supplied proof |
| Order [confirmed / packing / shipped / delivered / cancelled] | Follow milestones | Authorised viewer | Timeline with times and pending marks, carrier/reference/ETA when set, actual history on cancellation |
| Order [repeat] | Rebuild current catalogue cart | Viewer with repeat action | Merge item quantities and designs, return to corresponding cart for review, not automatic reorder |
| `/orders?order={id}&scope=operations` [advance] | Set invoice, verify receipt or advance fulfilment | Trade admin; isolated simulation controls for demo owner | Unit rates, tax, delivery and conditional label approval at invoicing; courier, tracking and ETA on shipping; status-specific advance form. Submitted orders also expose staff controls without operations scope. |

Source: `dist/commerce-v8.js:5–35`, `live-server/commerce-v8.mjs:62–126`. List filters are applied to the fetched page, not sent as a whole-database status search. QR payment is in the saved order, not in label checkout.

## Partner & Grow

| URL or state | Purpose | Access | Components |
|---|---|---|---|
| `/partner` · `view=partner` [explore] | Compare partnership options | All | `.pg9-nav`, track selection cards, `#pg9-details` |
| `/partner?path=centre` | Partner Centre, default track | All | Multibrand pharmacy, clinic / day care or hospital; operating or setting up |
| `/partner?path=distribution` | Product distribution | All | District, zone or state coverage; serving or new |
| `/partner?path=educator` | Launch a course | All | Live, recorded or hybrid; outline, ready or taught stage |
| `/partner?path={track}&enquire=1` · `#pg9-form` | Apply for selected track | Visitor sign-in gate; member application; demo uses fictional details | Track focus and stage, name, business phone or email, optional organisation, city, region, agreement, inline status, saved reference |
| [mine] | Review own applications | Member | Latest 50, `.pg9-record` application details disclosure, status, reference |
| [review] | Review applications | Partner admin only; demo records excluded | Cursor pages of 25, details and status actions: received → reviewing or closed, reviewing → contacted or closed, contacted → reviewing or closed; closed has no next action |

Source: `dist/partner-v9.js:5–62`, `live-server/partner-v9.mjs:1–3,15–43`.

## Patient Orders

| URL or state | Purpose | Access | Components |
|---|---|---|---|
| `/patient-orders` · `view=patient-orders` [pt:catalogue] | All products; choose packs | All | `.ss-tabs`, `.po-tools`, catalogue search, brand and disease / care area filters, Edit prescription, match count, clear, `.po-pack-grid` with 12 initial results, Add to Rx, more results, no matches |
| [pt:plan] | Prescription & charts | All | Medicine use chart with dose, unit, frequency, duration, route / use, meal timing and removal; Diet chart with selectable foods, food / drink, meal or time, portion or preparation and removal |
| [pt:care] | Patient copy independent of purchase | All | Medicine and diet summaries, edit, text download `saatvik-sample-patient-chart.txt` when populated, prepare sample quote |
| [pt:compose] | Sample quote | All | Three illustrative SKUs `TOP-SAB-004`, `TOP-SAB-005`, `TOP-SAB-010`, quantity, discount, available and reserved stock, basket, remove and lock |
| [pt:preview] | Quote preview | All | Locked quote snapshot, directions and diet or view without purchase, full or 50% deposit, simulate order |
| [pt:track] | Order status | All | Sample order reference, payment, shipment and settlement, collected and outstanding amounts, dispatch / cancel / deliver / return, patient copy disclosure when present |
| [pt:ledger] | Friday statement | All | Current or previous sample week, net sales, balances, stock cost, margin, fees, returns, illustrative bank proceeds |

Source: `dist/platform-sections.js:43–151`, `dist/shop-flow.js:683–685`. The patient workspace uses fictional records and in-memory state. Catalogue selection and the three-item sample quote are distinct. The quote does not initiate dispensing, payment, transfers or coin awards.

## Dr. Tool

| URL or state | Purpose | Access | Components |
|---|---|---|---|
| `/dr-tool`, `/vaidya-tool` · `view=dr-tool` or `view=vaidya-tool` | Product and annual access | All | Hero, `#dr-annual`, `#dt-plan-list`, horizontal plan rail: Clinic Desk ₹3,000, Therapy Centre ₹5,000, Hospital Suite ₹7,500 |
| `#dt-practice`, `#dt-library-label` [start] | Interactive preview | All | Jump / start or desk selection starts the 30-second session timer; desk choices, action controls, remaining time and expired access prompt for sign-in or subscription; workspace access for Tool users |
| [desk:0] | OPD preview | All during preview | Fictional queue actions |
| [desk:1] | Therapy preview | All during preview | Abhyanga timer |
| [desk:2] | IPD preview | All during preview | Bed actions |
| [desk:3] | Pharmacy preview | All during preview | Sample stock actions |
| [desk:4] | Prescriptions preview | All during preview | Prescription actions |
| [desk:5] | Video consults preview | All during preview | Sample consultation actions |
| [desk:6] | Billing preview | All during preview | Sample billing actions |
| [video] | Free walkthrough | All | `dialog.dtool-dialog`, 28-second MP4, English and Hindi captions |
| [plan:clinic / daycare / hospital] | Annual subscription request | All can inspect; Native to request; demo cannot buy | Plan dialog, price, sign-in or request confirmation, pending match by plan and amount, request result, active status, service errors |
| [billing] | Subscription operations | Dr. Tool billing admin | Request list and review action |
| [review] | Verify external payment and activate | Dr. Tool billing admin, not own request | Amount, reference, verification and activation controls |
| [workspace] | Open full fictional workspace | Tool user | `/api/dr-tool/workspace.js` loads the in-page workspace; plan fixed by entitlement or selectable in clinic sandbox, staff-view selector, `.ss-toolbar`, `.ss-metrics`, team handoff |
| [cm:opd] | OPD queue; initial desk | Tool user, all plans | Physician start / close, reception slot changes |
| [cm:ipd] | Admissions and bed occupancy | Tool user, hospital | Physician admit / discharge; reception occupancy |
| [cm:rx] | Fictional prescription workflow | Tool user, all plans, physician | Fixed brittle-nail finding, onset and affected nails, review, sign and lock; not diagnosis |
| [cm:therapy] | Time therapy | Tool user, day care or hospital | Therapist start / pause / resume / end, timer events, physician view |
| [cm:stock] | Issue sample stock | Tool user, all plans, pharmacy | Signed handoffs, lot, issue and decrement |
| [cm:video] | Consultation simulation | Tool user, all plans | Reception and physician consent / waiting; physician join and close; no camera |
| [cm:bills] | Reconcile sample bill | Tool user, all plans, reception | Sample billing and reconciliation controls |

Source: `dist/tool-access.js:11–105`, `live-server/tool-access.mjs:22–78`, `live-server/dr-tool-workspace.js:49–105`. The on-page staff switch controls a training view; only subscription access is a server entitlement.

## Quiz & Win · Saatvik 20:20 League

| URL or state | Purpose | Access | Components |
|---|---|---|---|
| `/quiz` · `view=quiz` | League lobby | All | `.lg-hero`, statistics, `#lg-rounds` playlist, six topic choices and round cards |
| `#lg-standings` | Per-round leaderboard | All | Round selector, rank, alias and initial, marks and time for public completions |
| `#lg-arcade-head` [game:scratch] | Daily activity | All | Scratch surface or reveal button, three choices, feedback and local stamp; no financial reward |
| [game:spin] | Daily activity | All | Wheel, three choices, feedback and local stamp; no financial reward |
| [practice] | Untimed practice | All | Shuffled 20-question MCQ, answer check and explanation |
| [pend] | Practice result | All after practice | Score and missed-item review |
| `/quiz?round={id}` [detail] | Prepare for a round | All read; Native to score, no doctor role check | Rules, reading, board, warmup, optional public alias and consent, start / resume / result |
| [data-lg-cap] | Set displayed places | League admin | 10, 20, 50 or 100 selector |
| [active] | Scored MCQ | Native | 60-second question clock, select and lock, skip, timeout |
| [between] | Pause between questions | Native | Saved status, next, save and leave |
| [done] | Scored result | Native | Marks at five per correct answer, time, standings, remove public result when applicable |
| `/quiz?round=ayurveda-1` | 1 · The Ayurvedic case sheet | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=ayurveda-2` | 2 · Rachana Sharir: finding the site | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=ayurveda-3` | 3 · Kriya Sharir: how the body works | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=ayurveda-4` | 4 · Listening at the first visit | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=ayurveda-5` | 5 · Reading a daily-routine diary | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=ayurveda-6` | 6 · Taste and quality vocabulary | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=ayurveda-7` | 7 · Supervised measurement station | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=ayurveda-8` | 8 · What counts as evidence? | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=ayurveda-9` | 9 · Safety at the teaching clinic | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=ayurveda-10` | 10 · From case notes to handover | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=diet-1` | 11 · Listening to a food history | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=diet-2` | 12 · Food labels and a safer kitchen | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=homoeopathy-1` | 13 · Reading a homoeopathic case | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=homoeopathy-2` | 14 · Claims, labels and follow-up | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=unani-1` | 15 · Unani terms at the bedside | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=unani-2` | 16 · A Unani history in practice | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=naturopathy-1` | 17 · Lifestyle consultation skills | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=naturopathy-2` | 18 · Checking natural-health claims | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=yoga-1` | 19 · Yoga language and observation | All read; Native to score | Round rules, references, board, attempt |
| `/quiz?round=yoga-2` | 20 · An accessible, safer yoga class | All read; Native to score | Round rules, references, board, attempt |

Source: `dist/league.js:44–160`, `live-server/league.mjs:1–67`, `live-server/league-bank.mjs`. Round URLs are listed individually because they share a renderer but select different records.

## Non-production and compatibility paths

| URL or state | Purpose | Access | Components |
|---|---|---|---|
| `/__layout-check?view=dr-tool&width=390` | Local layout test, not a live screen | Local preview worker | Embedded iframe, height 820, widths 320, 375, 390, 430, 768, 1024, 1280 or 1440; default 390 |
| `FINAL-LAYOUT.html` | Repository reference, not an application route | Source readers | Standalone document |

The legacy `dist/app.js` is not loaded by either current HTML entry point. The original partner and enquiry-order fallbacks in `dist/platform-sections.js:178,180` are superseded by the portal dispatch in `dist/portal.js:10–11`. No separate live screens are counted for those fallbacks. The layout test is defined in `scripts/preview-worker.mjs:17–21`.
