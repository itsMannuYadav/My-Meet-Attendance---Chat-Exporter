# Implementation plan

| Phase | Output | Check |
|---|---|---|
| 1 Research | This folder | Sources listed |
| 2 Skeleton | Workspaces, manifest, database | Type check, repository tests |
| 3 Detection, sessions | `meet-detector`, service worker | End-to-end on the simulated Meet page |
| 4 Chat | `dom-adapter`, `chat-observer` | Unit + end-to-end |
| 5 Attendance | `attendance-tracker`, `participant-observer` | Unit + end-to-end |
| 6 Export | `txt-exporter`, `csv-exporter` | Unit, real downloads |
| 7–8 UI | Side panel, popup, onboarding, settings | End-to-end + screenshots |
| 9 Website | Prerendered static site | Link check, responsive check |
| 10 Release | Tests, store assets, docs | `PUBLISHING_CHECKLIST.md` |

Current state is tracked in [PROGRESS.md](../PROGRESS.md).
