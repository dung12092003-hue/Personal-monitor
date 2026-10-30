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

## Data and deployment

All additions use the existing validated Supabase `tracker_states.body` JSON document, owner authentication, row-level security and revision conflict handling. Missing fields receive defaults when older records/backups are read. No SQL migration or additional environment variables are required. The existing 4 MB account-document limit still applies; CV uploads are capped at 1 MB before base64 encoding to leave room for other records.

Deploy through the existing GitHub/Vercel workflow. The development-only `/demo` remains unavailable in production. The update has not been applied to live account data by these checks.

## Verification

- 36 automated tests, including old-state preservation, custom-topic integration, backup round trips and CV feedback.
- TypeScript check and Next.js production build.
- Browser checks: tile navigation, a new learning topic and practice session, meal-plan selection and meal creation, PDF and DOCX extraction, saved CV feedback and reload persistence.
- Phone-width layout inspected at 390 px with two square tile columns.

Test records were used only in the development preview, separate from the account API.
