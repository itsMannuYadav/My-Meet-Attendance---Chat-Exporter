## Your first capture

1. Click the My Meet icon in the toolbar and choose **Set up**. Read what is saved, then agree. Nothing can be captured before this.
2. Join a call at `meet.google.com`. If a Meet tab was already open when you installed the extension, refresh it once.
3. Choose **Start capture** on the card that appears on the Meet page, or in the toolbar popup.
4. Open Meet's **chat panel**. Meet only puts messages on the page while the panel is open.
5. In larger meetings, also open the **People panel** now and then so more participants can be seen.

A small sign stays on the Meet page while capture is on. It shows the counts and lets you pause.

## The dashboard

Choose **Open** on the sign, or **Open dashboard** in the popup. The dashboard opens beside the meeting.

- **Overview** shows the counts, who was there and when, what may be missing, and the export buttons.
- **Live chats** lists messages as they arrive. Search them, filter by sender, or copy them. Click a sender's name to correct it.
- **Attendance** lists each person's join time, leave time, duration and number of sessions.
- **History** holds finished meetings. Open, export or delete them there.
- **Settings** covers automatic start, time zone, time format, how long records are kept, and deletion.

## Exported files

| File | Contents |
|---|---|
| `MyMeet_Chat_2026-12-21_09-00.txt` | Meeting details, any known gaps, then every captured message with time and sender |
| `MyMeet_Attendance_2026-12-21.csv` | One row per participant: join, leave, minutes, sessions, source and confidence |
| JSON, from Settings | Everything stored, for a backup of your own |

You can export during the meeting. The file then says that the meeting was still live. If a file with the same name exists, the browser adds a number and keeps both.

The CSV opens in Excel, Google Sheets and LibreOffice. Hindi and other scripts are stored as UTF-8.

## How reliable the attendance times are

The extension watches the page. It does not receive attendance data from Google, so each person's record carries a label:

- **Observed:** the extension saw the person join, and saw them leave or saw them still there at the end.
- **Estimated:** at least one time is a limit. For example, someone already in the call when capture started is shown as "by 09:00".
- **Incomplete:** capture was interrupted, or the person dropped out of view. The duration is a minimum, shown as "≥ 27 min".

In the timeline bars, a hatched end marks a time that is only approximate.

## What it cannot do

- Recover messages sent before you joined. Meet does not show them to you either.
- Save messages while the chat panel has never been opened.
- Tell apart two people with the same name if Meet gives no other clue. It may show them as separate entries or need your correction.
- See everyone in a large call all the time. Meet draws only part of a long list, and the extension never treats "not drawn" as "left".
- Work in the Google Meet phone app, or in a browser that is not Chrome or Edge.

## If something goes wrong

**The popup says "No active meeting detected".** Refresh the Meet tab. Browsers do not add a new extension to tabs that were already open.

**No messages appear.** Open the chat panel in Meet. If messages are visible there but not in the dashboard after 20 seconds, the dashboard will say the layout was
not recognised. Google may have changed the page; look for an extension update.

**"Capture error" is shown.** Saving failed, usually because storage is full. Keep the Meet tab open, delete old meetings under History, and capture carries on
with what it was holding.

**You refreshed the page or the browser crashed.** Everything saved up to that moment is kept. After a refresh, capture resumes by itself. After a crash, join again and start capture; within ten minutes it continues the same record.
The gap is stated in the record.

**A name is wrong, or says "You" or "Unknown sender".** Click the name to correct it. The original is kept as well. Google Meet leaves your name off your own messages; if it cannot be found elsewhere on the page they say "You", and one correction covers all of them in that meeting.

**"The extension was updated".** Refresh the Meet tab to load the new version.

## Removing your data

Delete a single meeting under History, or everything under Settings. Removing the extension from the browser deletes all of its records. Files you have exported stay where you saved them.
