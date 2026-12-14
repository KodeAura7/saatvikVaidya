# 02 · Design system and layout

## How to read the source values

The CSS is authored directly, not compiled from a Tailwind configuration. There is no canonical spacing scale, universal type ramp, theme export or single component library. The same custom property can have different definitions in different scopes. The selector, media condition and linked stylesheet order are part of the value.

The CSS index covers all **18** tracked stylesheets: **3,117** rule blocks including keyframe steps and **10,051** property occurrences. `dist/index.html` links two sheets. `dist/portal.html` links 17. `dist/global-nav.css` is tracked and served, but neither shell links it. `dist/app.js` is likewise an older script, not the entry point. The presence of a CSS rule does not prove that a matching element exists at runtime. The in-repository `FINAL-LAYOUT.html` has its own inline styles for the reference document, not the site.

| Index in `reference/design/` | Exact contents |
|---|---|
| `rules.json`, `all-rules.css` | Rule IDs in portal stylesheet order, with the unlinked file last. Matching `@media` and `@keyframes` context is recorded. The CSS index repeats the enclosing block for each lookup, including keyframe steps. Original sheets in `source/dist/` are authoritative. |
| `declarations.tsv` | Every property/value in order, with rule ID, path, one-based line:column, shell, enclosing condition and selector. Width flags indicate which **conditions** apply for screen at 390×844 and 1440×900 CSS px, 16px initial font, no reduced motion, no forced colours. Not computed specificity, DOM matching, visibility or winning declarations. |
| `palette.tsv` and `palette-usage.tsv` | Distinct colour keys; then each occurrence, role, raw value, selector and source location, including the encoded CSS SVG chevron, HTML theme metadata, JS-defined colours and SVG drawings. Not pixels from photos, posters, PDF pages or videos. |
| `variables.tsv` and `variable-use.tsv` | Every scoped CSS variable declaration, and defining and consuming rule IDs. A property may have many possible definitions. |
| `color-mixes.tsv` | 28 sRGB input combinations from the five colour-mix declarations. Includes scope and exact decimal RGB channel values. Lists candidate inputs, not a claim that every combination wins the cascade or occurs in markup. |
| `typography.tsv` | 1,587 original type and text declarations, including shorthands. See the Typography chapter for resolved style tables. |
| `spacing-scale.tsv` and `spacing.tsv` | 666 distinct expressions, including multi-side and negative values, with counts and rule references; 1,876 indexed declarations. No rounding to a design scale. |
| `grid-containers.tsv`, `conditions.tsv` | All layout declarations by selector, and the 47 distinct authored at-rule strings, preserving differences in whitespace and the two animation names. |
| `border-radius-shadow.tsv`, `gradients.tsv`, `motion.tsv` | Edges, radii, outlines, shadows and filters; full gradient recipes and their variable consumers; transition, animation, transform and scroll rules. |
| `component-index.tsv`, `components/` | Selector-based lookup files, with full rule bodies and media context. Categories can overlap and include descendants and older variants. `baseline.css`, `states.css` and `other.css` complete the index. No rules discarded. |

## Colours and roles

Hex in the index is `#RRGGBB` or `#RRGGBBAA`. Short hex is expanded, `white` is `#FFFFFF`, `black` is `#000000` and `transparent` is `#00000000`. For decimal alpha and mixed colours, the CSS expression is exact; eight-bit hex is rounded to the nearest representable channel. No single fixed hex exists for `currentColor`, `CanvasText`, `Highlight` or `SelectedItem`. They use inherited/element colour or the system palette. The index keeps these tokens instead of guessing. There are 1,520 unique fixed hex keys before mixed results, plus those four dynamic keywords. Search the colour index by token, variable name, selector or property for all locations.

| Role | Exact values | Scope |
|---|---|---|
| Page and shell | `#F7F5E9` background, `#182D24` body foreground, `#124C39` primary control, `#4A5A49` supporting text on home | `body,body.portal-body`; `--sx-ink`, `--sx-pine`; `.sx-cover-copy p,.sx-directory p,.sx-practice-block p,.sx-note-grid p` has later context overrides |
| Header | `#FFFDF5` surface, `#DCA846` top border, `#28331A18` shadow; search `#F4F3E8` fill, `#D8DBC9` border, `#536351` text | `.sx-header`, `.sx-search-trigger` |
| Navigation | `#F4EED9` / `#DED7BE` main surface and edge; `#FFFDF4` / `#DADAC5` workspace; `#FFFDF2` / `#CACBB5` dock | `.sx-mainbar`, `.sx-workbar`, `.sx-dock` |
| Navigation interaction | `#284536` normal foreground, `#EDEACB` hover, `#124C39` green links with `#FFFFFF` text, `#B34C10` selected other links with `#FFFFFF` text, `#EFB94E` selected green inset | `.sx-link` and `.sx-green` variants |
| Section selectors | `#B54D12` fill, `#FFFFFF` text, `#A4440F` border, no shadow | `experience.css:13`: selected shop tabs, pressed Dr. Talk and League controls and selected `.ss-button` with listed ancestors |
| Footer | `#173D2E` surface, `#FFFFFF` text and links, `#E6E6CC` paragraph | `.sx-footer` |
| Focus | `3px solid #BF6912`, offset `3px` | `a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible` in `experience.css:2`; scoped overrides in states index |
| Shop | `#213C29` text, `#526454` muted, `#225B36` action, `#DCE0D2` border, `#FAFBF5` surface. Build override: `#E6DFCD` border and `#FFFAF0` surface | `.svs` and `.svs-build` |
| Courses | `#173E33` headings, `#243C34` text, `#52665C` muted, `#CBD7CD` line, `#174C3C` action. Non-detail headings `#113E34`, action `#104B3B`, muted `#51665A`, rule `#E0E0D2` | `.academy` and `.academy:not(.ac-is-detail)` |
| Dr. Tool | `#094735` action, `#12352C` text, `#FFD563` gold variable, `#D9E5DA` border | `.dtool-page` |
| Patient workspace | `#20382D` ink, `#184933` actionable control, `#536253` muted, `#DEDAC9` border | `.ss-surface` |
| League | `#164B3C` primary, `#183831` ink, `#4A6258` muted, `#CDDBD0` border | `.lg-wrap` |
| Success | `#E3F4EA` background and `#087052` glyph; toast glyph `#65D49E` | `.success-icon` and `.toast svg` definitions, not a global semantic token |
| Error | `#8B2312` partner; `#A13019` discussion; `#844218` type on `#FFF0E5` League | `.pg9 .pg9-error`, `.ds-error`, `.lg-error` |
| Notices | `#FFF5DF`, `#65420C` text, `#E7C681` border; notice override `#FFF8E8` | `.svl-warn,.svl-notice.has` then `.svl-notice.has` |

## Gradients and depth

The complete stop, alpha, size, position and background layers are in `gradients.tsv`. These are the shared recipes from `experience.css:22–32,54–79`.

| Target | Authored background |
|---|---|
| Hero | `radial-gradient(ellipse at 18% 2%,#fffce7 0%,#fff3cb 43%,transparent 76%),#ffd47a` |
| `--sx-forest-ribbon` | `linear-gradient(114deg,#073f35 0%,#005741 62%,#20774d 100%)` |
| `--sx-gold-ribbon` | `linear-gradient(115deg,#fff5cb 0%,#ffe098 60%,#ffbe49 100%)` |
| `--sx-mint-wash` | `linear-gradient(138deg,#f6fff5,#e0f2cf)` |
| `--sx-sun-wash` | `linear-gradient(138deg,#fffaf0,#ffe4a5)` |
| `--sx-peach-wash` | `linear-gradient(138deg,#fff9ef,#ffd5ad)` |
| Dr. Talk / Top Brands | `linear-gradient(145deg,var(--card-top) 4%,var(--card-base) 94%)`. Dr. Talk `#07664D` → `#064838`; Top Brands `#00816F` → `#00584C`. Base shadow `inset 0 1px #ffffff40,0 3px 10px #35360d0c`. |
| Courses / Build Your Brand / Partner & Grow / Real Feedback | `linear-gradient(150deg,var(--card-top),var(--card-base) 72%)`. In that order: `#FFDC90`, `#FFC6A4`, `#A5EACA`, `#D6CEF6` → `#FFFCF3`; `color-mix(in srgb,var(--icon-surface) 78%,#46634a)` border, `box-shadow:none`. |
| Sidebar icon | `radial-gradient(at 25% 12%,#fffaf0,var(--wash) 50%,var(--glow))`; `1px solid var(--glow)`; `inset 0 1px 1px #ffffffba`. Variables in `sidebar.css:40–68`. |

`.sx-header` uses `0 2px 9px #28331a18`. The mobile dock uses `0 -4px 15px #2331240e`. `.sx-finder` uses `0 18px 90px #17281b48` with a `#0A271ABA` backdrop. The root `--radius:24px` and `--shadow:0 24px 70px rgba(9,49,42,.12)` in `styles.css` are not defaults applied to all elements.
## Widths, spacing, grids and breakpoints

Each condition below is inclusive. Base styles apply unless superseded. See `conditions.tsv` for all non-width conditions and exact rule IDs. The set of authored pixel max-widths is **320, 339, 340, 355, 360, 370, 500, 530, 540, 550, 560, 575, 580, 600, 620, 640, 650, 660, 680, 700, 710, 740, 750, 760, 800, 820, 860, 980, 1000, 1020, 1050**. There is also `23rem`, the ranges `801–1020px` and `821–1000px`, `max-height:620px` and a `max-width:750px` with `min-height:621px`. Print, reduced motion and forced colours have their own blocks.

| Scope | Base declarations | Narrower conditions |
|---|---|---|
| .container | `width:min(1180px,calc(100% - 40px))`, inline margins auto | ≤820: `min(100% - 30px,720px)`; ≤560: `calc(100% - 26px)` |
| .sx-wrap | `width:min(100% - 48px,1296px)`, auto inline margins | ≤760: `calc(100% - 24px)` |
| .sx-head | flex, `gap:32px`, `padding-block:8px` | ≤1050: gap 18px. ≤760: gap 7px, padding-block 4px |
| .sx-mainnav | flex, gap 5px, padding-block 4px | ≤760: width `calc(100% - 14px)`, `repeat(3,minmax(0,1fr))`, gap 2px, padding 3px 0 |
| Header / dock | `#sv-mast` sticky top 0, z-index 53; `.sx-dock` hidden | ≤760: `.sx-workbar` hidden; fixed dock z-index 55, 5 equal columns, gap 3px, padding `5px 4px max(5px,env(safe-area-inset-bottom))` |
| .sx-home-wrap | padding-top 22px, padding-bottom 48px | ≤760: padding-top 12px |
| .sx-cover | `minmax(0,.88fr) minmax(0,1.12fr)`, radius 21px, border `1px solid #dfd4ae`. Copy padding `clamp(20px,2.6vw,40px)` | ≤760: `minmax(0,1fr)`, copy padding `20px 18px 16px` |
| .sx-card-grid | `repeat(6,minmax(0,1fr))`, gap `clamp(8px,1vw,15px)`. Card padding `clamp(.85rem,1.4vw,1.3rem)`, radius 13px | ≤1050: 3 columns; ≤760: 2. Later gap and padding declarations in `experience.css:53–59` apply at both sizes. Icon 43px square → 36px. |
| .sx-directory, .sx-practice-block, .sx-note-grid | top margin 36px. Practice grid `1fr 1.4fr` gap 30px, padding 30px, radius 17px; nested nav 2 columns gap 6px. Notes 2 columns gap 16px, padding 25px per article | ≤760: margin 24px, one outer column; practice padding 20px gap 12px, notes padding 18px gap 9px |
| .sx-footer | padding `34px 0`, flex with gap 22px | ≤760: padding-bottom 78px |
| .academy:not(.ac-is-detail) | width `min(1180px,calc(100% - 48px))`, padding `1.5rem 0 4.5rem` | ≤800: `calc(100% - 1.4rem)`, top .72rem. ≤550: `calc(100% - .85rem)`, top .45rem |
| .academy .ac-tile-grid | 3 equal columns, gap `clamp(.65rem,1.5vw,1.1rem)` | ≤800: 2. ≤550: gap .42rem. ≤355: gap .32rem |
| .svs-wrap | `min(1200px,calc(100% - 48px))`, flex column gap 1rem | 821–1000: subtract 32px; ≤820: subtract 24px, gap .75rem; ≤560: subtract 16px, gap 10px |
| .svs .svs-workbench, .academy .ac-shop | Final `sidebar.css` columns `clamp(10.25rem,17vw,13.25rem) minmax(0,1fr)`. Store base gap `clamp(12px,1.75vw,24px)`; academy base gap `clamp(.8rem,2.15vw,1.6rem)`. | ≤820 screen: `clamp(4.5rem,19vw,5.35rem) minmax(0,1fr)`, gap `clamp(.32rem,1.5vw,.65rem)` |
| .svs-grid | `repeat(auto-fill,minmax(min(158px,100%),1fr))`, gap `clamp(8px,1vw,13px)` | 821–1000: `minmax(145px,1fr)` track. ≤820: `minmax(min(135px,100%),1fr)`. ≤560: 2 columns gap 6px; ≤339: 1 |
| .ss-wrap | max-width 1248px, padding-block `clamp(19px,3vw,38px) clamp(52px,7vw,96px)` | ≤800: `calc(100% - 28px)`. ≤640: `calc(100% - 24px)`, padding-block `14px 40px` |
| .po-catalogue .po-tools | `minmax(10rem,1.5fr) repeat(2,minmax(8rem,1fr)) auto`, 12px gap | ≤860: 2 equal columns; ≤680: gap 9px; ≤540: search and edit span both; ≤370: 1 column |
| .po-pack-grid | `repeat(auto-fill,minmax(min(160px,100%),1fr))`, gap 10px | ≤680: 2 columns, 8px gap |
| .dtool-page / #dt-plan-list | Page max-width 1180px, padding `clamp(12px,2vw,28px) clamp(12px,3vw,34px) 70px`. Plan gap `clamp(10px,1.45vw,18px)`, width `calc((100% - var(--dt-gap)) / 2)` | ≤800: `min(100%,max(15rem,65%))`; ≤550: `min(100%,max(14rem,72%))`; ≤23rem: `min(100%,max(13rem,84%))` |
| .lg-wrap / .lg-grid | max-width 1200px, padding `30px clamp(16px,3.4vw,48px) 80px`; `repeat(auto-fill,minmax(min(220px,100%),1fr))`, gap 13px | ≤740: top padding 16px, 2 columns gap 8px. ≤340: 1 column |
| .svf-rail | column flow `minmax(0, min(47%, 520px))` gap 18px; padding `3px 3px 16px` | ≤650: columns 84%, gap 18px |

`--sv-shell-height` starts at 145px. `shell.js:18` replaces it with `Math.ceil(head.getBoundingClientRect().height)+'px'`, tracked with ResizeObserver or window resize. `--sv-dock-height` has a consumer with fallback in the course detail styles and no CSS definition. Inline styles include `--lg-color` per League topic, `--turn` for the wheel and percentage widths for poll results. `discussion.js:87` paints a `#FFFFFF` canvas fill during image processing.
## Component CSS and state index

The CSS browser in this reference displays the exact rule, source path, line and column with the enclosing condition. Use the following files to read the rules directly. They are indexes into the original CSS, not substitute bundles. `states.css` holds authored pseudo-class and attribute-state selectors. If no rule sets a particular state, the applicable base, inherited or browser rules still apply. No synthetic hover, pressed or disabled colours have been added.

| File under `design/components/` | Selector families and behaviour |
|---|---|
| `buttons.css` | Shell `.sx-button`, `.sx-inline`, `.sx-coin-submit`, `.sx-outline` and profile links. Main action hover `#253F25`, cover outline hover `#124C39`. Also older `.btn` primary, ghost, green, dark, light, small, large, full. |
| `buttons.css` · workspaces | `.ss-button` primary, selected, quiet, tiny. `.dtool-btn` solid, gold, glass; `.dt-rail-controls`. `.lg-btn` primary, light, sun, ghost. `.pg9-primary`. Discussion uses `.ds-primary`, `.ds-load`, `.ds-ballot` and local buttons. Older `.dt-btn` primary, secondary, paper. |
| `buttons.css` · shopping / learning | `.svs-btn`, `.svs-primary`, `.svs-remove`, `.co-btn` and quiet variant, `.ac-btn`, `.ac-primary`, `.cl8-btn`, `.svl-btn`, `.svl-outline`, `.svm-open`. Store button hover `#F0F6EB`; primary hover `#19472C`. |
| `states.css` | Hover, focus, focus-visible, focus-within, selected, pressed, active, disabled, hidden, checked and dialog-related rules. `.sv-side-item` hover `#FFF3DE`, selected `#FFEFDC` + `#D4A878` border + inset `3px 0 #B44B12`; keyboard `2px solid #124C39` offset −2px. |
| `inputs.css` | `.sx-finder input`, field, label, select, textarea, control, upload, search and form selectors. Includes `.po-catalogue .po-tools` input sizing and `.svs-sort`. |
| `cards.css` | Home tiles and cover, panels, product and course cards, Dr. Talk, Dr. Tool, League, patient and account selectors. |
| `badges.css` | Badges, pills, ribbons, verification, chips, counts, tag and status selectors. |
| `nav-header.css`, `footer.css` | Header, workspace, mobile dock, search, rail navigation and footer selectors. Mobile footer bottom padding is 78px. |
| `modals.css` | `.sx-finder`, native dialogs, backdrops, modal windows, overlays, sheets and drawers. |
| `tabs.css` | Tab lists, tabs, selected and pressed states, rail and filter selectors. |
| `tables.css` | Table, cell, heading, row and standings styles, including `.lg-boardtable`. |
| `toasts-notices.css` | Status messages, notice, error, success and toast selectors. `portal.html:39` contains the status node. `app.js:7–14` defines an older 2600ms timer; it is not attached by either runtime HTML shell. |
| `baseline.css`, `other.css` | Base rules, resets, pseudo-elements and the uncategorised remainder, including selectors not named after component types. |

### Explicit disabled treatments

| Selector | Declaration effect |
|---|---|
| `.sv8-member-form button:disabled` / `.co-btn:disabled` | opacity .65 / .6 |
| `.academy .ac-btn:disabled` and `[aria-disabled=true]` variant | not-allowed cursor, border `#CED5CF`, text `#526359`, background `#EFF2EF` |
| `.svs-slabs button:disabled` | background `#F3F3EE`, text `#686B62`, opacity 1, not-allowed cursor, dashed border |
| `.ss-button:disabled` | default cursor, opacity .53 |
| `.pg9 button:disabled` / `.svl button:disabled` | wait cursor, opacity .65 / .62 |
| `.lg-wrap button:disabled`, `.lg-wrap input:disabled`, `.dt-survey :disabled` | not-allowed cursor, opacity .62 |
| `.ds-desk button:disabled` | default cursor |
| `.dtool-btn[disabled]` | wait cursor, opacity .55 |
| `.dt-rail-controls button:disabled` / `.svf-controls button:disabled` | default cursor, opacity .48 / .38 |
