# Feature feasibility

**Supported** = documented browser API. **Best effort** = reads Meet's page, which Google can change at any time.
**Not built** = needs something this project does not have.

| Feature | Status | Notes |
|---|---|---|
| Detect a Meet tab | Supported | Content script on `meet.google.com` only |
| Detect in-call / left | Best effort | Hang-up icon, independent of language |
| Capture chat messages | Best effort | The chat panel must be opened; Meet does not render messages otherwise |
| Messages sent before you joined | **Impossible** | Meet does not show them, so they cannot be read |
| Sender names | Best effort | Read from the message header; otherwise "Unknown sender". Your own messages carry no name, so it is taken from your tile, your account label or by ruling out everyone else; otherwise "You" |
| Message time | Best effort | Meet shows minutes only; seconds come from the capture time when the two agree |
| Join / leave times | Best effort | Every boundary stores the evidence behind it |
| Large meetings | Partial | Meet renders only part of the list. Absence there is never treated as leaving |
| "Verified" attendance | **Not built** | Requires the Meet REST API. The extension never uses the word for its own records |
| Local records, history, recovery | Supported | IndexedDB |
| TXT / CSV / JSON export | Supported | Downloads API |
| Chrome and Edge | Supported | One code base, two packages |
| Firefox | Not claimed | Different side-panel API; untested |

## What the official attendance source would need

1. A Google Cloud project with the Meet REST API enabled.
2. An OAuth consent screen and a client of type *Chrome Extension*, bound to the published extension ID.
3. The `meetings.space.readonly` scope, and Google's **sensitive-scope verification**.
4. A policy review of Google's "not intended for performance tracking or user evaluation" note.
5. The `identity` permission and `https://meet.googleapis.com/*` host access, added only at that point.

`shared/attendance.ts` calculates durations from plain start/end intervals and does not care where they came from, so API
sessions could be fed into it unchanged. No dormant OAuth code or unused permission ships in this version.

## Confidence labels

| Label | Meaning |
|---|---|
| **Observed** | Every join was witnessed, and every departure was witnessed or the person was still there when capture ended |
| **Estimated** | At least one time is a bound, for example "already present when capture started" |
| **Incomplete** | Capture was interrupted, or the person dropped out of view, so the duration is a minimum |
