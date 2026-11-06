# Plan my day

Open **Calendar → Plan my day** and choose a date. Existing tasks due on that date appear automatically. Add a chore with its duration, priority, location and estimated incoming travel time. Use a fixed start for appointments, or choose a preferred time of day for flexible chores. Quick capture accepts one task per line, optionally ending in a duration such as `Laundry 30 min`.

Set your available hours, starting location, transition buffer and break preferences. **Preview my day** arranges the tasks around manual calendar blocks and any currently loaded Google events. Higher priorities come first when they fit; equal-priority tasks at the same location are grouped when possible. Travel is added when the location changes. Breaks go between flexible tasks; long tasks are not split. Tasks that do not fit remain visible in **Not scheduled**.

Review the result and choose **Save timetable to calendar**. Generated task, travel, break and buffer blocks appear in Calendar, Today and Plan & review. Saving again replaces only the generated blocks for that date, including edits to those blocks. Manual blocks remain intact. Fixed-time conflicts prevent saving, and changed task inputs require a fresh preview.

Task completion is shared across Calendar, Today, Plan & review and Tasks & notes. Move a chore to a different date through its due date in Tasks & notes, then preview and save the new day. Account data and JSON backups include chore details and saved day preferences; older backups receive defaults without changing their existing tasks.

## Google Calendar

The existing read-only connection and OAuth scopes are unchanged. Connect or refresh Google before previewing to protect the selected calendar's loaded events. Busy all-day events reserve the whole day; events marked free do not. Times follow the Dung Life timezone. The planner does not create or edit Google events, and it cannot consider events it has not loaded.

Google event payloads are not added to saved account data. Only a change-detection hash and whether Google was loaded are stored with the plan. Notion export includes the visible busy-event titles when Google is loaded.

## Notion and AI

**Export for Notion** downloads a Markdown timetable with task checkboxes and unscheduled items. Import the file into Notion. This is a manual export; installing Notion in ChatGPT does not connect the website to Notion or enable automatic synchronization.

This version uses scheduling rules, not an AI API. It needs no new environment variables, paid API access or database migration. AI interpretation of natural-language requests and direct Notion synchronization are not implemented.

## Verification

Run `npm run verify` for the full test suite, TypeScript checks and production build. Planner tests cover travel, fixed-time conflicts, priorities, windows, overflow, breaks, completed tasks, timezone and all-day events, backup compatibility, completion synchronization and preservation of manual blocks. Browser QA uses the development-only `/demo` route; real Google OAuth and Supabase account synchronization require the configured deployment.
