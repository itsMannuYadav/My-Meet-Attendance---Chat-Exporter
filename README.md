# My Meet Attendance & Chat Exporter

A browser extension for Chrome and Edge that saves Google Meet chat and attendance on your own computer and exports them as TXT and CSV, plus its website.

It reads what the Meet page shows. It uses no Google API, no server and no account. Meet's page can change at any time, and
the extension has so far been tested against a simulated Meet page, not a real call; see [PROGRESS.md](PROGRESS.md).

## Start

You need Node.js 22 or later.

```
npm install
npm run build:extension
```

**Load it in Chrome:** open `chrome://extensions`, turn on Developer mode, choose *Load unpacked*, select `extension/dist/chrome`.
**In Edge:** the same at `edge://extensions` with `extension/dist/edge`. Refresh Meet tabs that were already open.

**Website:** `npm run dev:website`, then open the address it prints.

## Commands

| Command | Does |
|---|---|
| `npm run build` | Builds the extension with its packages, then the website |
| `npm run build:extension` | `extension/dist/chrome` and `extension/dist/edge` |
| `npm run package` | The same, plus ZIP files for the stores |
| `npm run build:website` | `website/dist`, ready for any static host. Needs `npm run package` first, because the site offers the ZIP files. Set `SITE_URL` to add the sitemap and social previews |
| `npm run dev:website` | Website with live reload |
| `npm test` | Unit tests |
| `npm run test:e2e` | The built extension in a real Chromium with a simulated Meet page |
| `npm run check:website` | Links, layout at four widths, menu, tabs, reduced motion |
| `npm run typecheck` | Types in both projects |
| `npm run graphics` | Renews screenshots, store images and website images |

Browser tests need Playwright's Chromium: `npx playwright install chromium`.
To run them in Edge, set `MY_MEET_BROWSER` to the path of `msedge.exe` and `MY_MEET_PACKAGE` to `dist/edge`.

## Where things are

```
extension/src/content      reads the Meet page (all selectors in dom-adapter.ts)
extension/src/background   service worker: saves records, tracks tabs
extension/src/shared       attendance rules, times, names
extension/src/exports      TXT, CSV, JSON
extension/src/database     IndexedDB and settings
extension/src/ui           dashboard, popup, onboarding, settings
website/                   website; address and contact in src/site.config.ts
store/                     listing text and images
docs/                      research, architecture, user guide, manual tests
```

## Documents

[User guide](docs/USER_GUIDE.md), [architecture](docs/ARCHITECTURE.md), [what is possible and what is not](docs/FEATURE_FEASIBILITY.md), [research](docs/TECHNICAL_RESEARCH.md),
[manual testing](docs/MANUAL_TESTING.md), [privacy policy](PRIVACY_POLICY.md), [data retention](DATA_RETENTION.md), [security](SECURITY.md), [publishing](PUBLISHING_CHECKLIST.md), [progress](PROGRESS.md).

Not made or endorsed by Google. Google Meet is a trademark of Google LLC.
