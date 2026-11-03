# Pixel dashboard, meal plans, learning topics and CV

The home screen follows the two-column, eight-tile sketch. Each tile has a distinct SVG pixel scene and opens an existing workspace or a new Nutrition/CV workspace. Calendar, focus, tasks, progress and the original study plans remain reachable from navigation.

![Dashboard preview using starter data](pixel-world-preview.jpg)

## Nutrition

Nutrition now starts with editable meal plans instead of calorie intake. The seed contains the latest 30–31 October 2026 meals and the earlier regular recipe rotation from the owner's [shared conversation](https://chatgpt.com/share/6ae48d33-33e4-83ed-8fa5-5de4adfa6f43). Plans can be created, copied and renamed; meals and preparation notes can be edited. The source's individual meal portions are retained. Its inconsistent aggregate shopping quantities and calorie estimates are not reproduced as totals. Existing food logs stay in state and backup exports.

## Learning

Use **Learning → Add a topic** to add a name, weekly target, goal and learning materials. Custom topics are available in practice logs, milestones, focus timers, planner blocks, progress and settings. Existing topic names remain stable to preserve links to historical sessions. Reserved and duplicate names are rejected.

## CV

Upload a PDF, DOCX or UTF-8 TXT file up to 1 MB, or paste the text. PDF/DOCX extraction runs in the browser using PDF.js and Mammoth. PDFs must contain selectable text; scanned/image-only documents need pasted text. The user reviews extracted text before saving. The original file, extracted text, target role, job description and improvement notes are saved with the existing private account state. The original file can be downloaded.

Feedback is explicitly labeled as automatic text checks, not AI or recruiter assessment. It flags missing sections/contact details, generic wording, missing concrete examples and job-description terms. It does not assess visual layout, verify factual claims, or invent achievements. No model API key or external AI service is required.

## Sleep and the new study cycle

In **Wellbeing → Sleep**, enter Garmin Connect durations in hours and minutes for the date you woke up. Supply total sleep and any available stage or awake times. Light plus deep gives NREM. The journal checks the stage totals, calculates REM and NREM shares and shows awake time separately. Its adult duration reference is 7–9 hours. You can also compare against a personal target, your previous logged nights and the timing of consecutive nights. The reading guide links to Matthew Walker’s *Why We Sleep*, NIH, CDC, Garmin and AASM. Watch readings are estimates. The screenshot uses fictional test values.

![Example night in the sleep journal](sleep-preview.jpg)

The new cycle starts on **3 November 2026**. Finnish starts at week 2 and the shared GIS/Python curriculum starts at week 1. Dated activity from that day forward carries over. For accounts that used the 31 October start, both the earlier archive and the short October cycle are preserved. Sleep is grouped by wake-up date. Earlier activity and previous workbook progress are available in **Progress → Before this tracking cycle** and in full backups. The app applies the fixed dates when it opens and persists the cycle with the next successful save. Reloading the app keeps the new progress.

## Gratitude and meditation

Wellbeing now centers on **What am I grateful for today?**, with one editable gratitude entry per selected day, manual meditation logs and a persistent elapsed-time meditation timer. Finish saves whole minutes to their actual dates in the account timezone; sub-minute and stale timers are rejected. Entries can be edited/deleted, and the most recent 30 recorded days are shown. Existing mood/energy/stress and weight records remain accessible in a collapsed history and backups. Restoring a backup clears active timers to prevent fabricated elapsed time.

![Gratitude and meditation preview using empty starter data](wellbeing-preview.jpg)

## Google Calendar

Calendar has **My planner** and **Google Calendar** tabs. The Google view uses private, read-only OAuth access and a week/month agenda with a calendar selector. See [Google Calendar setup](GOOGLE_CALENDAR.md) for the one-time client-ID configuration and Google consent step. The integration is implemented but is not connected to the owner's Google account yet.

## Data and deployment

All additions use the existing validated Supabase `tracker_states.body` JSON document, owner authentication, row-level security and revision conflict handling. Missing fields receive defaults when older records/backups are read. No SQL migration or additional environment variables are required. The existing 4 MB account-document limit still applies; CV uploads are capped at 1 MB before base64 encoding to leave room for other records.

Deploy through the existing GitHub/Vercel workflow. The development-only `/demo` remains unavailable in production. The update has not been applied to live account data by these checks.

## Verification

- 48 automated tests, including old-state preservation, custom-topic integration, backup round trips, CV feedback, meditation timing, Google Calendar API behavior, sleep calculations and the study restart.
- TypeScript check and Next.js production build.
- Browser checks: tile navigation, a new learning topic and practice session, meal-plan selection and meal creation, PDF and DOCX extraction, saved CV feedback and reload persistence.
- Phone-width layout inspected at 390 px with two square tile columns and stacked wellbeing cards.
- Gratitude saving, manual meditation logging, timer reload persistence and finish/save were checked in the development preview. Google setup guidance and invalid client-ID feedback were checked; live OAuth authorization awaits owner setup.

Test records were used only in the development preview, separate from the account API.
