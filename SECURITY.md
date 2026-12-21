# Security

## Design

- **Few permissions.** `storage`, `sidePanel`, `downloads`, and one site: `https://meet.google.com/*`. No `tabs`, `scripting`, `identity`, `cookies`, `webRequest` or access to all sites.
- **No network.** The code contains no request of its own, and the page policy allows connections only to the extension itself (`connect-src 'self'`).
- **No remote code.** Everything runs from the package: `script-src 'self'`, no `eval`, no CDN. The build is not obfuscated beyond normal minifying.
- **No credentials.** The extension has no sign-in and never reads passwords, cookies or tokens.
- **Meet's page is treated as untrusted.** Names and messages are read as text and shown as text; nothing captured is inserted as HTML. The sign on the Meet page sits in a shadow root.
- **Messages** to the service worker are accepted only from the extension's own pages and content script.
- **Spreadsheet formulas.** In CSV files and copied tables, text that starts with `=`, `+`, `-`, `@` or their full-width forms gets a leading apostrophe, so a participant's name cannot run as a formula.
- **File names** are built from the date and time only, never from meeting titles.

## Known limits

- Records are not encrypted by the extension. Anyone with access to the browser profile or the computer account can read them. Use a screen lock and disk encryption.
- A participant can choose any display name in Meet. The extension records what is shown and cannot confirm identity.
- Another extension with access to `meet.google.com` can read or change that page, and so what is captured.

## Dependencies

The shipped code includes React, `idb`, Lucide icons and the Figtree font. Everything else is used only for building and testing. Versions are pinned in `package-lock.json`; run `npm audit` before each release.

## Reporting a problem

Set a contact in `website/src/site.config.ts` before publishing; the website then shows it. Until then, tell the person who gave you the extension. Please leave out real meeting data.
