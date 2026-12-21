# Technical research

Checked against the live official documentation on **21 December 2026**. Statements marked _community_ come from
open-source projects, not from Google, and can stop being true without notice.

## Summary

| Question | Answer |
|---|---|
| Is there a public API for in-meeting chat messages? | **No.** No Meet REST v2 resource exposes them. |
| Is there an official API for attendance? | **Yes, with conditions.** `conferenceRecords.participants` and `participantSessions`, behind OAuth. |
| Can this extension use that API today? | **No.** It needs a Google Cloud OAuth client and a *sensitive* scope that Google has to verify. See below. |
| Can a page-reading extension record chat? | **Best effort.** Only messages Meet renders while the extension is capturing. |

## 1–5. Google Meet REST API, Workspace Events, artifacts

- **Resources (v2):** `spaces`, `conferenceRecords`, and under a record `participants`, `participantSessions`,
  `recordings`, `transcripts`, `transcripts.entries`, `smartNotes`. None of them contains chat messages.
- **Participant:** `earliestStartTime`, `latestEndTime` (null while active), and exactly one of `signedinUser`
  (`user`, `displayName`), `anonymousUser` (`displayName`), `phoneUser` (partly redacted number).
- **Participant session:** `startTime`, `endTime`. Every join from every device is a new session.
- **Who may read:** a meeting space owner *or participant*, using user authentication. The pages read do **not** say
  whether consumer (non-Workspace) accounts are covered, so this project does not claim either way.
- **Retention:** a conference record is deleted 30 days after the conference ends.
- **Scopes:** `meetings.space.readonly` and `meetings.space.created` are **sensitive**; `drive.readonly` and
  `drive.meet.readonly` are **restricted**. Sensitive scopes need Google's OAuth verification before public use.
- **Policy:** Google states that the API "isn't intended for performance tracking or user evaluation within your domain".
  An attendance feature built on it needs a deliberate policy review first.
- **Workspace Events:** `participant.v2.joined` and `.left` exist, delivered through Google Cloud **Pub/Sub**. That needs a
  server, which conflicts with the local-only design.
- **Quotas:** 6,000 reads/min per project, 600 per user. HTTP 429 when exceeded.
- **Transcripts, recordings, smart notes:** must be switched on before the meeting ends. They are not chat.
- **Google's own attendance report** is limited to certain paid Workspace editions; Google's help pages list Business Plus,
  Enterprise Standard/Plus, Education Plus and Essentials editions among them.

## 6–10. Chrome extension platform

- **Side Panel:** `sidePanel` permission, Chrome 114+. `sidePanel.open()` needs Chrome **116+** and a user gesture.
- **Service worker:** stopped after 30 s idle, so no state may live only in memory and no feature may rely on a
  background timer. State goes to `chrome.storage.session` and IndexedDB.
- **Content scripts:** cannot reach the extension's IndexedDB; records travel by message to the service worker, which
  acknowledges only after the transaction commits.
- **Storage:** `storage.local` 10 MB, `storage.session` 10 MB in memory. Meeting records live in IndexedDB.
- **Downloads:** `conflictAction: "uniquify"` adds a counter, so files are never overwritten.

## 11. Microsoft Edge

`chrome.sidePanel` is supported and Chrome manifests are code-compatible. `update_url` must be absent, and Microsoft asks
that "Chrome" is not used in the listing name or description. A separate `dist/edge` package is built.

## 12. Chrome Web Store policy

Prominent disclosure plus affirmative consent before collecting user data; a privacy policy; Limited Use; the narrowest
permissions; no remotely hosted code; no implied endorsement by Google.

## Meet page structure (_community_, unofficial)

Anchors used, preferring data attributes over obfuscated class names:

| Purpose | Anchor |
|---|---|
| Chat list | `[jsname="xySENc"]`, `aria-live` region |
| Message | `[data-message-id]` that is not a button (a Pin button can carry the same id) |
| Message text | `[jsname="dTKtvb"]` |
| Group / time | `[jsname="Ypafjf"]` / `[jsname="biJjHb"]`; the sender's name is the time's sibling |
| Own messages | the group has a time but **no name** |
| Participant | `[data-participant-id]` on People rows and video tiles |
| Own name | `[data-self-name]` |
| In a call | the `call_end` icon ligature, which does not depend on the interface language |

Sources: [openclaw #191071](https://github.com/openclaw/openclaw/pull/191071),
[vexa #1860](https://github.com/Vexa-ai/vexa/pull/1860),
[fivesight #22](https://github.com/azrialahmad/fivesight/pull/22),
[agentos-extensions #396](https://github.com/framerslab/agentos-extensions/pull/396),
[Meet-Attendance-Tracker](https://github.com/SahinurDEV/Meet-Attendance-Tracker). Used for facts about the page; no code was copied.

## Official sources

- https://developers.google.com/workspace/meet/api/guides/overview
- https://developers.google.com/workspace/meet/api/guides/participants
- https://developers.google.com/workspace/meet/api/guides/artifacts
- https://developers.google.com/workspace/meet/api/guides/limits
- https://developers.google.com/workspace/meet/api/guides/authenticate-authorize
- https://developers.google.com/workspace/events/guides/events-meet
- https://developer.chrome.com/docs/extensions/reference/api/sidePanel
- https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle
- https://developer.chrome.com/docs/extensions/reference/api/storage
- https://developer.chrome.com/docs/extensions/reference/api/downloads
- https://developer.chrome.com/docs/webstore/program-policies/policies
- https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/port-chrome-extension
- https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/sidebar
- https://support.google.com/meet/answer/10090454
