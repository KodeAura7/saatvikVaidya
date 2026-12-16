# UI v3 (client's v10 mockup): restyle plan

Reference: `docs/mockup-v3/` (read-only; v10 handoff zip + `Saatvik-Vaidya-v10-Reference.html`;
live: https://saatvik-vaidya-platform.brahm-ayurved.chatgpt.site/). The v10 code is a
Cloudflare Worker + D1 app and is **not** ported: only its look and layout are rebuilt here.
Its private folders (`live-server/`, `drizzle/`, `scripts/`) are git-ignored.

Backup of the pre-v3 code: branch `backup/staging-pre-ui-v3-2026-12-12`.

## Scope rules

- UI only. No change to orders, payments, auth, admin logic, the database or routes.
- New features in v10 (Dr. Tool, Saatvik Live, 20:20 League, classrooms, Partner enquiries
  workflow, patient orders, Hindi switch) are **out of this pass**; where a v10 screen links
  to them, show a "coming soon" state.
- Prices and catalogue stay ours; v10's 341-pack price list is not imported.

## What changes (v2 -> v10)

| Area | Now | v10 |
|---|---|---|
| Colours | forest `#063f36`, orange `#f36c21`, gold `#f3ba37`, paper `#fffdf8`, cream | Same palette (small drift: cream `#fbf7ee`, muted `#66746f`) |
| Display headings | Manrope 800 | Georgia/serif 500, tight tracking (-0.045em) for hero and section titles; Manrope stays for card titles and UI |
| Header | logo, search, bell, bag, profile; one nav rail; orange announcement bar | logo, search (⌘K), Hindi toggle, Updates, Cart, You; main nav (Dr. Talk, Courses, Build Your Brand, Top Brands, Partner & Grow, Real Feedback); second "Practice desk" row (Coins, Patient Orders, Dr. Tool, Quiz & Win, My Orders); mobile bottom dock of 5 |
| Home | dark hero carousel, community, reels, brands... | light gold-wash doctor-first hero with photo, 6 tinted tiles, practice-desk panel, Live + League cards, brand story, slim dark footer |
| Footer | 4 columns | slim: logo, tagline, 4 links |

## Chunks (each ends with typecheck, lint, test, e2e, build; checked at 375 and 1280 px)

- **V3.1 Tokens and typography**: serif display token, cream/muted drift, `/design` page update, DESIGN.md v3.
- **V3.2 Shell**: header (two-tier nav, utilities), mobile dock, footer. Keep all existing links, badges, bell, cart count and profile menu working.
- **V3.3 Home**: hero, tiles, practice desk, cards. Content stays in `src/content/` and admin-editable home content stays DB-driven.
- **V3.4 Shop screens**: Top Brands, Build Your Brand, product page, cart, checkout, orders, track.
- **V3.5 Learning and community screens**: Courses, Dr. Talk, Quiz & Win, Coins, Profile, Feedback, Partner & Grow, Why Saatvik.
- **V3.6 Admin**: only if v10 shows an admin change; otherwise untouched.
