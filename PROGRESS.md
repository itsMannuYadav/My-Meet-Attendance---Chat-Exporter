# Progress

Last updated 21 December 2026, version 1.0.0.

## State

The extension and website are built and pass their automated tests. **The extension has not been used in a real Google Meet call.** The page reader was written from public
information about Meet's page and tested against a simulated page, so the first real call is the most important remaining test.

## Checked, and how

| What | How | Result |
|---|---|---|
| Message reading, duplicates, senders, times, attendance rules, exports, storage, failed saves, end of call | 64 unit tests | Pass |
| The built extension: agreement, start, pause, stop, chat, attendance, TXT and CSV files on disk, copy, refresh, stopped service worker, browser restart, history, renaming, corrections, deletion, settings | 9 tests in real Chromium with a simulated Meet page | Pass |
| The same 9 tests with the Edge package | Real Microsoft Edge 159, simulated Meet page | Pass |
| Website links, four screen widths, menu, tabs, FAQ, reduced motion, no JavaScript, console errors, no requests to other sites | `npm run check:website` | Pass |
| Types; known vulnerabilities in packages | `npm run typecheck`; `npm audit` | None found |

Browser tests open the dashboard page in a tab. They fail on any console error.

## Not checked

- Any real Google Meet call, with any account type, language or meeting size
- The dashboard docked in the side panel
- Branded Google Chrome. It does not let test tools load extensions; loading by hand is the normal route
- Opening the CSV in Excel or Google Sheets by hand
- Memory and speed over a long or very large call
- Website in Safari or Firefox, and on a physical phone

[docs/MANUAL_TESTING.md](docs/MANUAL_TESTING.md) has the steps.

## Not built

- **Attendance from Google's official Meet API.** It needs a Google Cloud project, an OAuth client tied to the published extension ID, and Google's verification for a sensitive
  scope. The steps are in [docs/FEATURE_FEASIBILITY.md](docs/FEATURE_FEASIBILITY.md). Until then no record is called "verified".
- **Chat from an official API.** Google offers none for in-call messages.
- Firefox.

## Waiting for a decision

- Product name next to Google's trademark, contact address, website address, copyright name: see [PUBLISHING_CHECKLIST.md](PUBLISHING_CHECKLIST.md)
- Store accounts and submission
