# 02 · Typography in v10

## Source and reading key

The tables use the elements the live templates create. They are source calculations for **1440 CSS px** and **390 CSS px** viewport widths with a **16px root** and a viewport taller than 620px. The source sets no root font size. They are not measurements of a browser's glyphs. Where the source uses a rem or viewport formula, its original declaration, not either example width, controls the in-between sizes.

Each numeric tuple is **font-size (px) / font-weight / line-height (unitless) / letter-spacing (em)**. For example, `14 / 700 / 1.3 / -.02` gives a 14px font, weight 700, 18.2px line height and −0.28px tracking. `N` is CSS normal, not a specified number. `UA` means no author value for the element: user-agent styles apply. In particular, h1–h4 and th typically get bold, and b/strong typically get bold or bolder; v10 does not assign a numeric weight to these elements globally. `same` copies all four values, not just the font size. The table uses 400 for inherited initial normal weight. User-agent control text can also have platform-specific defaults.

| Stack key | CSS family list in order |
|---|---|
| A | `"DM Sans","Segoe UI",Arial,sans-serif` |
| B | `"DM Sans",system-ui,sans-serif` |
| C | `Manrope,"DM Sans",system-ui,sans-serif` |
| D | `Manrope,system-ui,"Noto Sans Devanagari",sans-serif` |
| E | `Georgia,"Times New Roman",serif` |
| F | `Georgia,serif` |
| G | `system-ui,sans-serif` |
| H | `system-ui` |

No runtime font files, Google Fonts stylesheet, CSS imports or `@font-face` rules are loaded. A requested family is not evidence that it was available on a user's device. The actual fallback face and supported weights, including 550, 650, 730, 750, 780, 830 and 850, depend on installed fonts and glyph coverage. Hindi and English share the same live component CSS. The specific `:lang(hi)` tracking override in `discussion.css:59` targets the older `.dt-showcase-card` selector, not the active `.ds-card`.

**Load order**, relative to `dist/`:

- `index.html:2`: `styles.css` → `experience.css`. `shell.js` and `practice-home.js` generate content. The hero is `.sx-cover`, not `.hero`.
- `portal.html:2–18`: `styles.css` → `portal.css` → `member-v8.css` → `commerce-v8.css` → `classroom-v8.css` → `courses-section.css` → `saatvik-media.css` → `shop-flow.css` → `platform-sections.css` → `partner-v9.css` → `live-room.css` → `league.css` → `discussion.css` → `tool-access.css` → `desk-refresh.css` → `experience.css` → `sidebar.css`. `global-nav.css` is not linked in either HTML shell.
- `styles.css:21,23` supplies text smoothing and `button,input{font:inherit}`. The body stack in `experience.css:2` supersedes the earlier B stack on both pages. There is no global author reset for h1–h4 weight, unstyled select/textarea, or caption. No `<h4>` is generated on the home page; `<figcaption>`, descriptive copy and table headings are separate styles.

## Shared navigation, search and footer

Source: `shell.js:10–14`, `experience.css:2–5,11,18`. The mobile switch is `max-width:760px`.

| Element or selector | Stack | 1440 | 390 |
|---|---|---|---|
| Body, bare paragraph | A | 16 / 400 / N / N | same |
| Search trigger text | A | 13 / 400 / N / N | hidden |
| Search shortcut kbd | UA | 10 / 400 / N / N | hidden |
| Main nav .sx-mainnav .sx-link | A | 13 / 700 / 1.2 / N | 11 / 700 / 1.2 / N |
| Utility links .sx-utils .sx-link | A | 13 / 700 / 1.2 / N | 9 / 700 / 1.2 / N |
| Language link .sx-lang | A | 13 / 700 / 1.2 / N | 11 / 700 / 1.2 / N |
| Desktop practice rail strong, uppercase | A | 10 / 800 / N / .14 | hidden |
| Desktop practice rail links | A | 12 / 700 / 1.2 / N | hidden |
| Mobile dock links | A | hidden | 10 / 700 / 1.2 / N |
| Footer paragraph and nav links | A | 13 / 400 / N / N | same |
| Finder title strong | A | 20 / UA / N / N | same |
| Finder close button | A | 23 / 400 / N / N | same |
| Finder label | A | 12 / 400 / N / N | same |
| Finder input | A | 16 / 400 / N / N | same |
| Finder .sx-result-action | A | 16 / 700 / N / N | same |

## Home

Source: `practice-home.js:16–27`, `experience.css:4,6–8,11,16,35,49–50,81–82,104–111`.

| Element or selector | Stack | 1440 | 390 |
|---|---|---|---|
| .sx-cover h1 | E | 60.48 / 500 / 1.02 / -.045 | 36.27 / 500 / 1.02 / -.045 |
| .sx-cover .sx-eyebrow, uppercase | A | 11.52 / 800 / 1.4 / .12 | same |
| .sx-cover-copy > p | A | 16 / 400 / 1.55 / N | 14 / 400 / 1.55 / N |
| .sx-button and .sx-button.sx-outline | A | 14 / 700 / N / N | 12 / 700 / N / N |
| Photo figcaption span | A | 11.04 / 800 / N / .09 | 10.08 / 800 / N / .09 |
| Photo figcaption b | F | 20.16 / 600 / 1.3 / N | 16 / 600 / 1.3 / N |
| Other .sx-eyebrow, uppercase | A | 10 / 800 / 1.4 / .14 | same |
| .sx-directory, .sx-practice-block and .sx-note-grid h2 | E | 43 / 500 / 1.12 / -.045 | 30 / 500 / 1.12 / -.045 |
| .sx-cat h3 | A | 19.44 / UA / 1.2 / -.025 | 16 / UA / 1.2 / -.025 |
| .sx-directory .sx-cat p | A | 14 / 400 / 1.45 / N | same |
| .sx-practice-block p and .sx-note-grid p | A | 16 / 400 / 1.55 / N | same |
| .sx-practice-block nav a b | A | 13 / UA / N / N | same |
| .sx-note-grid .sx-inline | A | 14 / 700 / N / N | same |
| .sx-story h2 | F | 40 / 500 / 1.1 / -.035 | 22 / 500 / 1.1 / -.035 |
| .sx-story p | A | 16 / 400 / 1.6 / N | 12 / 400 / 1.6 / N |
| .sx-story .sx-inline | A | 13 / 700 / N / N | same |

The home h1 uses `clamp(42px,4.2vw,70px)`, replaced at 760px and below with `clamp(36px,9.3vw,51px)`. Its em inherits weight and retains native emphasis styling. The three section h2 sizes use `clamp(30px,3vw,43px)`. The final h3 size `clamp(1rem,1.35vw,1.25rem)` occurs **after** the 760px rule. The final photo b shorthand resets the earlier italic to normal. The story breakpoint is 620px.

**Shorthand edge case:** `font:700 14px/1.3 inherit` in `experience.css:6` is not a valid font shorthand. The trailing CSS-wide keyword cannot serve as an unquoted family name. The following family, size and weight longhands still apply; no 1.3 leading is set by this declaration. The same issue applies to `font:600 14px/1.3 inherit` in `live-room.css:3`.

## Shared sidebars and product catalogues

Source: `sidebar.css:9–28,74–90`, `shop-flow.css:3–15,22–53,61–68,75–96,103–121`, `shop-flow.js:480–498,633`, `course-catalogue.js:130`. Here the rail has a separate 820px breakpoint; smaller product-card declarations take effect at 560px.

| Element or selector | Stack | 1440 | 390 |
|---|---|---|---|
| Rail heading h3 (shops) or h2 (courses), uppercase | B | 12.48 / 800 / 1.25 / .085 | 12 / 800 / 1.25 / 0 |
| Rail button and .sv-side-label | B | 14.4 / 700 / 1.27 / N | 13 / 700 / 1.27 / N |
| Rail .sv-side-count, tabular-nums | B | 12.48 / 700 / 1.27 / N | 11.04 / 700 / 1.22 / N |
| .sx-profile-links .sv-side-item and .ac-action-stack .ac-btn | B | 14.4 / 700 / 1.27 / N | same when rendered |
| .svs | B | 16 / 400 / 1.45 / N | same |
| .svs-intro h1 | C | 54.4 / 800 / 1.06 / -.055 | 28 / 800 / 1.06 / -.055 |
| .svs-head p | B | 16 / 400 / 1.5 / N | 14.4 / 400 / 1.35 / N |
| .svs-kicker | B | 12 / 800 / 1.2 / .12 | 10.72 / 800 / 1.2 / .09 |
| .svs-tablist button | B | 15.04 / 750 / 1.15 / N | 14 / 750 / 1.15 / N |
| .svs-directoryhead h2 | C | 32 / UA / 1.18 / -.04 | 20.64 / UA / 1.18 / -.04 |
| .svs-resultbar h3 | B | 14 / 650 / 1.32 / N | 12.48 / 650 / 1.32 / N |
| .svs-strip button | B | 14 / 650 / 1.1 / N | 12.96 / 650 / 1.1 / N |
| .svs-sort select | B | 14 / 750 / 1.1 / N | 12.96 / 750 / 1.1 / N |
| .svs-badge | B | 12 / 750 / 1.27 / N | 11.36 / 750 / 1.27 / N |
| .svs-card h3 | C | 15.52 / UA / 1.23 / -.018 | 13.92 / UA / 1.24 / -.018 |
| .svs-card p | B | 13.6 / 400 / 1.3 / N | 12.16 / 400 / 1.3 / N |
| .svs-cardprice > small | B | 12.48 / 650 / 1.45 / N | same |
| .svs-cardprice > strong, tabular-nums | B | 17.6 / UA / 1.18 / N | 16 / UA / 1.18 / N |
| .svs-cardaction, a span in the card link | B | 12.8 / 750 / 1.13 / N | 12.16 / 750 / 1.13 / N |
| .svs-detail h1 and .svs-review h1 | C | 40 / 800 / 1.15 / -.055 | 24.8 / 800 / 1.15 / -.055 |
| .svs-field label element | B | 14.4 / 700 / 1.45 / N | same |
| Plain button.svs-btn in .svs with no more specific rule, default parent | B | 16 / 400 / 1.45 / N | same |

In the last row, `.svs :is(button,input,select){font:inherit}` has specificity (0,1,1); `.svs-btn` alone has (0,1,0). Thus `.svs-btn`'s declared `.875rem`, 750 and 1.2 are not a universal rendered button style. For example, the mobile `.svs .svs-cart` overrides size with .82rem. Similarly, the final `.svs .svs-railbtn>.sv-side-label` beats the earlier `.svs-railbtn>span:nth-child(2)`. The final rail text is #000 including selected and hover states.

## Courses, gallery and classroom

Source: `courses-section.css:2–9,20,58,67,74–76,153–217,226–275`, `saatvik-media.css:2–5,24–27`, `classroom-v8.css:1–4`. The shelf changes at 800px and 550px; the classroom at 580px. The gallery is inside .academy; .cl8 is a separate root.

| Element or selector | Stack | 1440 | 390 |
|---|---|---|---|
| .academy | B | 16 / 400 / 1.58 / N | same |
| .ac-imprint | B | 12.64 / 800 / 1.4 / .14 | 11.68 / 800 / 1.4 / .07 |
| .ac-shelf-head h1 | C | 56.8 / 750 / 1.08 / -.055 | 24 / 750 / 1.16 / -.04 |
| .ac-shelf-head p | B | 16 / 400 / 1.55 / N | 14 / 400 / 1.42 / N |
| .ac-jump a | B | 14.88 / 700 / 1.58 / N | 12.8 / 700 / 1.58 / N |
| .ac-filter | B | 14.4 / 700 / 1.2 / N | 13 / 700 / 1.2 / N |
| .ac-result-line h2 | C | 29.6 / 800 / 1.2 / -.035 | 17.92 / 800 / 1.2 / -.035 |
| .ac-count | B | 14.08 / 650 / 1.58 / N | 12.32 / 650 / 1.58 / N |
| .ac-tile-status | B | 12 / 750 / 1.4 / N | 12 / 750 / 1.26 / N |
| .ac-tile-copy h3 | C | 22.08 / 800 / 1.21 / -.034 | 15.21 / 800 / 1.24 / -.034 |
| .ac-tile-meta | B | 14.4 / 400 / 1.35 / N | 12.4 / 400 / 1.32 / N |
| .ac-tile-bottom | B | 12.96 / 700 / 1.27 / N | 12 / 700 / 1.27 / N |
| .ac-detail h1 | C | 50.4 / 800 / 1.17 / -.035 | 32 / 800 / 1.17 / -.035 |
| .ac-lead | B | 18.88 / 400 / 1.55 / N | 16 / 400 / 1.55 / N |
| .ac-panel h2, .ac-side h2 | C | 28.8 / 800 / 1.17 / -.035 | 21.6 / 800 / 1.17 / -.035 |
| .ac-btn base | B | 15.2 / 750 / 1.32 / N | same outside overrides |
| .svm-section h2 | C | 32 / 800 / 1.25 / -.028 | 22.4 / 800 / 1.25 / -.028 |
| .svm-section h3 | C | 23.2 / 800 / 1.25 / -.017 | 18.08 / 800 / 1.25 / -.017 |
| .svm-section h4 | C | 17.92 / 800 / 1.25 / -.035 | same |
| .svm-section .svm-card-copy p | B | 16 / 400 / 1.48 / N | same |
| .cl8 h1 | A | 47 / UA / 1.18 / N | 30 / UA / 1.18 / N |
| .cl8 h2 | A | 35 / UA / 1.18 / N | 24 / UA / 1.18 / N |
| .cl8 h3 | A | 22 / UA / 1.18 / N | same except .cl8-titles h3: 18.4 / UA / 1.18 / N |
| .cl8 h4 | A | 16.64 / UA / 1.18 / N | 15.2 / UA / 1.18 / N |
| .cl8-hero p, .cl8-course p | A | 16 / 400 / 1.55 / N | same |
| .cl8-kicker | A | 12.16 / 800 / N / .15 | same |
| .cl8-btn | A | 14.4 / 750 / 1.25 / N | same |
| .cl8-tileactions button | A | 13.12 / 750 / 1.25 / N | same |

## Dr. Talk and Saatvik Live

Source: `discussion.css:1–11,58–72`, `discussion.js:44–61`, `live-room.css:1–7`. Dr. Talk's h1 switches at 700px; its action text changes at 600px.

| Element or selector | Stack | 1440 | 390 |
|---|---|---|---|
| .dt-desk, .ds-hero p | B | 16 / 400 / 1.55 / N | same |
| .dt-kicker | B | 12.32 / 800 / 1.35 / .12 | same |
| .dt-hero h1 | E | 75.6 / 500 / 1.19 / -.04 | 44.8 / 500 / 1.19 / -.04 |
| .ds-live | B | 14.72 / 750 / 1.55 / N | same |
| .ds-compose-actions button | B | 13.6 / 700 / 1.55 / N | same |
| .ds-person > b | B | 15.04 / 750 / 1.3 / N | 13.44 / 750 / 1.3 / N |
| .ds-person small | B | 12.16 / 400 / 1.4 / N | same |
| .dt-desk .ds-card h2 | B | 23.2 / 750 / 1.32 / -.025 | 17.92 / 750 / 1.32 / -.025 |
| .ds-body | B | 14.72 / 400 / 1.55 / N | same |
| .dt-credit (image and video) | B | 12.8 / 400 / 1.6 / N | same |
| .ds-desk .ds-ballot | H | 14.72 / 600 / 1.38 / N | same |
| .ds-tools button | H | 13.44 / 650 / 1.3 / N | 12.16 / 650 / 1.3 / N |
| .ds-dialog .ds-modalhead h2 | H | 21.6 / 750 / 1.25 / -.02 | same |
| .ds-dialog label and legend | H | 13.6 / 650 / 1.4 / N | same |
| .dt-feedback:not(:empty) | B | 16 / 400 / 1.45 / N | same |
| .svl | G | 16 / 400 / 1.5 / N | same |
| .svl-hero h1 | G | 52 / UA / 1.1 / -.04 | 32 / UA / 1.1 / -.04 |
| .svl h2 | G | 26 / UA / 1.26 / -.025 | 20 / UA / 1.26 / -.025 |
| .svl-panel h2 | G | 22 / UA / 1.26 / -.025 | same |
| .svl h3 | G | 18 / UA / 1.32 / N | same |
| .svl-hero small | G | 13 / 720 / 1.5 / .1 | same |
| .svl .svl-btn and .svl .svl-outline in default parent | G | 15 / 650 / 1.5 / N | same |
| .svl label | G | 14 / 650 / 1.5 / N | same |

## Patient Orders, Updates, About

Source: `platform-sections.css:1–23,31,39`, `platform-sections.js:28–40,69–82,127,182–185`. Header and tabs switch at 640px. `.ss-field` is used for Brand and Disease; `.ss-field.po-field` is used for Search and chart fields. Only the latter's selects get the 680px size override.

| Element or selector | Stack | 1440 | 390 |
|---|---|---|---|
| .ss-surface | B | 15 / 500 / 1.55 / N | same |
| .ss-head h1 | E | 62 / 550 / 1.08 / -.045 | 39 / 550 / 1.08 / -.045 |
| .ss-head p | B | 16 / 500 / 1.55 / N | 14 / 500 / 1.55 / N |
| .ss-kicker | B | 10 / 800 / 1.5 / .14 | 9 / 800 / 1.5 / .1 |
| .ss-over | B | 10 / 800 / 1.5 / .14 | same |
| .ss-panel-title h2, .ss-section-heading h2 | E | 30 / 600 / 1.18 / -.035 | 22 / 600 / 1.18 / -.035 |
| .ss-card h2 | E | 27 / 600 / 1.18 / -.035 | 22 / 600 / 1.18 / -.035 |
| .ss-panel-title p, .ss-card p | B | 14 / 500 / 1.55 / N | same |
| .ss-field | B | 12 / 750 / 1.55 / N | same |
| .ss-field select (Brand and Disease) | B | 14 / 650 / 1.3 / N | same |
| .po-field select (chart) | B | 14 / 650 / 1.3 / N | 16 / 650 / 1.3 / N |
| .po-field input | G | 16 / 500 / 1.35 / N | same |
| .po-tag-note | B | 14 / 500 / 1.45 / N | same |
| .po-count, .po-pack > span | B | 14 / 500 / 1.55 / N | same |
| .po-pack small | B | 13 / 650 / 1.55 / N | same |
| .po-catalogue .po-pack strong | B | 16 / UA / 1.32 / N | same |
| .po-rowhead h3, .po-summary h3 | B | 19 / UA / 1.3 / N | same |
| .ss-button | B | 13 / 750 / 1.3 / N | same |
| .ss-tabs .ss-button | B | 13 / 750 / 1.3 / N | 12 / 750 / 1.3 / N |
| .ss-note | B | 13 / 500 / 1.5 / N | same |
| .ss-metric strong | F | 29 / 600 / 1.1 / N | 24 / 600 / 1.1 / N |

## Dr. Tool

Source: `tool-access.css:2–8,13–32`, `tool-access.js:7,78–94`. The plan shelf sets a separate price from the modal. The old price uses a del element and the percentage uses .dtool-off.

| Element or selector | Stack | 1440 | 390 |
|---|---|---|---|
| .dtool-page h1 | A | 69.6 / UA / 1.3 / -.055 | 37.6 / UA / 1.3 / -.055 |
| .dtool-page h2 | A | 40 / UA / 1.3 / -.035 | 26.4 / UA / 1.3 / -.035 |
| .dtool-page h3 | A | 24.8 / UA / 1.3 / -.025 | 18.88 / UA / 1.3 / -.025 |
| .dtool-k | A | 12.64 / 780 / 1.4 / .075 | same |
| .dtool-hero p | A | 16.8 / 400 / 1.55 / N | same |
| .dtool-start strong | A | 38.4 / UA / 1.15 / N | 19.2 / UA / 1.15 / N |
| .dtool-plan p | A | 15.36 / 400 / 1.55 / N | same |
| .dtool-seat and .dtool-off | A | 14.08 / 700 / 1.4 / N | same |
| .dtool-old | A | 14.08 / 400 / N / N | same |
| .dtool-plan .dtool-price strong | A | 40 / UA / 1.18 / -.055 | 26.4 / UA / 1.18 / -.055 |
| .dtool-dialog .dtool-price strong | A | 42.4 / UA / 1.15 / -.055 | 32.8 / UA / 1.15 / -.055 |
| .dtool-price span | A | 15.04 / 400 / 1.15 / N | same |
| .dtool-plan li | A | 15.2 / 400 / 1.4 / N | same |
| .dtool-plan .dtool-btn | A | 16 / 730 / 1.35 / N | 15.2 / 730 / 1.35 / N |
| .dt-rail-controls .dtool-btn | A | 14.4 / 730 / N / N | same |

## Quiz and standings

Source: `league.css:1–14`, `league.js:56,65–69,90–91,114`.

| Element or selector | Stack | 1440 | 390 |
|---|---|---|---|
| .lg-wrap | D | 16 / 400 / 1.5 / N | same |
| .lg-hero h1 | D | 64 / UA / 1.18 / -.045 | 35 / UA / 1.18 / -.045 |
| .lg-hero p | D | 17 / 400 / 1.5 / N | 14 / 400 / 1.5 / N |
| .lg-section-head h2 | D | 34 / UA / 1.18 / -.035 | 24 / UA / 1.18 / -.035 |
| .lg-standing h2 | D | 37.6 / UA / 1.18 / N | 26.4 / UA / 1.18 / N |
| .lg-cardtop small | D | 10 / 830 / 1.5 / .08 | 9 / 830 / 1.5 / .08 |
| .lg-card .lg-muted | D | 12 / 400 / 1.5 / N | same |
| .lg-card h3 | D | 18 / UA / 1.18 / -.02 | 16 / UA / 1.18 / -.02 |
| .lg-card button.lg-link | D | 13 / 400 / 1.5 / N | same |
| .lg-filter button | D | 13 / 750 / 1.5 / N | 12 / 750 / 1.5 / N |
| .lg-btn button, default parent | D | 14 / 780 / 1.5 / N | 13 / 780 / 1.5 / N |
| .lg-panel.lg-question > h2 | D | 31 / UA / 1.36 / -.035 | 22 / UA / 1.36 / -.035 |
| .lg-options button | D | 15 / 650 / 1.5 / N | same |
| .lg-clock | D | 17 / 850 / 1.5 / N | same |
| .lg-boardtable | D | 13 / 400 / 1.5 / N | same |
| .lg-boardtable th | D | 11 / UA / 1.5 / N | same |

`.lg-wrap button{font:inherit}` outranks the single-class .lg-link weight and .lg-btn line-height. The latter's size and weight use !important. The timer and standings table use tabular-nums.

## Coins, profile, feedback, partner, orders, label proof and access

Source: `experience.css:6,17–18`, `desk-refresh.css:1`, `partner-v9.css:1–2`, `commerce-v8.css:1–4`, `member-v8.css:4–18`.

| Element or selector | Stack | 1440 | 390 |
|---|---|---|---|
| .sx-desk-title h1 element | E | 57.6 / 500 / 1.05 / -.045 | 40 / 500 / 1.05 / -.045 |
| .sx-desk-intro p, .sx-desk-panel p | A | 16 / 400 / 1.55 / N | 14 / 400 / 1.55 / N |
| .sx-desk-panel h2 | F | 33.12 / 500 / 1.12 / -.03 | 24 / 500 / 1.12 / -.03 |
| .sx-calc label | A | 12 / 700 / N / N | same |
| .sx-calc input:not([type=checkbox]) and select inside label | A | 16 / 700 / N / N | same |
| .svf-copy h2 | A | 25.6 / UA / N / N | 18.4 / UA / N / N |
| .svf-controls button | H | 24 / 700 / 1 / N | same |
| .pg9 | A | 16 / 400 / 1.5 / N | same |
| .pg9-intro h1 | A | 52.8 / UA / 1.13 / -.035 | 32 / UA / 1.13 / -.035 |
| .pg9-detail h2 | A | 30.4 / UA / 1.25 / N | 22.4 / UA / 1.25 / N |
| .pg9-detail h3 | A | 17.28 / UA / 1.5 / N | same |
| .pg9-fields label | A | 15.2 / 700 / 1.5 / N | same |
| .pg9-fields input, select and textarea inside label | A | 15.2 / 400 / 1.5 / N | same |
| .pg9-nav button | A | 14.56 / 700 / 1.5 / N | same |
| .pg9-status | A | 13.6 / 700 / 1.5 / N | same |
| .co-hero h1 outside .svs | A | 55.2 / UA / N / -.035 | 28.8 / UA / N / -.035 |
| .co-card h2 outside .svs | A | 25.6 / UA / N / N | 18.4 / UA / N / N |
| .co-card p outside .svs | A | 16 / 400 / 1.5 / N | same |
| .co-btn in standard .co-wrap parent | A | 16 / 700 / N / N | same |
| .ls-label h4 | F | 32 / 700 / 1.13 / N | 20 / 700 / 1.13 / N |
| .ls-ref figcaption | G | 12.32 / 400 / 1.45 / N | same |
| .ls-mark | G | 13.76 / 400 / 1.3 / N | same |
| .sv8-member h2 | H | 30 / 750 / 1.2 / -.03 | 23 / 750 / 1.2 / -.03 |
| .sv8-member-kicker | H | 12 / 750 / 1.5 / .1 | same |
| .sv8-member-sub | H | 14 / 400 / 1.55 / N | same |
| .sv8-member-help | H | 13 / 400 / 1.55 / N | same |
| .sv8-member-msg | H | 14 / 600 / 1.55 / N | same |
| .sv8-member-form label | A | 14 / 650 / N / N | same |
| .sv8-member-form input | H | 16 / 400 / 1.4 / N | same |
| .sv8-member-native and .sv8-member-form button | H | 15 / 700 / 1.4 / N | same |

The unrecognised route fallback at `portal.js:12` inserts an unclassed h1 in .sx-desk, not an h1.sx-desk-title. Its size and weight are browser-defined. The base site stylesheet includes older .hero, .portal-hero and .product-info heading rules; matching classes, not heading rank alone, determine applicability.

### Non-CSS text

- `scripts/render-share-card.mjs:12–14`: the share-card generator's SVG uses DejaVu Sans, sans-serif at 22, bold with 2 units of letter spacing, then DejaVu Serif, serif at 43. Those are SVG user units. The result is a raster JPEG, not a browser-loaded font.
- `live-server/classroom-v8.mjs:29–32`: generated PDF text uses Type1 Helvetica, size 22 for the first line, 16 for the second, 12 for subsequent lines. Origin 45,760; each subsequent line moves 0,−35 PDF units. The generator replaces characters outside ASCII 0x20–0x7E with spaces. This is not the type system of the uploaded prospectuses.
