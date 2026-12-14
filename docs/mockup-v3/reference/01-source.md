# 01 · Source and build

| Identity | Value |
|---|---|
| Site | Saatvik Vaidya — Ayurveda Professional Platform |
| Published URL | https://saatvik-vaidya-platform.brahm-ayurved.chatgpt.site |
| Current | v10 · `33d8ced6f55eedcda2884e74342f2bdad249c601` |
| Parent | v9 · `d5c4bd2fa544ef3879853504cc5807f33038ac3f` |
| Tracked tree | 432 files · 11,307,368 bytes |
| Text | 107 UTF-8 files, including both runtime HTML files, all scripts, stylesheets, SVG, subtitle tracks, migrations, tests and project documents |
| Non-text | 310 raster images, six MP4s and nine PDFs. One additional image is a text SVG. |
| Build | 373 public asset records. 76 tests passed. The validation script checked the compiled Worker against local files, range responses, page aliases and anonymous Live queries. |

## Directory contract

| Archive path | Contents |
|---|---|
| `source/` | Tracked v10 source, original paths and file contents. This is the project root. The two files starting with a dot at the top level or under a dot folder are included. |
| `source/dist/` | Editable frontend. It is tracked, not a throwaway build directory. |
| `source/live-server/` | Request routing, APIs, gated workspace script, demo fixtures, commerce data and tests. |
| `source/drizzle/` | Ten SQL migrations; not a database snapshot. |
| `source/scripts/` | Build, preview, validation, media utilities, tests and catalogue checks. |
| `source/FINAL-LAYOUT.html` | Previous in-repository reference document at v10, not a live page. |
| `source/DEVELOPER-HANDOFF.md` | The source repository's own setup, binding and operation notes, preserved unedited. |
| `generated/dist/server/index.js` | Full local v10 build output with packed assets and server code. Generated from the recorded commit, not a download of a deployed process. |
| `generated/dist/.openai/hosting.json` | Build copy of the tracked manifest. |
| `reference/01-source-full.txt` | Every tracked text file, in path order, with byte count and SHA-256 headers. Source bytes are not formatted or shortened. The separator following each file is not part of that file. |
| `reference/01-files.json` and `01-files.tsv` | Path, type, asset URL path, MIME, bytes, image or movie dimensions, video duration in seconds, PDF page count, SHA-256 and zero-based byte offset into the text dump. Blank fields do not apply. |
| `reference/01-source.sha256` | SHA-256 for every file under `source/`. |
| `reference/04-v9-to-v10.patch` | Exact forward Git patch, with full blob IDs. `04-file-diff.tsv` records added and removed lines. |
| `SHA256SUMS` | SHA-256 of every ZIP member other than the checksum file itself. |
| `index.html` | This offline reference. All visible code is escaped text; no application or Worker code runs here. |

## Run the actual mockup

Node.js v24.24.0 was used for this export. The project has no declared npm dependencies or Next.js or Tailwind configuration. Run from the extracted ZIP directory:

```sh
cd source
npm test
npm run build
npm run validate
npm run dev -- --host 127.0.0.1 --port 5173
```

Open `http://127.0.0.1:5173/` while the dev server is running. Opening an HTML file directly does not supply origin-relative assets, aliases or API responses. For a read-only integrity check before building, run `sha256sum -c SHA256SUMS` at the archive root on a system with sha256sum.

The hosting manifest names D1 binding `DB` and R2 binding `COURSE_MEDIA`. The local preview is not the hosted database. This export excludes Git history, live database rows, external account sessions, deployment secrets, remote-only assets, third-party streams and private course bucket contents. It contains the server-side price list, assessment data and demo account verification code. Share privately with the developer; the source archive is not the public static web root.
