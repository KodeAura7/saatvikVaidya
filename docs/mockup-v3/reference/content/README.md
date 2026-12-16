# 06 · Text by screen

Each page below lists its own copy. [Shared navigation](00-shell.md), [access dialog](02-access.md), shop controls, and course media appear once, not repeated on every route. All coordinates use original file paths and one-based line and UTF-16 column. Subheadings name source regions; they are not new UI copy.

- [Shared header, navigation, search, footer, portal fallback & metadata](00-shell.md)
- [Home /](01-home.md)
- [Sign-in dialog and member access](02-access.md)
- [You / profile](03-profile.md)
- [Updates](04-updates.md)
- [Dr. Talk](05-doctor-talk.md)
- [Saatvik Live](06-live.md)
- [Courses / catalogue and details](07-courses.md)
- [Courses / past batches, media and learner feedback](08-course-media.md)
- [Courses / classroom, instructor and admin](09-classroom.md)
- [Build Your Brand and Top Brands / shared shop screens](10-both-stores.md)
- [Build Your Brand](11-build-your-brand.md)
- [Top Brands](12-top-brands.md)
- [Sticker proof, checkout and delivery](13-checkout.md)
- [My Orders and order operations](14-orders.md)
- [Patient Orders](15-patient-orders.md)
- [Dr. Tool / public preview, plans and billing](16-dr-tool.md)
- [Dr. Tool / gated workspace](17-practice.md)
- [Quiz & Win / Saatvik 20:20 League](18-league.md)
  - [400 ranked questions and choices](18a-ranked-bank.md)
  - [20 warm-ups and six daily cards](18b-warmup-and-daily.md)
- [Partner & Grow](19-partner.md)
- [Real Feedback](20-feedback.md)
- [Coins](21-coins.md)
- [About Saatvik](22-about.md)
- [Unlinked or superseded code (not default UI)](90-legacy.md)

## Reading the text lists

- EN and HI identify the two positions in bilingual calls, not independent translations added for this handoff. The active branch depends on `lang=hi`. Content in ordinary strings can be either language. Visible text, headings, helper text, alt text, placeholders, accessibility names, error and loading states are grouped with the source function that defines them. Markup rows decode entities and trim edge whitespace. A coordinate points at the containing literal, not necessarily the first rendered character.
- `literal` and `service / data` include candidate text and defaults outside direct translation calls. Some may be status values, technical constants, or backend replies replaced by client messages rather than visible copy. Offline static analysis cannot establish reachability of every conditional branch. Text fragments joined with names, quantities, dates or other computed values are separate; raw context below retains spaces and source expressions.
- [screen-text.jsonl](screen-text.jsonl) stores the table rows in a machine-readable list. [locale-expressions.jsonl](locale-expressions.jsonl) preserves 1709 complete two-argument locale calls, including conditionals and concatenations, as source expressions.
- [literal-index.jsonl](literal-index.jsonl) contains 14073 string and template-part occurrences from 33 runtime JS and MJS files. Each record includes source spelling, decoded value, group and position. This is the fallback for exact whitespace, interpolation boundaries, identifiers and any ambiguous tokens. It includes non-UI keys, paths, SVG markup and SQL statements deliberately. The account credential definitions are excluded except display names. Tests, build scripts and generated duplicate worker code are not page copy. Original HTML remains in `dist/index.html` and `dist/portal.html`; `live-server/transport.mjs` injects sharing metadata.
- These are authored strings, not an export of private user posts, customer addresses, administrator uploads, browser-native validation text, remote video content or external sign-in screens. Text inside binary images, video frames and downloadable PDFs remains in the original assets; available WebVTT tracks are transcribed verbatim. Account-specific values and user-authored data are not fabricated. The quiz bank and service text are developer-only material, not browser assets.
