# 02 · SVG, glyphs, images, media and motion

Paths in this chapter are relative to the repository root unless prefixed with `icons/`, which is relative to this chapter. All line numbers start at one. The v10 checkout is the reference, not the historic standalone layout document.

## Vector source

There is no imported icon library, icon webfont, icon CDN or runtime SVG package in the two entry documents. The code contains inline symbols, local path dictionaries, a local SVG file, a CSS data URL and text glyphs. No third-party attribution for an icon library is specified in these declarations. An identifier such as `book` in one renderer does not guarantee the same path as `book` in another.

**Exact geometry:** `icons/vectors.json` has the symbol markup, dictionary fragments, decoded CSS chevron and the JS definitions of the standalone renderers. For course drawings retain the shared `<defs>` in `dist/course-art.svg`. For the complete renderer, including the wrapper attributes and fallback key, use the source files at the positions below.

### Shared sprite

`dist/index.html:3–21` and `dist/portal.html:19–37` define the same 19 symbols, all with `viewBox="0 0 24 24"`. `dist/shell.js:2–4,9–16` generates `<use href="#i-{name}">`; the name is the fourth field of each menu record or a literal. `dist/practice-home.js:5–12,24–25` and `dist/desk.js:10–11,38` use the same helper. No second copy is fetched.

| Sprite ID | Consumer in v10 |
|---|---|
| i-search | Header search trigger |
| i-user | You |
| i-talk | Dr. Talk; Saatvik Live search entry |
| i-book | Courses, including profile shortcut |
| i-leaf | Build Your Brand; About Saatvik search entry |
| i-bag | Top Brands; header Cart |
| i-shield | Partner & Grow; classroom device notice via a separate wrapper in dist/classroom-v8.js:3,32 |
| i-heart | Real Feedback |
| i-coins | Coins, including profile shortcut |
| i-patient | Patient Orders, including profile shortcut |
| i-clinic | Dr. Tool |
| i-star | Quiz & Win, including profile shortcut; the selected sprite is not i-quiz |
| i-truck | My Orders, including profile shortcut |
| i-alert | Updates |
| i-check | dist/app.js:67 references it; neither v10 HTML entry loads app.js |
| i-home, i-quiz, i-arrow, i-filter | Defined but not mapped by the current shell navigation or the Home cards |

The base declarations in `dist/styles.css:29–30` are:

```css
.svg-sprite{position:absolute;width:0;height:0;overflow:hidden}
svg{width:1.2em;height:1.2em;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
```

In `dist/experience.css:3–4,10–11,80,110`, header, dock, finder, home card and practice block SVGs use 20px × 20px, stroke 1.7. Main nav SVGs are 16px square and hidden at widths ≤1050px. Work nav SVGs are 15px square. At ≤760px, utility links use 17px SVGs and the dock uses 18px SVGs. Home icon containers are 43px square, radius 11px; at ≤760px, 36px square, radius 10px. SVG presentation attributes are not CSS overrides: for instance an inline `stroke-width="1.65"` can be superseded by the base `svg` rule or a component selector.

### Other 24-unit SVG dictionaries

| File and lines | Keys, use and fallback |
|---|---|
| dist/course-catalogue.js:51–71,89–94,104–106,112,126–134 | `grid` All, `clinical` Clinical care, `kidney` Kidney care, `case` Business, `bowl` Therapy, `leaf` Nutrition, `records` Clinic quality. Also `book`, `status`, `sort`, `play`, `docs` for actions, filters, resources, cards and navigation. Missing key → book. Class ac-icon: 1.2rem square, stroke 1.65 before specific rules (dist/courses-section.css:149). |
| dist/shop-flow.js:362–375,458–462,479–495,523–527 | `all`, `tabs`, `liquids`, `powder`, `oil`, `paste`, `care`, `other`, `sets`, `tea` for catalogue rails and form placeholders. `search`, `bag`, `check`, `leaf` for search, cart, selection, notices and empty states. Classical tab → leaf; Patent tab → liquids. Missing key → other. Wrapper stroke 1.6, .svs svg rule 1.7 and 20px square (dist/shop-flow.css:17). |
| dist/discussion.js:17–18,34–53,61,76 | `like`, `comments`, `save`, `share`, `image`, `video`, `poll`, `lock`, `plus`, `search`, `people`, `check`, `filter`, `close`, `more`. Post actions, composer, locked modes, search, avatar fallback, verified badge, menu and dialog. Empty SVG if unknown. .dt-desk svg: 1.15rem square, stroke 1.7; .ds-desk .ds-verified svg: .77rem square, stroke 3 (dist/discussion.css:5,66). |
| dist/tool-access.js:15,33,35,45,78–82 | `clinic`, `daycare`, `hospital`, `video`, `lock`, `check` for plans, tour, subscription gate and inclusions. Feature index order: clinic, daycare, hospital, check, clinic, video, check. Missing key → empty. Wrapper stroke 1.7. |
| dist/partner-v9.js:22–23,37–38 | `centre`, `distribution`, `educator`. Path data inserted directly into a path element, wrapper stroke 1.65. No fallback branch. dist/partner-v9.css:1 uses 1.6rem square in .pg9-icon. |
| dist/platform-sections.js:9–26; live-server/dr-tool-workspace.js:9–26 | Both copies have the same geometry. `box`, `leaf`, `clinic`, `doc`, `coin`, `clock`, `team`, `sun`, `book`, `camera`, `chat`, `truck`, `hand`, `pulse`, `bell`, `arrow`, `check`. Header, tabs, cards, status, call-to-action, patient pack and practice workspace helpers. Missing key → leaf. Wrapper stroke 1.65. The workspace copy is server-side source. |

The sidebar style is shared, not the path dictionary. `dist/sidebar.css:40–74,76–90`: a 2.24rem × 2.24rem circle, border 1px solid var(--glow), background `radial-gradient(at 25% 12%,#fffaf0,var(--wash) 50%,var(--glow))`, inset shadow `0 1px 1px #ffffffba`. The SVG is 1.25rem square with stroke 1.7, round caps/joins and currentColor. Shop fill is var(--glow); Academy and profile fill is none. At screen widths ≤820px the catalogue rail and course topic circles are 2rem square. The course mobile action mark is hidden by .academy .ac-mobile .ac-action-mark.

| data-side-tone | --ink | --wash | --glow |
|---|---|---|---|
| default | #75430B | #FFEAB2 | #FFCF6B |
| tabs, clinical, courses | #135B4C | #BBF2DA | #63D7B3 |
| liquids, business, track-order | #853910 | #FFE2BD | #FFAB61 |
| powder, therapy, coins | #745113 | #FFEFA5 | #F4CA55 |
| oil | #77500E | #FFEDAC | #FFBD48 |
| paste, renal, patient-orders | #7F344C | #FFE0DB | #F49995 |
| tea, nutrition | #35572A | #DFF6BE | #A5D85D |
| care, quality | #24576B | #D5EEF8 | #8CCCDF |
| sets, quiz | #553B78 | #EFE0FA | #CDB1E5 |

### Other geometry and text symbols

| Source | Exact asset or generated element |
|---|---|
| dist/course-art.svg:4–90, dist/course-catalogue.js:89,93, dist/saatvik-media.js:43 | `ac-ticks`, `ac-leaf` shared groups; symbols `art-guru`, `art-kcv`, `art-abc`, `art-panchakarma`, `art-pathya`, `art-ksharasutra`, `art-quality`; each viewBox 0 0 360 152. The course tile picks a cover when x.archive is present. Decorative editorial illustrations, not clinical diagrams. |
| dist/shop-flow.css:52 | Embedded select chevron; 12 × 12, viewBox 0 0 12 12, fill none, stroke #425640, stroke-width 1.5, path `m2.5 4.5 3.5 3.5 3.5-3.5`. |
| dist/shop-flow.js:398 | svs-flower, viewBox 0 0 140 140, 16 paths rotated by 22.5° × index around 70 70, circles of radii 16, 12, 62. |
| dist/platform-sections.js:38; live-server/dr-tool-workspace.js:38 | ss-botany, viewBox 0 0 300 184. |
| dist/live-room.js:20 | svl-wave, viewBox 0 0 82 70. |
| dist/league.js:5–8,73–78 | Trophy, viewBox 0 0 150 150; scratch seal, viewBox 0 0 56 56. Wheel is CSS, not an image. Topic markers in data order: Ayurveda ✦ #B5E77B; Diet ◒ #FFD373; Homoeopathy ◇ #A7D9EE; Unani ◈ #CBC1F3; Naturopathy ✳ #8DE4B7; Yoga ☀ #FFB78C. Wheel hub uses ✦. |
| scripts/render-share-card.mjs:7–20 | Build-time composition SVG with viewBox 0 0 1200 630. The served card is JPEG. |

`icons/unicode.md` lists literal Unicode symbols, punctuation, code points and source line occurrences, including controls such as ×, ‹, ›, ▶, ✓ and ⌘. These are text, not imported icons.

## Font references

The authored CSS references [DM Sans](https://fonts.google.com/specimen/DM+Sans), [Manrope](https://fonts.google.com/specimen/Manrope) and [Noto Sans Devanagari](https://fonts.google.com/specimen/Noto+Sans+Devanagari). These are **reference links**, not imports. The two entry documents and their CSS include no Google Fonts stylesheet, @font-face, or packaged webfont. Other stack entries include Segoe UI, Arial, Georgia, Times New Roman and generic families. Their actual resolved faces are client-dependent. DejaVuSans.ttf and DejaVuSans-Bold.ttf are inputs to the separate Dr. Tool tour generator (scripts/make-dr-tool-tour.py:8–10), not UI font assets.

## Image, document and video bindings

| Screen / source | Binding |
|---|---|
| Header, footer, favicon · dist/shell.js:10,13–14; dist/index.html:2; dist/portal.html:2; dist/experience.css:3–4,11 | /empowering-doctors.webp. The image tag declares 1254 × 1254. .sx-logo is 122px wide, aspect ratio 2.06, overflow hidden; its img is 121% wide, left −10.5%, top 50%, translateY(−50%), mix-blend-mode multiply. Header width 102px at ≤760px; .sx-foot-logo .sx-logo has width 95px. |
| Home · dist/practice-home.js:16,22,27; dist/experience.css:36–49 | /community-campaign.webp as 1254 × 1254 SVG image, clipped by viewBox 0 530 1254 465, xMidYMid meet, aspect-ratio 1254 / 465. /brand-story.webp is the story thumbnail and original link. |
| Link preview · live-server/transport.mjs:68–72 | Worker adds Open Graph and Twitter references to the request origin plus /saatvik-doctors-share-v8.jpg; metadata dimensions 1200 × 630. This is not a hardcoded meta tag in the original HTML. |
| Dr. Talk · dist/discussion.js:20–21,34,42–46; live-server/social-v8.mjs:5,12–13,48–50,160 | /dr-abhishek-speaker.jpeg; seeded admin avatar /logo.png; admin fallback /empowering-doctors.webp; initials or people icon when appropriate. /dr-talk-haritaki.jpg links to [image credits](https://commons.wikimedia.org/wiki/File:Haritaki_(Terminalia_chebula)_fruits.jpg#Summary) and [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Seeded [Facebook reel](https://www.facebook.com/reel/3243637425818797) is external. User image references /api/social/media/{post ID} are runtime data. |
| Real Feedback · dist/desk.js:24–28 | /feedback-english.jpg and /feedback-hindi.jpg. Linked full images, not testimonial video files. |
| Courses · dist/course-catalogue.js:93–106,189–198; dist/saatvik-media.js:4–23,39–57 | All 26 public files in dist/course-files/. guru and abc each have a -cover.webp and -prospectus-archive.pdf; the detail page calls the archive an excerpt. guru, kcv, abc each have -guide.pdf. panchakarma, pathya, ksharasutra, quality each have -outline.pdf. guru and the four outline IDs each have -overview.mp4, -overview.vtt and -poster.jpg. Kidney Care Vaidya uses [YouTube JAZzYH9nHeg](https://www.youtube.com/watch?v=JAZzYH9nHeg); ABC uses [YouTube 4-rb04E0wi4](https://www.youtube.com/watch?v=4-rb04E0wi4). The approvedLearnerReels array is empty. |
| Classroom · dist/classroom-v8.js:40; live-server/classroom-v8.mjs:75–85 | Sample playback uses /course-files/guru-overview.mp4 and its VTT. Demo worksheet and completion certificate are generated PDFs. Actual course notes and recordings are not static files: COURSE_MEDIA key courses/{course ID}/{key}. Live location comes from the lesson record. |
| Saatvik Live · dist/live-room.js:55–56,67 | [Speaker video link](https://www.youtube.com/watch?v=G-aPEhq1d2M), [external video library](https://www.sabkavaidya.com/learn/videos/), YouTube privacy-enhanced iframe and watch link keyed by the event video ID. No bundled live or replay video. |
| Dr. Tool · dist/tool-access.js:88; scripts/make-dr-tool-tour.py:54 | /dr-tool-tour.mp4, /dr-tool-tour-poster.webp, /dr-tool-tour-hi.vtt and /dr-tool-tour-en.vtt. Generator specifies 28 seconds, 12 fps output, libx264, yuv420p, 1/7 input frame rate. |
| Label, trade payment · dist/label-studio.js:11–12,23–28; dist/commerce-v8.js:19–23; live-server/commerce-v8.mjs:7 | Label reference uses gallery design index minus one, or primary artwork on the first design. Customer logo data or the order logo endpoint is runtime input. Merchant QR comes from a validated TRADE_QR_URL setting, not a bundled image. Receipt uploads are not repository assets. |

### Product image join

`icons/products.md` and `icons/products.json` map every catalogue **pack** to name, size, form, source path, gallery sequence, representative flag and possible remote fallback. This is a pack join, not a count of grouped cards. Inputs: dist/shop-flow.js:6–345,351,354–360,379–395,460–462,479,616,647,683, dist/flowgra-data.js and dist/product-media.js. All 293 local product-photos paths are used by the primary or gallery maps. The six remote Sabka Vaidya fallback URLs in the join all have a local image first; a browser load failure is not the same as an absent image key. Availability of external hosts was not tested.

| Group | Packs | Primary local | No primary | Design preview | More than one design |
|---|---:|---:|---:|---:|---:|
| Classical Ayurveda | 156 | 41 | 115 | 41 | 36 |
| Patent Ayurveda | 26 | 15 | 11 | 15 | 0 |
| Patent Unani | 40 | 35 | 5 | 35 | 2 |
| Sabka Vaidya | 42 | 38 | 4 | 0 | 0 |
| Pranacharya | 74 | 74 | 0 | 0 | 0 |
| Flowgra | 3 | 0 | 3 | 0 | 0 |
| All | 341 | 203 | 138 | 91 | 38 |

Shop cards prefer the first pictured variant in a grouped product. `.svs-art img` is absolute inset 0, width and height 100%, object-fit contain, object-position center, background #FFFFFF, padding 4px (big image 6px). The form icon is underneath; absent art leaves “Photo pending”. A representative image gets “Design preview”. The Patient Orders branch instead renders the box icon for a null image and uses object-fit contain for photos. Source: dist/shop-flow.css:56–60,108, dist/platform-sections.js:75, dist/platform-sections.css:22,28–29.

## All CSS transitions and keyframes

The following are **authored rules**, including older styles not necessarily mounted in v10. A missing property list in a transition shorthand means all; omitted timing means ease, omitted delay means 0s. Animation iteration count defaults to 1. The exact loaded state depends on the rendered selector. The .modal-card animation is not a universal dialog animation.

| Source | Selector | Properties | Duration | Easing |
|---|---|---|---|---|
| dist/styles.css:60 | .nav-link | all | .2s | ease |
| dist/styles.css:80 | .btn | transform, box-shadow, background | .2s | ease |
| dist/styles.css:101 | .journey-card | transform | .2s | ease |
| dist/styles.css:244 | .why-card | transform, box-shadow | .2s | ease |
| dist/styles.css:253 | .modal-card | animation modalIn | .25s | ease |
| dist/styles.css:254 | .quiz-progress i | all | .3s | ease |
| dist/styles.css:256 | .toast | all | .3s | ease |
| dist/styles.css:258 | .reveal | opacity, transform | .65s | ease |
| dist/portal.css:39 | .quiz-bar i | all | .3s | ease |
| dist/portal.css:57 | .order-drawer | all | .3s | ease |
| dist/portal.css:57 | .drawer-backdrop | all | .25s | ease |
| dist/experience.css:7 | .sx-cat | transform, box-shadow | .16s | ease |
| dist/shop-flow.css:55 | .svs-card | box-shadow, border-color | .15s | ease |
| dist/courses-section.css:195 | .academy .ac-tile | box-shadow, border-color | .18s | ease |
| dist/league.css:12 | .lg-playmat.turning .lg-wheel | animation lg-turn-wheel; fill-mode both | .8s | cubic-bezier(.15,.74,.29,1) |

```css
@keyframes modalIn{from{opacity:0;transform:translateY(18px) scale(.98)}to{opacity:1;transform:none}}
@keyframes lg-turn-wheel{from{transform:rotate(0)}to{transform:rotate(var(--turn))}}
```

Keyframes: dist/styles.css:259 and dist/league.css:12. dist/league.js:74,78,135 sets --turn to 0deg before opening, then (1080 + 360 − cardIndex × 60 − 30)deg; JS reveal timeout 850ms. The reduced-motion branch reveals immediately. The scratch mask switches nine cell classes rather than using a keyframe.

### Motion guards and JS timing

| Source | Behaviour |
|---|---|
| dist/styles.css:20,304; dist/experience.css:12 | html smooth scroll; reduced motion resets html to auto. .reveal opacity 1, transform none, transition none. .btn, .journey-card, .why-card and .sx-cat transition none. experience.css sets universal scroll-behavior auto !important under reduced motion. |
| dist/courses-section.css:134–136; dist/shop-flow.css:97 | Under reduced motion .academy descendants disable transitions and animation !important. .svs descendants disable transitions and set scroll-behavior auto !important. |
| dist/league.css:11,13; dist/tool-access.css:36 | Reduced motion: .lg-wrap descendants set scroll-behavior auto !important, turning wheel animation none, .dtool-grid scroll-behavior auto. |
| dist/desk.js:32; dist/tool-access.js:63; dist/classroom-v8.js:37 | Feedback moves one visible card width plus 18px: smooth or instant when reduced. Plans: smooth or auto when reduced. Classroom stage requests smooth scrolling explicitly. Browser determines duration/easing for native smooth scrolling; no ms value authored. |
| dist/course-catalogue.js:174; dist/shop-flow.js:454,670; dist/partner-v9.js:48 | Course and shop restore/position calls request instant. Partner focus happens on requestAnimationFrame followed by nearest, auto scrolling. |
| dist/discussion.js:54–59,79 | IntersectionObserver threshold .24, branch tests isIntersecting. In view: mount an iframe with autoplay disabled for reduced motion or saveData. Out of view: remove iframe. Without IntersectionObserver: mount without autoplay. .dt-feedback is cleared after 3500ms. |
| dist/saatvik-media.js:72–115 | Native previews: ≥.6 intersection ratio; most visible eligible clip is muted and played, subject to visibility, manual state, block list, opt-out and iframe state. Guarded for no IntersectionObserver, reduced motion, data saving, slow-2g/2g/3g or downlink >0 and ≤1.5. YouTube iframe is created on click, not native preview autoplay. |
| dist/app.js:7–14 | Older toast timeout 2600ms. This script is not referenced by either current HTML entry. |
