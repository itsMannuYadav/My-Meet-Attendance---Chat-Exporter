# Architecture

```
 meet.google.com tab                      extension origin
┌──────────────────────────┐   batches   ┌──────────────────────┐
│ content script           │ ──────────▶ │ service worker       │
│  dom-adapter  (selectors)│ ◀────────── │  owns capture state  │
│  chat-observer           │    ack      │  writes IndexedDB    │
│  participant-observer    │             └─────────┬────────────┘
│  capture-controller      │                       │ BroadcastChannel
│  indicator (on-page pill)│             ┌─────────▼────────────┐
└──────────────────────────┘             │ side panel · popup   │
                                         │ options · onboarding │
                                         └──────────────────────┘
```

## Rules

1. **All knowledge of Meet's markup is in `content/dom-adapter.ts`.** When Meet changes, that is the file to fix.
2. **Record logic is pure.** `shared/attendance-tracker.ts`, `shared/attendance.ts`, `shared/chat-record.ts` and
   `exports/*` touch no browser API and are unit tested.
3. **Nothing important lives only in the service worker.** Tab state is in `storage.session`, records in IndexedDB.
4. **At-least-once delivery, idempotent writes.** The content script keeps a batch until it is acknowledged; messages are
   keyed by `[sessionId, key]`, so a retry cannot duplicate them.
5. **Original data is immutable.** Name corrections are a separate store applied on display and export.

## Database `my-meet` (v1)

| Store | Key | Contents |
|---|---|---|
| `sessions` | `id` | One capture of one meeting |
| `messages` | `[sessionId, key]` | Original text, sender, both timestamps, sequence, confidence |
| `participants` | `[sessionId, key]` | Names, ids and presence intervals with evidence |
| `events` | auto | Join/leave/pause timeline |
| `corrections` | `[sessionId, target]` | Manual sender names |

## Session lifetime

- Start capture → new session. The **same code within 10 minutes** of an interruption or of leaving continues that
  session; stopping it by hand, or a longer gap, always produces a new one.
- Refresh → capture resumes by itself, the gap is noted, and the unobserved time is **not** counted as attendance.
- Browser crash → at next start the session is marked *Interrupted*, ending at its last saved activity.

## Presence evidence

A person who disappears is recorded as having left only when Meet announced it, or when the rendered list was
**complete** (as many people as Meet's own participant count) and they were missing for several seconds. Otherwise the
record simply stops at "last seen" and is labelled Incomplete.

## Clock

Timestamps are a wall-clock base plus a monotonic counter, so changing the computer's clock mid-meeting does not distort
durations. A long jump (sleep) is recorded as an interruption.
