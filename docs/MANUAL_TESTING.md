# Manual testing

The automated tests use a simulated Meet page. **These checks need real Google Meet calls and none of them has been done yet.** Do them before publishing and after any report that capture stopped.
Write the date, browser version and result next to each one.

You need two Google accounts, in two browser profiles or on two devices. Use made-up names and messages, and tell anyone else who joins.

## Setup

1. Run `npm install` and `npm run build`, then load `extension/dist/chrome` as an unpacked extension.
2. Agree to the notice on the page that opens.

## Checks

| # | Do this | Expect | Date and result |
|---|---|---|---|
| 1 | **Two people.** Join, start capture, open chat, send messages both ways | Both appear with the right sender and time; your own show your name | |
| 2 | Open the People panel | Both people under Attendance, host marked if Meet marks it | |
| 3 | **Rapid messages.** Send 20 quickly, including identical ones | All 20, in order, none doubled | |
| 4 | Hindi text, emoji, links, several lines | Same text in the dashboard and the TXT file | |
| 5 | Edit a sent message, if Meet offers it | Original kept, edit listed below it | |
| 6 | **Close the chat panel,** receive three messages, open it again | The three appear once the panel is open; nothing doubled | |
| 7 | **Late joiner.** Second person joins after five minutes | Join time within a few seconds, "Observed" | |
| 8 | **Leave and rejoin** after two minutes | One person, two sessions, the gap not counted | |
| 9 | Start capture when the other person is already there | "by" time and "Estimated" | |
| 10 | **Refresh** the Meet tab, rejoin | Same meeting continues, records intact, gap stated | |
| 11 | **Unexpected end.** Close the tab during capture, reopen the browser | Record under History, ended at the last saved moment | |
| 12 | Host ends the call for everyone | Record closes within a few seconds | |
| 13 | Pause, send a message, resume | Note what happens to that message: Meet may still show it when capture resumes | |
| 14 | **Large meeting,** 20 or more people | Count matches Meet's when the People panel is open and scrolled; otherwise "What may be missing" says so. No false leaves while scrolling | |
| 15 | Two hours of capture | Meet stays responsive; check the tab in the browser's task manager | |
| 16 | Share your screen, use companion mode, pin people | No duplicate people and no false leaves | |
| 17 | Meet in another language | Capture still works; note anything unread | |
| 18 | Phone or dial-in participant | Appears under the name Meet shows | |
| 19 | Open the CSV in Excel and Google Sheets | Columns line up, Hindi readable, times recognised | |
| 20 | Dashboard in the docked side panel, narrow and wide | Nothing cut off | |
| 21 | Repeat 1, 8, 10 and 19 in **Microsoft Edge** with `dist/edge` | Same results | |

## If capture has stopped working

All knowledge of Meet's page is in `extension/src/content/dom-adapter.ts`. Compare its selectors with the live page, correct them there, copy the new structure into
`extension/tests/fixtures/mock-meet.js`, then run the automated tests again.
