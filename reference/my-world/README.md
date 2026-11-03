# My World reference app

A branch-only working prototype for personalizing the tracker. Open `/my-world/demo` for the single-device demo or `/my-world` for separate accounts. The reference does not read the owner's tracker table, initialize the owner's study plan, or use the owner's account allowlist.

![A fictional profile with four chosen tiles and a custom agenda](dashboard.jpg)

## Run the demo

Check out the reference branch, then run these commands from the repository root with Node 22.13 or later.

```sh
git switch reference/my-world-app
npm ci
npm run dev
```

Open [the local demo](http://localhost:3000/my-world/demo), enter a name, pick tiles and create a world. Browser storage holds one demo workspace on this origin. Use a separate browser profile to try another demo person. Use account mode to test actual multi-user isolation.

Try creating a guitar path, adding a second week, moving it to the start, then logging 15 minutes. Add a Tuesday meal and use **Only on** to swap one occurrence. Use **From … onward** to change the baseline. Earlier dates keep their original schedules. Later explicitly dated revisions and other one-day exceptions stay in place. Logged practice keeps its subject, week and activity text when a path changes.

## Optional account-mode pilot

1. Create a separate Supabase pilot project, enable email/password authentication, and apply [schema.sql](schema.sql) manually in that project.
2. Set these variables for the reference build in an environment file or preview configuration:

   ```dotenv
   NEXT_PUBLIC_MY_WORLD_SUPABASE_URL=https://YOUR-PILOT-PROJECT.supabase.co
   NEXT_PUBLIC_MY_WORLD_SUPABASE_KEY=YOUR_PILOT_PUBLISHABLE_KEY
   ```

3. In Supabase Auth URL configuration allow the pilot's exact `/my-world` return URL and set an appropriate site URL. Restart the local server or rebuild that preview after changing public variables.
4. Visit `/my-world`, create an account, confirm the email if required, and sign in. Use two separate browser profiles to verify the accounts independently. Each of them starts with a blank set of content.
5. Calendar is optional. Enable its tile, then follow **Connection setup** at the pilot origin. Use a pilot Google Web OAuth client with that exact authorized JavaScript origin. The existing calendar connection supports read-only events and retains access for the current page session. Client IDs can be saved per profile. No provider secrets belong in the browser.

The table, write function, auth storage key and environment names belong to this reference. The database enforces per-user reads and revision-checked writes. A stale edit displays a reload action. The account database is never configured implicitly from the owner's existing Supabase variables. Email delivery and real Google consent require separately configured provider accounts.

## File guide

| Location | Purpose |
| --- | --- |
| `app/my-world/reference-app.tsx` | Demo and account entry points, sign-in and save handling |
| `app/my-world/world-home.tsx` | Onboarding, tile order, Today, combined calendar and optional wellbeing fields |
| `app/my-world/world-learning.tsx` | Editable subjects, study weeks, activities, materials and practice history |
| `app/my-world/world-routines.tsx` | Habit and meal editors, portions, weekday schedules, pauses and exceptions |
| `reference/my-world/model.ts` | Profile validation, study scheduling and effective-dated changes |
| `tests/my-world-reference.test.mjs` | Fresh profiles, study history, scheduling boundaries and PostgreSQL isolation |

The web manifest launches into the reference app on supported mobile home screens. Account mode needs a network connection. Before a public pilot, test account recovery, a consent-based owner-data import, account export/deletion, and installation on real phones. The original tracker and its backups are separate from this reference.

Run `npm run verify` for all tests, type checking and the production build.
