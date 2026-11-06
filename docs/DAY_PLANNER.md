# Plan my day

Open **Calendar → Plan my day** and choose a date. Existing tasks due on that date appear automatically. Add a chore with its duration, priority, location and estimated incoming travel time. Use a fixed start for appointments, or choose a preferred time of day for flexible chores. Quick capture accepts one task per line, optionally ending in a duration such as `Laundry 30 min`.

Set your available hours, starting location, transition buffer and break preferences. **Preview my day** arranges the tasks around manual calendar blocks and any currently loaded Google events. Higher priorities come first when they fit; equal-priority tasks at the same location are grouped when possible. Travel is added when the location changes. Breaks go between flexible tasks; long tasks are not split. Tasks that do not fit remain visible in **Not scheduled**.

Review the result and choose **Save timetable to calendar**. Generated task, travel, break and buffer blocks appear in Calendar, Today and Plan & review. Saving again replaces only the generated blocks for that date, including edits to those blocks. Manual blocks remain intact. Fixed-time conflicts prevent saving, and changed task inputs require a fresh preview.

Task completion is shared across Calendar, Today, Plan & review and Tasks & notes. Move a chore to a different date through its due date in Tasks & notes, then preview and save the new day. Account data and JSON backups include chore details and saved day preferences; older backups receive defaults without changing their existing tasks.

## Google Calendar

The existing read-only connection and OAuth scopes are unchanged. Connect or refresh Google before previewing to protect the selected calendar's loaded events. Busy all-day events reserve the whole day; events marked free do not. Times follow the Dung Life timezone. The planner does not create or edit Google events, and it cannot consider events it has not loaded.

Google event payloads are not added to saved account data. Only a change-detection hash and whether Google was loaded are stored with the plan. Notion export includes the visible busy-event titles when Google is loaded.

## AI planning with Groq

Follow [GROQ_SETUP.md](GROQ_SETUP.md) to enable the optional AI feature. It uses a server-only `GROQ_API_KEY` and your existing Dung Life owner sign-in; no database migration is needed. The device-only demo cannot call AI.

Add your chores first, including durations, fixed appointments and manual travel estimates. Enter a preference such as “Study physics before lunch; do groceries in the afternoon” in **Instructions for the listed tasks**, then choose **Plan with AI**. AI suggests an order for flexible tasks and interprets time constraints. The scheduling engine checks those suggestions against available hours, fixed appointments, existing blocks, loaded Google events, travel, breaks and each task's preferred part of day. The engine may adjust the suggested order to fit available gaps. Tasks that cannot fit remain unscheduled; AI does not guarantee a mathematically optimal plan.

Review the explanation, interpreted time windows, warnings and timetable before **Save timetable to calendar**. Changing tasks, instructions or calendar availability invalidates the preview. The app does not automatically save an AI response. Provider errors show an explicitly labelled rules-based fallback preview; that preview does not apply AI instructions.

Each request supports up to 20 unfinished tasks, 100 busy intervals and 1,000 instruction characters, with additional request-size limits. AI cannot create chores from the instruction box, edit fixed times, change durations or travel estimates, split tasks or enforce dependencies. Requests such as “leave the evening free” are interpreted as flexible tasks finishing before 17:00; fixed appointments remain in place. Inspect the displayed constraints and edit individual tasks for more precise requirements.

Only the instructions, unfinished task names, priorities, planning details (excluding notes), day preferences and anonymous busy time ranges are sent to Groq. Google event titles and locations, task notes, completed-task names and the rest of the account are excluded. Saved plans and JSON backups include the AI explanation and constraints, but not the raw instruction text or API key. Calendar busy data is still represented by a change-detection hash in the saved plan.

The backend validates the response and requires every flexible task ID exactly once. It uses one Groq request, a 20-second provider timeout, a bounded output and a best-effort 30-second cooldown per owner per server instance. The cooldown is not a durable account-wide spending cap; Groq controls the account's actual quota. Keep your Groq account on its Free plan to use its free allowance. Check current account limits in the Groq Console.

## Notion export

**Export for Notion** downloads a Markdown timetable with task checkboxes and unscheduled items. Import the file into Notion. This is a manual export; installing Notion in ChatGPT does not connect the website to Notion or enable automatic synchronization.

Direct Notion synchronization is not implemented. The AI integration does not change the manual export workflow.

## Verification

Run `npm run verify` for the full test suite, TypeScript checks and production build. Planner tests cover travel, fixed-time conflicts, priorities, windows, overflow, breaks, completed tasks, timezone and all-day events, backup compatibility, completion synchronization and preservation of manual blocks. AI tests use a mocked provider to verify authentication gates, private-data filtering, request limits, stale previews, invalid responses, quota errors and scheduling constraints. They do not test live model quality or account access. Browser QA uses the development-only `/demo` route; real Groq requests, Google OAuth and Supabase synchronization require the configured deployment.
