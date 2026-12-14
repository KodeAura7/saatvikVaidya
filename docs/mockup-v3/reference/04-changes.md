# 04 · What changed from v9 to v10

| Snapshot | Git commit |
|---|---|
| Previous saved version 9 | `d5c4bd2fa544ef3879853504cc5807f33038ac3f` |
| Current saved version 10 | `33d8ced6f55eedcda2884e74342f2bdad249c601` |

Git reports **22 paths, 295 inserted lines, 40 deleted lines**. Two new files, no deleted files. Paths and line references below are relative to the v10 source root. A line can contain an entire template. The commit subject is “Update Site source”; reasons marked **inferred** are interpretations of the implementation, not additional requirements supplied by the owner. “Requested” refers to the supplied change requests. The tables separate changes in appearance from changes in behavior; some controls have both.

## Visual changes

| Screen or surface | v9 → v10 | Why | Source |
|---|---|---|---|
| Home → Courses tile | `.sx-topic-marigold` changes all five palette variables; exact values below. | Requested: match the quiz-card gradient. | `dist/experience.css:66,73–78` |
| Home → Build Your Brand tile | `.sx-topic-orange` changes all five palette variables. | Same requested change. | `dist/experience.css:67,73–78` |
| Home → Partner & Grow tile | `.sx-topic-lime` changes all five palette variables. | Same requested change. | `dist/experience.css:69,73–78` |
| Home → Real Feedback tile | Replaces the `apricot` class key and rule with `lilac`. No changes to link, icon ID or copy. | Same requested change. | `dist/practice-home.js:11`, `dist/experience.css:70,73–78` |
| Home → these four tiles only | Replaces the shared 145° treatment with a 150° gradient, replaces the border mix, removes the card shadow and disables the striped corner pseudo-element. Dr. Talk and Top Brands retain their existing fill variables and 145° rule. | Requested: apply to four links, not all six. | `dist/experience.css:54–78` |
| Home → all six discovery tiles | Adds `:focus-visible` outline `3px solid #174637`, offset `3px`; strengthens print selector from `.sx-cat` to `.sx-directory .sx-cat` for white background, black text and `#666` border. | **Inferred:** preserve keyboard focus and print contrast under new specificity. | `dist/experience.css:79,114` |
| Dr. Talk → Haritaki specimen only | The credit link displaying “Salil Kumar Mukherjee” now displays “Image credits” or “चित्र का श्रेय”. The CC BY-SA 4.0 label, author profile and post content remain. The link target also changed; see functionality. | Requested: remove the visible name under the photo. It was a credit, not the author byline. | `dist/discussion.js:21,44,50–52` |
| Portal → learning, shop and account navigation | Adds the last stylesheet, `/sidebar.css`, after `/experience.css`. Defines shared icon, label, count and active-state rules. Does not convert informational side panels into navigation. | Requested: consistent sidebar presentation. | `dist/portal.html:17–18`, `dist/sidebar.css:1–94` |
| Courses / Top Brands / Build Your Brand → category rails | New shared two-column layout, heading and rail styles, black bold rows and counts, gradient circular icons, focus/hover/selected styles, column of stacked icon and label at widths up to 820px with separate count chip, forced-color border, and print rule for Courses. | Requested: consistent icons and bold black text. Responsive and forced-color changes **inferred** to preserve readability. | `dist/sidebar.css:3–94` |
| Courses → Topics | Replaces the old `ac-topic-mark` wrapper with the shared row/interface, uses topic key for icon color, hides decorative icon from accessibility tree, adds a visible count to each topic. | Requested: match category rails. Counts **inferred** for parity with catalogue. | `dist/course-catalogue.js:130` |
| Courses → detail and mobile actions | Adds book, play and document icons and label spans to enquiry/registration, video and document links. Side stack is two-column icon + label; primary receives selected fill. Duplicate mobile bar hides the new icon via `.ac-mobile .ac-action-mark`. | **Inferred:** consistent desktop actions without taking space from mobile labels. | `dist/course-catalogue.js:104–106,196`, `dist/sidebar.css:16–39,75–76` |
| Top Brands / Build Your Brand → product forms | Swaps `svs-railart svs-tone-*` for shared icon and label classes. Removes sample-product photographs from the Top Brands rail, retaining the existing form SVGs. Build Your Brand already used icons. Result-card photos are not removed. | Requested: consistent graphic symbols instead of a mixture of symbols and packaging. | `dist/shop-flow.js:487–489`, `dist/sidebar.css:41–74` |
| You → Your shortcuts | Replaces five plain `sx-inline` links ending in right arrows with icon + label rows. Pulls each icon ID from shell navigation. | **Inferred:** match the shared sidebar treatment. | `dist/desk.js:10–11,38` |
| Patient Orders → All products | Adds Disease / care area beside search and brand. Adds browsing disclaimer under the controls, a wrapping count/reset row and new empty-state copy in both languages. Changes desktop grid to four columns and adds responsive layouts at 860, 540 and 370px. | Requested: add disease filtering here. Disclaimer and layout **inferred** to clarify purpose and accommodate the control. | `dist/platform-sections.js:74–79`, `dist/platform-sections.css:36–44` |
| Dr. Tool → hero | Replaces hard-coded ₹5,000 with the first plan's price, currently ₹3,000. | Requested: updated annual prices. | `dist/tool-access.js:81` |
| Dr. Tool → annual cards | Replaces “Planned standard” / “प्रस्तावित सामान्य दर” and doubled prices with “Standard annual rate” / “सामान्य वार्षिक दर” plus struck-through ₹10,000. Replaces fixed “50% off planned rate” / “प्रस्तावित दर से 50% कम” with a computed percentage, “OFF” or “छूट”. Current rates below. Disclaimer about planned comparison stays. | Requested: one comparison amount and calculated discounts. | `dist/tool-access.js:5–7,12–14,78` |
| Dr. Tool → plan dialog | Previously only the net amount per year; now uses the same reference, price and discount block as cards. | **Inferred:** avoid conflicting displays between browsing and confirmation. | `dist/tool-access.js:94` |
| Dr. Tool → saved-request box and dialog | Shows the actual saved rupee amount between reference and no-payment message; previously only reference and message. | **Inferred:** make an existing quote distinguishable from the new offer. | `dist/tool-access.js:38` |
| Layout reference file, not a live page | Both sets of three plan cards in `FINAL-LAYOUT.html` receive the new net rates, `<del>₹10,000</del>` and discount text. Only the price markup changed; this file is not a fresh rendering of all v10 features. | **Inferred:** keep the separate reference's plan examples in sync. | `FINAL-LAYOUT.html:10` |

### Home tile variables, in CSS declaration order

Columns inside each value: `--card-top`, `--card-base`, `--card-ink`, `--icon-surface`, `--icon-ink`.

| Tile | v9 | v10 |
|---|---|---|
| Courses | `#ffdc57 #ffb831 #3c2b0b #403514 #fff0bb` | `#ffdc90 #fffcf3 #193d32 #ffd373 #3c381d` |
| Build Your Brand | `#ffac64 #ff8b45 #38220f #673318 #ffecd3` | `#ffc6a4 #fffcf3 #193d32 #ffb78c #503727` |
| Partner & Grow | `#cdf575 #9bda6c #183b21 #1d4a30 #e7ffbb` | `#a5eaca #fffcf3 #193d32 #8de4b7 #204439` |
| Real Feedback | `#ffe39a #ffbc74 #462b16 #704023 #fff0c9` | `#d6cef6 #fffcf3 #193d32 #cbc1f3 #37364a` |

| Property | v9 shared rule | v10 override on those four tiles |
|---|---|---|
| Background | `linear-gradient(145deg,var(--card-top) 4%,var(--card-base) 94%)` | `linear-gradient(150deg,var(--card-top),var(--card-base) 72%)` |
| Border color | `color-mix(in srgb,var(--card-base) 86%,#46360e)` | `color-mix(in srgb,var(--icon-surface) 78%,#46634a)` |
| Box shadow | `inset 0 1px #ffffff40,0 3px 10px #35360d0c` | `none` |
| `::after` content | `""` | `none` |

### Annual price values

| ID · plan | v9 comparison | v9 annual offer | v9 discount | v10 comparison | v10 annual offer | v10 discount |
|---|---:|---:|---:|---:|---:|---:|
| `clinic` · Clinic Desk | ₹10,000 | ₹5,000 | 50% | ₹10,000 | ₹3,000 | 70% |
| `daycare` · Therapy Centre | ₹40,000 | ₹20,000 | 50% | ₹10,000 | ₹5,000 | 50% |
| `hospital` · Hospital Suite | ₹1,00,000 | ₹50,000 | 50% | ₹10,000 | ₹7,500 | 25% |

The requested third badge said 85%. The code implements 25% because ₹10,000 minus ₹7,500 is ₹2,500. The implementation prioritizes the specified offer and comparison prices. No historical selling price is asserted.

## Functionality changes

| Screen or service | v9 → v10 | Why | Source |
|---|---|---|---|
| Dr. Talk → specimen credit | Same Wikimedia Commons file URL with `#Summary` appended. The license link still opens separately. | **Inferred:** keep source attribution accessible after the caption label changed. | `dist/discussion.js:21,44` |
| Courses → topic buttons | Computes `aria-pressed` during initial HTML generation instead of starting all buttons as false and relying solely on `update()`. Adds counts for all records or records whose first facet equals the topic. Existing result filtering remains separate. | **Inferred:** correct first-render selection and counts. | `dist/course-catalogue.js:130,136–166` |
| Top Brands / Build Your Brand → form buttons | Stops looking up the first pack photo per form; removes `aria-hidden` from count and marks icon wrapper decorative. Unique-product counting and click actions unchanged. | **Inferred:** make counts available with the category labels. | `dist/shop-flow.js:487–489` |
| Patient Orders → catalogue supplier | Each branded pack now includes `careAreas: tagsFor(r)`; adds `window.SaatvikShop.catalogueCareAreas()` returning key, English and Hindi labels. Reuses the existing shop's name-match rules; no new clinical dataset or API. | Requested: reuse care-area filtering in Patient Orders. | `dist/shop-flow.js:382–394,683–685` |
| Patient Orders → catalogue filtering | Adds `disease` to the in-memory state and ANDs it with brand and search. Builds options only for represented tags; adds `untagged` when applicable. Renames `filter` to `filterBrand`; adds guarded `filterDisease` and wires the new select. Each change resets the visible limit to 12. | Requested: narrow results by disease. Handling for unclassified packs is **inferred** for discoverability. | `dist/platform-sections.js:65–71,79,95,146` |
| Patient Orders → result recovery | Adds `rxclear` action and `clearFilters()`; clears the three filters and resets limit but preserves medicine and food maps. Conditionally renders reset button, uses singular English “matching pack” for one result. | **Inferred:** recover from empty combinations without losing draft work. | `dist/platform-sections.js:74–75,95,133,146–149` |
| Dr. Tool → display logic | Adds `standardAnnual`, `savings(n)` and shared `priceBlock(n)`. Hero now reads `plans[0][3]`. | Requested: consistent price comparison. | `dist/tool-access.js:5–7,12–14,78,81,94` |
| Dr. Tool → pending request | A matching plan ID alone no longer selects “View my request”. The saved amount must also equal today's displayed amount. Selecting an outdated request allows reconfirmation; merely viewing an offer does not revise it. | **Inferred:** let a member opt into a new price, preserving prior requests until reconfirmed. | `dist/tool-access.js:38,78,89–96` |
| Dr. Tool → request API | Updates the server-owned annual rate map to 3000, 5000 and 7500 whole rupees. No table changes. | Requested: new prices must apply to requests as well as displays. | `live-server/tool-access.mjs:3,72–78` |
| Dr. Tool → billing approval | Replaces preliminary equality to the current annual rate with positive safe-integer validation. Retains the exact database match on reference, plan and amount. A positive mismatch now reaches a 409 conflict; zero remains invalid at 400. | Source comment: honor a pre-change quote only at the recorded amount. | `live-server/tool-access.mjs:43–47,54–59` |

Home tile clicks, account shortcut destinations, course action destinations, existing shop filters and carts, the Dr. Tool preview clock, and Patient Orders' simulated checkout are not new implementations in this diff.

## Developer documentation and regression changes

| Area | Added or changed | Why |
|---|---|---|
| `DEVELOPER-HANDOFF.md:27–30` | Adds four-tile, shared CSS, photo-credit, annual-price and prior-quote notes. | Record the updated UI and quote contract. |
| `live-server/DR-TOOL-OPERATIONS.md:5` | Adds comparison amounts, discounts, reconfirmation and preserved entitlement instructions. | Distinguish billing a saved quote from issuing a new quote. |
| `live-server/discussion.test.mjs:52–58` | Asserts absence of the photographer name in the rendered examples and presence of the English/Hindi attribution, source anchor and license. | Guard the credit change. |
| `live-server/tool-access.test.mjs:62,68–69,80–98` | Changes current amounts; checks zero vs conflicting amount, legacy ₹20,000 acceptance, ₹5,000 mismatch on an old quote, and ₹5,000 reconfirmation. | Guard the rate change and legacy behavior. |
| `scripts/catalogue.test.mjs:34–48` | Tests both catalogues in both languages for SVGs, count markup, no rail thumbnails, selected form and product images retained. | Guard the shared catalogue controls. |
| `scripts/home.test.mjs:43–53` | Checks four classes, target gradient and base, and unchanged forest/jade class associations. | Guard the requested scope. |
| `scripts/patient-orders.test.mjs:23,26–40` | Updates singular expectation; exercises combined filters, draft preservation, zero results, reset, Hindi and untagged behavior. | Guard the new browse controls. |
| `scripts/sidebars.test.mjs:1–44` | New tests for localized course topics, counts, initial selection, three action icons, resource links, stylesheet order and shared rules. | Guard sidebar consistency. |
| `scripts/tool-prices.test.mjs:35–52` | Removes old hard-coded expectations and tests all three cards, hero, shared comparison and calculated percentages in both languages. | Guard display arithmetic and translations. |

No asset binaries, database migrations, dependencies or deployment configuration changed in this comparison.
