# MASTER PRODUCT DEVELOPMENT PROMPT
# My Meet Attendance & Chat Exporter

You are acting as a Senior Full-Stack Engineer, Browser Extension Architect, UI/UX Designer, Product Manager, QA Engineer and Security Engineer.

Your responsibility is to design and develop a production-quality browser extension and its accompanying marketing website.

Do not create a basic demonstration, prototype, or visually attractive but non-functional interface. Build a genuinely working product with reliable data capture, excellent user experience, proper error handling and maintainable architecture.

---

# 1. PRODUCT IDENTITY

**Product Name:** My Meet Attendance & Chat Exporter

**Product Category:** Browser Extension / Productivity / Education Technology

**Tagline:** Every message. Every participant. One organised meeting record.

**Primary Platform:** Google Chrome

**Secondary Platform:** Microsoft Edge

**Target Users:**
- School teachers
- Coaching institutes
- Online tutors
- Educational institutions
- Webinar organisers
- Trainers
- Online meeting hosts
- Students and professionals who need meeting records

**Primary Website:** Create a dedicated, responsive marketing website. Keep the domain configurable.

The product belongs to the My product ecosystem. Maintain a professional, consistent identity throughout the extension, website, documentation and store assets.

Do not use Google's logo or imitate its official branding. Google Meet may be referenced descriptively for compatibility.

# 2. FIRST TASK: RESEARCH BEFORE CODING

Before implementing anything, perform a proper technical investigation.

The current date of this project specification is December 2026. Verify all platform capabilities against the latest available official documentation at the time you execute this project.

Use official documentation as the primary source.

Investigate:

1. Google Meet REST API.
2. Google Meet participant resources.
3. Google Meet participant session resources.
4. Google Workspace Events API.
5. Google Meet transcript and artifact availability.
6. Chrome Manifest V3.
7. Chrome content scripts and service workers.
8. Chrome Side Panel API.
9. Chrome Storage API and IndexedDB.
10. Chrome Downloads API.
11. Microsoft Edge extension compatibility.
12. Chrome Web Store user data and privacy policies.

Official documentation:

- https://developers.google.com/workspace/meet/api/guides/overview
- https://developers.google.com/workspace/meet/api/guides/participants
- https://developers.google.com/workspace/meet/api/guides/events-overview
- https://developers.google.com/workspace/meet/api/reference/rest/v2
- https://developer.chrome.com/docs/extensions/develop/
- https://developer.chrome.com/docs/extensions/reference/api/sidePanel
- https://developer.chrome.com/docs/webstore/program-policies/

IMPORTANT:

Do not assume that Google provides a public API for ordinary Meet chat messages.

Do not assume that every Google account can retrieve official attendance reports.

Do not promise complete chat recovery after the messages disappear from the Meet interface.

Do not bypass Google's access restrictions, authentication, or security mechanisms.

Before coding, create:

- TECHNICAL_RESEARCH.md
- FEATURE_FEASIBILITY.md
- ARCHITECTURE.md
- IMPLEMENTATION_PLAN.md

Document which features are officially supported, which require permissions, and which are best-effort browser-interface integrations.

If a feature is technically impossible under current permissions, explain it and implement the best legitimate alternative.

Do not spend the entire project writing documentation. Once the research is complete, proceed with development.

# 3. CORE PRODUCT OBJECTIVE

The primary objective is to help users maintain organised records of Google Meet sessions.

There are two main modules:

A. Chat Recorder
B. Meeting Attendance Recorder

Both modules must work independently.

The user should be able to:

- Start recording/capturing a meeting session.
- Capture messages continuously while the extension is active.
- See participant names wherever they are available.
- Maintain attendance records.
- See the current capture status.
- Download chat history in TXT format.
- Download attendance records in CSV format.
- Copy chat history.
- Copy attendance information.
- Export data during a meeting.
- Export the final data after a meeting.
- Recover previously saved sessions after closing the meeting tab or browser, subject to available saved data.

# 4. EXTENSION TECHNICAL ARCHITECTURE

Use:

- TypeScript
- Chrome Manifest V3
- React
- Vite
- A lightweight, maintainable component architecture
- Modern CSS or Tailwind CSS
- IndexedDB for meeting records
- Chrome Storage API for preferences and lightweight state
- Chrome Downloads API for file downloads
- Chrome Side Panel API where supported

Use a suitable icon library such as Lucide.

Keep the code modular.

Suggested structure:

extension/
  manifest.json
  src/
    background/
      service-worker.ts
    content/
      meet-detector.ts
      chat-observer.ts
      participant-observer.ts
      dom-adapter.ts
    sidepanel/
      components/
      pages/
      hooks/
      styles/
    popup/
    options/
    database/
      indexeddb.ts
      repositories/
    exports/
      txt-exporter.ts
      csv-exporter.ts
    shared/
      types.ts
      constants.ts
      messages.ts
      utilities/

website/
  src/
    components/
    sections/
    pages/
    assets/
    styles/

Do not put the entire application in one JavaScript or TypeScript file.

Use strict TypeScript wherever practical.

Avoid unnecessary dependencies.

# 5. FEATURE A: CHAT RECORDER

This is one of the most important features.

## 5.1 Automatic Meet detection

When a user opens:

https://meet.google.com/*

The extension should recognise that the user is on a Google Meet page.

Display an appropriate status:

- Meet detected
- Waiting for meeting
- Meeting active
- Capture active
- Capture paused
- Meeting ended
- Capture error

Do not start capturing without user awareness and affirmative consent.

Provide a clear Start Capture action.

## 5.2 Chat message capture

Implement a robust DOM-based observer for messages displayed in the Google Meet chat interface.

Use MutationObserver and a modular DOM adapter.

Important requirements:

- Observe newly rendered chat messages.
- Avoid duplicate messages.
- Capture messages when the chat interface is opened.
- Handle chat panel reopening.
- Handle dynamic DOM changes.
- Handle virtualised chat lists where possible.
- Preserve messages already captured even when they disappear from the visible interface.
- Handle messages containing Unicode and emojis.
- Handle Hindi and English messages.
- Handle multiline messages.
- Preserve the original message text.
- Record message timestamps when available.
- Store the capture timestamp when an original timestamp is unavailable.
- Identify the sender whenever possible.

Never invent missing names or timestamps.

## 5.3 Sender identification

The sender must be identified using the actual sender information rendered by Google Meet.

For each message, store:

- Sender display name
- Message text
- Original timestamp, if available
- Capture timestamp
- Meeting ID or session ID
- Message sequence number
- Capture source
- Identification confidence

Do not use a generic label such as "You" as the permanent identity when the actual account name is available.

When a message is shown as "You", resolve it using the authenticated participant identity or the currently available Meet UI information.

If identification cannot be resolved, use:

"Unknown sender"

Do not guess.

Allow the user to correct a sender's display name manually.

Manual corrections should not alter the original captured data.

## 5.4 Chat capture limitations

The implementation must explicitly handle these cases:

- The extension starts after messages have already been sent.
- The chat panel is closed.
- The Meet interface changes.
- Older messages are not rendered.
- The browser tab is refreshed.
- The extension is disabled.
- The browser crashes.
- A meeting ends unexpectedly.

Never claim that historical messages have been captured when they were never observed.

If the extension starts halfway through a meeting, show:

"Capture started after the meeting began. Earlier messages may be unavailable."

If the DOM structure changes, show a useful error and preserve previously collected messages.

Do not attempt to bypass Google Meet restrictions or force-load unavailable messages.

# 6. FEATURE B: ATTENDANCE RECORDER

This feature is equally important.

The objective is to produce a participant attendance report.

## 6.1 Preferred attendance source: Official Google Meet API

Investigate whether the authenticated user can legitimately access:

- Conference records
- Participants
- Participant sessions
- Display names
- Participant start timestamps
- Participant end timestamps

Implement OAuth only if the necessary API access, scopes, verification requirements and user authorisation are available.

Do not assume that an API call will work simply because the endpoint exists.

Use minimum necessary OAuth scopes.

Respect Google's API policies, including its restrictions on performance tracking and user evaluation.

If official API access is unavailable, do not block the extension.

Use the browser-based fallback.

## 6.2 Fallback attendance collection

Implement best-effort attendance observation through the Meet interface.

Capture participant information from legitimately visible interface elements.

Where possible, observe:

- Participant list changes
- Participant names
- Join notifications
- Leave notifications
- Participant count changes
- Available participant identifiers

Use a participant event timeline.

IMPORTANT:

A participant list snapshot alone cannot establish an individual's actual join time.

Do not treat the time at which someone first appears in a snapshot as a verified join time.

Do not assume that a participant has left merely because they are no longer visible in a virtualised participant list.

Use the strongest available evidence for each event.

If exact join/leave information is unavailable, mark it as:

- Estimated
- Incomplete
- Unavailable

Never fabricate attendance information.

## 6.3 Attendance calculation

For every participant, maintain:

- Participant name
- Participant identifier, if available
- First observed/joined time
- Last observed/left time
- Total attendance duration
- Number of join sessions, when known
- Individual session start/end times
- Data source
- Confidence status

Support participants who:

- Join late.
- Leave early.
- Rejoin after leaving.
- Join multiple times.
- Disconnect unexpectedly.
- Use anonymous identities.
- Join from a mobile device.
- Appear under a changed display name.

Calculate duration correctly.

For example:

Session 1: 09:00–09:35
Session 2: 09:45–10:00

Total attendance: 50 minutes.

Do not calculate duration from the total meeting duration.

Use proper timezone-aware timestamps internally.

Show local time to the user.

Handle overnight meetings and browser clock changes sensibly.

# 7. MEETING SESSION MANAGEMENT

Every meeting should have its own permanent local record.

Suggested meeting object:

- Unique internal ID
- Meet URL
- Meeting code, if available
- Meeting title, if available
- Host identity, if available
- Start time
- End time
- Duration
- Chat records
- Attendance records
- Capture status
- Data completeness status
- Export history

Create a session automatically when the user starts capture.

Do not combine different meetings into one record.

If the same meeting code is reused on another day, create a new session.

Provide a meeting history page.

The user should be able to open an old meeting and access its chats and attendance records.

# 8. FEATURE C: EXPORT SYSTEM

Export quality is extremely important.

The exported files should be readable, professional and suitable for administrative record keeping.

## 8.1 TXT chat export

Filename format:

MyMeet_Chat_YYYY-MM-DD_HH-mm.txt

Example:

MY MEET ATTENDANCE & CHAT EXPORTER
Meeting: [Meeting title or code]
Date: [Date]
Started: [Time]
Ended: [Time]
Total duration: [Duration]
Messages captured: [Count]

----------------------------------------

09:02:15 | Rahul Sharma
Good morning sir.

09:03:21 | Priya Singh
Sir, could you explain question number 4?

09:04:10 | Teacher
Yes, let me explain.

----------------------------------------

END OF CHAT RECORD

Requirements:

- Chronological ordering.
- Readable timestamps.
- Actual sender names where available.
- No duplicated messages.
- Proper Unicode support.
- Hindi and English support.
- Preserve original message content.
- Include a capture completeness disclaimer where necessary.

## 8.2 CSV attendance export

Filename format:

MyMeet_Attendance_YYYY-MM-DD.csv

Columns:

Meeting ID
Meeting Title
Participant Name
Participant Identifier
First Join Time
Last Leave Time
Total Duration Minutes
Number Of Sessions
Session Details
Attendance Source
Confidence
Record Status

If multiple sessions are available, preserve their individual start and end times.

CSV must:

- Open correctly in Microsoft Excel.
- Support UTF-8.
- Handle commas and quotation marks in names.
- Handle newlines safely.
- Prevent spreadsheet formula injection.
- Use consistent date and time formatting.

## 8.3 Export controls

Provide:

- Download Chat TXT
- Download Attendance CSV
- Copy Chat
- Copy Attendance
- Download Both
- Export Selected Meeting

Allow downloads during an active meeting.

When exporting during an active meeting, show:

"Live meeting data — this report may change as new information is captured."

Do not silently overwrite previous files.

# 9. FEATURE D: LIVE MEETING DASHBOARD

Build a polished dashboard in the extension Side Panel.

The dashboard should provide:

Top section:

- Product logo
- Product name
- Connection status
- Current meeting title
- Capture status

Summary cards:

- Total participants observed
- Messages captured
- Meeting duration
- Capture completeness

Main navigation:

1. Overview
2. Live Chats
3. Attendance
4. Meeting History
5. Settings

## Overview

Display:

- Meeting information
- Live capture indicator
- Participant count
- Message count
- Session duration
- Last captured message time

## Live Chats

Display a chronological message timeline.

Each message should have:

- Sender name
- Timestamp
- Message content

Provide:

- Search messages
- Filter by sender
- Copy individual message
- Copy all messages
- Export TXT

Do not truncate the actual stored message content.

## Attendance

Display an organised participant table.

Columns:

- Participant
- First joined
- Last left
- Duration
- Sessions
- Data confidence

Provide:

- Search participants
- Sort by name
- Sort by duration
- Export CSV

Clearly distinguish verified from estimated records.

## Meeting History

Display previously captured meetings.

Each meeting card should show:

- Meeting title
- Date
- Duration
- Participants observed
- Messages captured
- Capture completeness

Provide search, sorting and filters.

Opening a meeting should show its full saved record.

# 10. USER EXPERIENCE AND VISUAL DESIGN

This section is extremely important.

I do not want an ordinary extension interface.

I want a premium, polished, professional product that feels like a modern SaaS application.

Design inspiration:

- Google Meet's simplicity
- Google's clean interface principles
- Linear's information hierarchy
- Notion's usability
- Modern productivity dashboards

Do not copy another product's interface.

## Visual identity

Use a Google Meet-inspired colour palette:

Primary blue: #1A73E8
Dark text: #202124
Secondary text: #5F6368
Light background: #F8FAFD
White cards: #FFFFFF
Success green: #188038
Warning amber: #F9AB00
Error red: #D93025

Use colours consistently.

Use rounded cards, subtle shadows, excellent spacing and clear typography.

Avoid:

- Excessive gradients.
- Too many colours.
- Overly large headings.
- Cluttered layouts.
- Unnecessary animations.
- Excessive borders.
- Tiny unreadable text.
- Generic AI-generated dashboard appearance.

## Extension panel layout

Make the side panel responsive to the available width.

Recommended width: approximately 360–420px where the browser permits.

Use:

- Clear navigation.
- Consistent icons.
- Compact information cards.
- Readable tables.
- Proper empty states.
- Loading skeletons.
- Helpful tooltips.
- Accessible buttons.
- Clear confirmation dialogs.

## Interactions

Every interactive element must work.

Do not create buttons that merely look functional.

Add:

- Toast notifications.
- Confirmation dialogs.
- Loading indicators.
- Error messages.
- Success messages.
- Empty states.
- Keyboard accessibility.
- Appropriate hover and focus states.

Use animations sparingly.

# 11. FEATURE E: POPUP AND ONBOARDING

Create a useful extension popup.

When clicked, the user should see:

If Meet is open:
- Meeting detected
- Open dashboard
- Start capture
- Pause capture

If Meet is not open:
- No active meeting detected
- Open Google Meet

Include a small settings access point.

Create a first-time onboarding experience explaining:

1. How to open Google Meet.
2. How to start capture.
3. How chat recording works.
4. How attendance collection works.
5. What information may be unavailable.
6. How to export files.
7. How data is stored.

Require affirmative consent before capturing meeting data.

# 12. FEATURE F: SETTINGS

Create a complete settings page.

Settings:

- Automatic Meet detection.
- Ask before starting capture.
- Default export timezone.
- Timestamp format.
- Save meeting history.
- Retention period.
- Clear individual meeting records.
- Delete all local records.
- Export all meeting data.
- Privacy information.
- About the product.
- Version information.

Provide a clear privacy notice.

Do not collect unnecessary personal information.

# 13. PRIVACY AND SECURITY

This is a critical product requirement.

Meeting chats and participant attendance can contain personal information.

Implement:

- Local-first storage.
- No hidden data collection.
- No unauthorised transmission.
- No unnecessary external analytics.
- No unnecessary tracking.
- No credential collection.
- No password collection.
- No remote JavaScript execution.
- Secure handling of OAuth tokens if OAuth is implemented.
- Minimum permissions.
- Proper data deletion.
- Clear privacy disclosures.

The extension must explicitly tell users that captured messages and attendance information are being stored.

The extension should not secretly monitor meetings.

Do not transmit meeting data to a backend by default.

If cloud synchronisation is introduced in the future, make it a separate, opt-in feature with a clear explanation of data processing.

Create:

PRIVACY_POLICY.md
SECURITY.md
DATA_RETENTION.md

Ensure that the actual extension behaviour matches the privacy policy.

# 14. FEATURE G: MARKETING WEBSITE

Build a complete, responsive landing website for:

My Meet Attendance & Chat Exporter

The website should be visually impressive, modern, trustworthy and conversion-focused.

It should feel like a premium SaaS product.

Suggested sections:

## A. Navigation

- Logo
- Features
- How It Works
- Privacy
- FAQ
- Download Extension

Use a clean sticky navigation bar.

## B. Hero Section

Headline:

"Your Google Meet Conversations. Never Lost Again."

Subheading:

"Capture meeting chats, organise participant attendance and export your meeting records — all from one simple browser extension."

Primary CTA:

"Get the Extension"

Secondary CTA:

"Explore Features"

Show an attractive product mockup of the extension dashboard.

Do not use a fake screenshot of Google Meet or claim unsupported integrations.

## C. Problem Section

Explain the challenges:

- Important messages disappear from limited visible chat history.
- Teachers miss student questions.
- Meeting records are difficult to organise.
- Attendance information may not be readily available.
- Manual record keeping takes time.

## D. Features Section

Create attractive feature cards:

1. Chat Capture
2. Participant Records
3. Attendance Duration
4. TXT Export
5. CSV Export
6. Meeting History
7. Live Dashboard
8. Local Data Storage

Only describe functionality that actually exists.

## E. How It Works

Step 1: Install the extension.

Step 2: Join Google Meet.

Step 3: Start capturing.

Step 4: Review chat and attendance records.

Step 5: Export your files.

## F. Product Preview

Show high-quality mockups of:

- Extension dashboard.
- Chat timeline.
- Attendance table.
- Export interface.

These must visually match the real product.

## G. Privacy Section

Headline:

"Your Meeting Data. Your Control."

Explain local storage, user consent, data deletion and limitations honestly.

## H. FAQ

Include:

- Does it work with free Google accounts?
- Can I export Google Meet chats?
- Does it automatically capture messages?
- Can I see who attended?
- Can I calculate participant duration?
- Does it work on Microsoft Edge?
- Where is my meeting data stored?
- Can I export files after the meeting?
- Can I recover messages sent before installing the extension?
- Does it require a Google Workspace subscription?

Answers must be technically accurate.

## I. Footer

Include:

- Product name
- Features
- Documentation
- Privacy Policy
- Terms of Service
- Contact
- Copyright information

Use configurable contact information. Do not invent an email address.

# 15. MOTION GRAPHICS AND WEBSITE ANIMATIONS

The website must have tasteful animations.

Use Framer Motion or another lightweight animation solution if appropriate.

Include:

- Smooth hero entrance.
- Subtle floating product mockup.
- Scroll reveal for sections.
- Smooth hover effects.
- Animated feature cards.
- Subtle background movement.
- Responsive mobile transitions.
- Micro-interactions on CTA buttons.

Avoid heavy animation that affects performance.

Respect prefers-reduced-motion.

The website must load quickly and work well on mobile devices.

# 16. SEO AND DISCOVERABILITY

Optimise the website for relevant searches.

Suggested keywords:

- Google Meet chat exporter
- Google Meet chat history extension
- Google Meet attendance tracker
- Google Meet participant list
- Google Meet attendance CSV
- Google Meet chat TXT export
- Meeting attendance extension
- Google Meet teacher tools

Implement:

- Proper title tags.
- Meta descriptions.
- Open Graph metadata.
- Sitemap.
- Robots.txt.
- Semantic HTML.
- Descriptive headings.
- Structured data where appropriate.
- Fast loading.
- Accessible content.

Do not keyword-stuff the website.

# 17. BROWSER COMPATIBILITY

Primary target: Google Chrome.

Secondary target: Microsoft Edge.

Use Manifest V3.

Avoid browser-specific code wherever possible.

Keep browser API access behind small adapter modules if necessary.

Prepare separate build configurations if Chrome and Edge require different packaging.

Do not claim Firefox compatibility unless separately tested.

# 18. ERROR HANDLING AND RELIABILITY

Implement robust handling for:

- Meet page unavailable.
- Unsupported Meet interface.
- Missing chat panel.
- Missing participant information.
- Duplicate events.
- Extension service worker suspension.
- Browser refresh.
- Browser restart.
- IndexedDB failure.
- Storage quota errors.
- Download failure.
- OAuth cancellation.
- API rate limits.
- Network failure.
- Unexpected meeting termination.

Previously captured records must not be lost merely because an export fails.

Use periodic persistence and safe database transactions.

Avoid relying on an always-running background timer.

# 19. TESTING REQUIREMENTS

Create unit tests and integration tests.

Test:

- Message parsing.
- Duplicate prevention.
- Sender identification.
- Timestamp conversion.
- Attendance duration calculation.
- Multiple join sessions.
- CSV escaping.
- TXT formatting.
- IndexedDB persistence.
- Meeting separation.
- Data recovery.
- Error handling.

Create realistic mock meeting data.

Do not use fabricated data as actual production meeting records.

If practical, implement a test harness that simulates Meet DOM changes without requiring a real meeting.

Document manual testing steps for:

- Two-person meetings.
- Large meetings.
- Chat messages sent rapidly.
- Chat panel closed and reopened.
- Participants joining late.
- Participants leaving and rejoining.
- Browser refresh.
- Meeting ending unexpectedly.

Do not mark a feature as tested unless it has actually been tested.

# 20. PERFORMANCE

The extension must be lightweight.

Requirements:

- Avoid excessive DOM scanning.
- Use MutationObserver efficiently.
- Avoid duplicate observers.
- Clean up observers when appropriate.
- Batch database writes where safe.
- Avoid unnecessary React re-renders.
- Use pagination or virtualisation for large meeting histories.
- Keep the website optimised.
- Avoid unnecessary dependencies.

# 21. STORE PREPARATION

Prepare publishing assets for:

Chrome Web Store and Microsoft Edge Add-ons.

Create:

- Extension icons in required sizes.
- Promotional graphics.
- Screenshots.
- Short description.
- Full description.
- Permission explanations.
- Privacy disclosures.
- Support documentation.

Request only the permissions actually required by implemented functionality.

Do not claim approval or publish automatically.

Create a PUBLISHING_CHECKLIST.md.

# 22. DEVELOPMENT WORKFLOW

Work in the following order:

PHASE 1: Research and architecture.

PHASE 2: Project setup and extension skeleton.

PHASE 3: Meet detection and session management.

PHASE 4: Chat observer and reliable message storage.

PHASE 5: Attendance observer and official API feasibility/integration.

PHASE 6: TXT and CSV export.

PHASE 7: Extension dashboard and popup.

PHASE 8: Settings and privacy controls.

PHASE 9: Marketing website.

PHASE 10: Testing, optimisation and documentation.

Do not build a beautiful website while the actual extension is non-functional.

Prioritise the core capture and export functionality.

After each phase:

- Run relevant tests.
- Check TypeScript errors.
- Fix build errors.
- Review the UI.
- Update the implementation checklist.

Maintain:

PROGRESS.md

Clearly document completed, incomplete and blocked functionality.

# 23. IMPORTANT PRODUCT RULES

1. Never hallucinate Google APIs.
2. Never invent participant information.
3. Never invent missing timestamps.
4. Never promise 100% chat recovery.
5. Never silently collect meeting information.
6. Never transmit meeting data without consent.
7. Never create non-functional UI controls.
8. Never use fake analytics or fake testimonials.
9. Never leave core functionality as TODO placeholders.
10. Never compromise the user's existing project files.
11. Never use remote executable code.
12. Never request unnecessary browser permissions.
13. Never claim that estimated attendance is verified attendance.
14. Never use the Google logo as the product logo.
15. Never hide technical limitations from users.

# 24. FINAL ACCEPTANCE CRITERIA

The product is ready for its first release only when:

[ ] Extension builds successfully.

[ ] Extension can be loaded unpacked in Chrome.

[ ] Meet detection works.

[ ] User can explicitly start and stop capture.

[ ] Chat messages are captured when observable.

[ ] Sender names are resolved correctly where possible.

[ ] Duplicate messages are prevented.

[ ] Messages persist after refreshing the page.

[ ] Attendance records are collected using supported sources.

[ ] Estimated records are clearly labelled.

[ ] Participant duration is calculated correctly where sufficient data exists.

[ ] TXT export works.

[ ] CSV export works.

[ ] Copy functionality works.

[ ] Meeting history works.

[ ] Settings work.

[ ] Privacy controls work.

[ ] Website is responsive.

[ ] Website animations work.

[ ] All website links work.

[ ] No major console errors.

[ ] No TypeScript build errors.

[ ] No fake functionality.

[ ] Documentation is complete.

[ ] Store publishing checklist is complete.

# 25. YOUR FIRST RESPONSE AND EXECUTION INSTRUCTIONS

First, inspect the current working directory.

If it contains an existing project, understand its architecture before changing anything.

If it is empty, initialise the project using the recommended architecture.

Then present:

1. Technical feasibility findings.
2. Proposed architecture.
3. Important API limitations.
4. Development phases.

After presenting the short plan, immediately begin implementing Phase 1 and continue through the development phases.

Do not stop after generating a plan.

Do not ask unnecessary questions. Use sensible defaults.

If an essential Google API credential or configuration is unavailable, build the remaining functionality and document exactly what configuration is required.

At the end, provide:

- What has been built.
- What works.
- What requires additional Google API access.
- How to run the extension.
- How to load it into Chrome.
- How to run the website.
- How to test it.
- Remaining limitations.

Your goal is to deliver a genuinely useful, reliable, polished and maintainable product.

Build My Meet Attendance & Chat Exporter as a real product, not just a demonstration.
