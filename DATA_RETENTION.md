# Data retention

What is stored, for how long, and what removes it.

| Data | Where | Kept until |
|---|---|---|
| Meetings, messages, participants, timeline, corrections | IndexedDB `my-meet`, in the browser profile | You delete them, the retention period passes, or the extension is removed |
| Settings, date of agreement | `chrome.storage.local` | Changed, withdrawn, or the extension is removed |
| State of open Meet tabs | `chrome.storage.session` | The tab or browser closes |
| Exported TXT, CSV and JSON | Your downloads folder | You delete them; the extension cannot |
| Text you copied | The clipboard | Replaced by your next copy |

## Rules

- **Default:** records are kept until you delete them.
- **Retention period** (Settings, 7 / 30 / 90 / 365 days): counted from the last activity in a finished meeting. It is applied when the browser starts, when the
  extension is updated, and when you change the setting. There is no background timer, so in a browser that is never closed a record can outlive its period until the next start.
- **Meeting history off:** finished meetings are removed when the next capture starts or the browser starts. The meeting just finished stays available until then, so it can be exported.
- **Delete one meeting** removes its messages, participants, timeline and corrections together, in one transaction.
- **Delete all records** also stops any running capture, so nothing is written back. Settings and agreement stay.
- **Withdraw agreement** blocks new captures. Existing records stay until deleted.
- **Removing the extension** deletes both stores. This is done by the browser.

Deletion removes the records from the browser's database. It does not overwrite the disk, so forensic recovery cannot be ruled out. Backups of the browser profile may contain older copies.
