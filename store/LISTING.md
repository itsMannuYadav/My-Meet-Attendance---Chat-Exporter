# Store listing

Text for the Chrome Web Store and Microsoft Edge Add-ons. Nothing here has been submitted.

**Name:** My Meet Attendance & Chat Exporter

**Short description** (same as in the manifest, limit 132 characters):
Save meeting chat and attendance from Google Meet™ on your own computer, then export them as TXT and CSV.

**Category:** Productivity > Workflow & Planning. **Language:** English.

## Full description

Google Meet chat is easy to lose. This extension keeps a record of the chat and of who attended, on your own computer, and exports both.

WHAT IT DOES
• Saves chat messages with sender names and times while Meet's chat panel is open
• Records when each participant was seen to join, leave and return, and adds up the duration
• Shows it all beside the meeting in the browser's side panel
• Exports chat as TXT and attendance as CSV, during the meeting or later
• Keeps a history you can search, rename and delete

HONEST ABOUT GAPS
Attendance comes from what Meet shows in your browser. It is not Google's official attendance data. Each person is marked Observed, Estimated or Incomplete, and each file states what may be missing.

PRIVATE BY DESIGN
• Nothing is saved until you agree and start capture
• A sign stays on the Meet page while capture is on
• No server, no account, no analytics; records stay in your browser
• Delete one meeting or everything at any time

GOOD TO KNOW
• It cannot recover messages sent before you joined
• Open the chat panel so messages can be read, and the People panel in larger meetings
• Google can change the Meet page, and capture may then pause until an update
• Please tell participants that you are keeping a record

An independent product, not made or endorsed by Google. Google Meet is a trademark of Google LLC.

## Single purpose

Record the chat and attendance of the user's own Google Meet calls locally, and export them.

## Permission explanations

| Permission | Text for the form |
|---|---|
| Host `https://meet.google.com/*` | Reads chat messages and the participant list from the Meet page the user is in, after the user agrees and starts capture. This is the extension's only function. |
| `storage` | Stores the user's settings, their agreement to the data notice, and the state of the current capture. |
| `sidePanel` | Shows the dashboard with chat, attendance and exports beside the meeting. |
| `downloads` | Saves the TXT, CSV and JSON files the user exports and shows the resulting file name. |
| Remote code | None is used. |

## Data disclosures

Google's form asks what the extension *handles*, even if it never leaves the computer. Tick:

- **Personally identifiable information:** participant names
- **Personal communications:** chat messages
- **Website content:** text read from the Meet page

Do not tick health, financial, authentication, location, web history or user activity. Certify all three statements: data is not sold, not used for unrelated purposes, and not used for creditworthiness.

## Images

In `store/assets/`: five screenshots (1280 × 800), small promo tile (440 × 280), marquee (1400 × 560). The store icon is `extension/public/icons/icon-128.png`. All show invented sample data.
To renew them: `npm run graphics`.
