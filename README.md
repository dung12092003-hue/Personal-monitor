# Dung Life OS

A personal workspace for learning, habits, planning, movement, wellbeing and money.
The existing dark navy interface and Finnish/GIS study-plan data are retained.

## Start here

1. Read [DEPLOY.md](DEPLOY.md) to set up **Vercel + Supabase**.
2. Open the deployed website and sign in with your owner account.
3. If you have activity in the previous tracker, use **Learning & growth → Progress → Backup & restore** to restore its JSON export.
4. Use **Today** for a compact view of practice, habits and tasks; **Planner** for your calendar, tasks and weekly review.
5. Use **Progress** for learning targets and habit trends. Expand its history or backup sections when needed; related sections stay visible within five workspaces: Today, Planner, Learning & growth, Health, and Money.

GitHub stores the source. Vercel runs the website. Supabase handles sign-in and your account's data.
This version runs with standard Next.js and does not require Cloudflare or ChatGPT sign-in.

## What you can use

Your workspace has five places, with related sections visible together:

| Workspace | What belongs here |
| --- | --- |
| Today | Quick check-ins and a summary of your progress. |
| Planner | One calendar, tasks and notes, time blocks, day priorities and weekly review. |
| Learning & growth | Progress, study plans and skills, focus timer, and career. |
| Health | A shared overview of habits, sleep and wellbeing, movement, and nutrition. |
| Money | Transactions, budgets and savings goals. |

Detailed capabilities:

| Area | Behavior |
| --- | --- |
| Today | Recent practice, scheduled habit consistency, current milestones, a daily practice chart, and quick habit/task completion. Log practice only when you need to. |
| Planner | One shared week/month calendar with tasks, editable time blocks, day capacity, Google events, daily task arrangement and a review of the selected week. |
| Focus | A persistent timer, a planned duration, distraction marks and a reflection. Actual completed minutes go to practice history. |
| Learning | The original 24-week Finnish scope (with longer optional scopes), 52-week GIS plan, Python/spatial-analysis practice, vocabulary review, projects and evidence. |
| Habits | Cues, tiny actions, optional standard versions, rewards and identity. Tiny and standard completions each count once. Habit reduction retains lapse history. |
| Planner → Tasks & notes | Dynamic month/week views, planned blocks, imported study-plan dates, tasks, training, practice and notes. |
| Planner → Schedule → Arrange my tasks | Arrange chores around existing blocks and loaded Google events, with manual travel times, priorities, fixed appointments, buffers, breaks, optional Groq AI suggestions and Notion Markdown export. |
| Training & food / Wellbeing | Food and protein, training time/RPE, optional body measurements, mood, energy and stress. No new measurements are invented. |
| Finance | EUR income/expenses, categories, a separate expense budget for each month and manually updated savings goals. |
| Progress | Rolling practice and consistency summaries, learning targets, an interactive habit heatmap, and expandable history, study plans, calculations and backup tools. |

[docs/MODULE_MAP.md](docs/MODULE_MAP.md) explains the modules and their measurements.
[docs/DAY_PLANNER.md](docs/DAY_PLANNER.md) explains daily chore planning and its current limits.
[docs/GROQ_SETUP.md](docs/GROQ_SETUP.md) walks through enabling free-tier AI planning with a server-only Groq key in Vercel.

## Local development

Use Node.js **22.13 or newer**.

```sh
npm ci
npm test
npm run typecheck
npm run build
npm run dev
```

Copy `.env.example` to `.env.local` and supply your own Supabase settings.
Open the local URL printed by the development server.

Without Supabase settings, the app displays a setup screen. During development only,
`/demo` provides an explicitly labelled device-only preview with separate browser storage.
It never calls the account API or simulates a signed-in account. The route returns 404 in production.

`npm start` serves a production build. You can also run the same Next.js app on your own Node.js server;
see the final section of the deployment guide.

## Data and migration

The original `data/study-plans.json` is retained byte for byte, including **46 imported Finnish checkmarks**.
Your previous hosted database is not part of the source ZIP. Export its activity before changing deployments,
then restore that JSON in this version.

Older schema-1 exports acquire empty planning/finance modules without dropping their original records.
Restore validates the full document, shows its record counts and requires a replacement checkbox.
A copy of the current document is downloaded before replacement; running timers in an imported backup are stopped.

Each account document uses a revision number. Supabase saves it atomically, rejecting a stale device's write.
Refresh the saved document before retrying a change after a conflict. Failed saves retain the last successful state.
Sign-in sessions refresh through the Next.js proxy. Signing out, clearing browser data or an Auth session policy can still require sign-in.

## Verification

The test suite checks imported-plan integrity, progress and time-zone calculations, timer boundaries,
backups, exact cents arithmetic, planning conflicts and capacity. It also runs the actual database migration
in an isolated PostgreSQL engine to check row isolation, signed-out access and stale-write rejection.

Production build and TypeScript checks run locally. Browser QA uses the development-only preview.
Real Supabase sign-in and deployed cross-device synchronization require your own configured project.

## Source housekeeping

Unused template UI components and the old Vinext/Cloudflare, D1, connector and installer scaffolding were removed.
No active tracker screen depended on those components. Generated build output and dependencies are excluded.
`npm run source:zip` produces a source archive in `artifacts/` (requires Python 3).


## Everyday Studio design

The full interface uses a shared warm-paper and forest-green system, with accessible dialogs, command search, mobile drawers, save notifications, and animated totals. See [the design system and library map](docs/DESIGN_SYSTEM.md) for source attribution and component usage. Includes components from [Rare UI](https://rareui.com), [Beautiful UI](https://www.beautifului.dev/), [Magic UI](https://magicui.design/), [shadcn/ui](https://ui.shadcn.com/) and a [Kokonut UI pattern featured on 21st.dev](https://21st.dev/community/kokonutd).
