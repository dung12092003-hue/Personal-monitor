# Publish Dung Life OS with Vercel and Supabase

You will use the same website address on your PC, iPhone 12 and 11-inch iPad.
You sign in once in each browser or Home Screen app; the session refreshes automatically while it remains valid.

## 1. Put the upgrade on your main branch

Open the pull request supplied with this update. Review the changed files, then merge it into `main`.
The upgrade branch is `life-os-upgrade` in your `dung12092003-hue/Personal-monitor` repository.

Before replacing an existing hosted tracker, open that tracker and choose **Progress → Export my data**.
Keep the JSON file. Your meals, training and other live account activity are stored in its database, not in a source ZIP.

## 2. Create the Supabase project

1. Open [Supabase](https://supabase.com/dashboard) and create a new project for Life OS.
2. Choose an EU region available in your account and keep the database password in your password manager.
3. Wait until the project is ready.
4. Open the project's **SQL Editor**, create a query and paste the complete contents of
   [supabase/migrations/202610200001_tracker.sql](supabase/migrations/202610200001_tracker.sql).
5. Run the query. It creates the tracker table, row policies and revision-checked save function.

Use this project for this tracker. The supplied migration operates on `public.tracker_states`;
if a different application already uses that table name, create a separate Supabase project.

## 3. Create your owner sign-in

1. In Supabase, open **Authentication → Users**.
2. Use the user-creation control to create an email/password account for yourself.
   Confirm the account using the dashboard's confirmation option.
3. In **Authentication → Sign In / Providers** (or the general Auth configuration),
   keep Email/password sign-in enabled and disable **Allow new users to sign up**.
4. Use that same email for `OWNER_EMAIL` in the next step.

The website has an owner sign-in form and no public registration form.
Your password stays in Supabase Authentication; it is not a source-code setting.

## 4. Find your two public Supabase settings

In your project's **Connect** dialog or API settings, copy:

| Setting to copy | Vercel environment variable |
| --- | --- |
| Project URL, such as `https://your-project.supabase.co` | `NEXT_PUBLIC_SUPABASE_URL` |
| Publishable API key | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| Your owner account's email | `OWNER_EMAIL` |

Use the publishable key. The application needs no service-role/secret key or database password in Vercel.

## 5. Import the repository into Vercel

1. Open [Vercel](https://vercel.com/new) and sign in.
2. Import **`dung12092003-hue/Personal-monitor`** from GitHub.
3. If it is missing, use the GitHub repository-access control in the import screen to grant Vercel access to this repository.
4. Set **Framework Preset: Next.js** and leave **Root Directory** at the repository root.
5. Use a supported Node.js version **22.13+** (22.x or 24.x).
6. Add the three environment variables from the table above for your production deployment.
   Add them to Preview as well if you want Vercel preview deployments to connect to the same account database.
7. Keep the install/build settings automatic, or use **`npm ci`** and **`npm run build`**.
8. Click **Deploy**.

The build generates its own output; you do not upload a `.next` or `dist` directory.
If you add or change environment variables after deployment, redeploy so the public variables enter the browser build.

## 6. Set your website address in Supabase

1. Copy the HTTPS production URL shown by Vercel.
2. In Supabase **Authentication → URL Configuration**, set the Site URL to that address.
3. Open the address and sign in with your owner email/password.

This app uses email/password sign-in and needs no OAuth callback route.
Use the same stable production URL on all devices.

If Vercel displays a separate Vercel sign-in wall before your app, review the project's Deployment Protection settings.
Your Life OS sign-in and per-user database policies are provided by the application itself.

## 7. Restore your previous tracker data

1. In the new website, open **Progress**.
2. Choose **Choose backup** and select your earlier JSON export.
3. Review the counts of habits, practice, food, training, transactions and blocks.
4. Tick **Replace my current account data with this backup**.
5. Select **Restore reviewed backup**.

A backup of the new site's current document downloads first. Restoring replaces rather than merges.
Study checkmarks, vocabulary review, notes, skill evidence and logs are retained.
A running timer from the old backup is stopped so time spent storing the backup cannot become practice.

The 46 original workbook checkmarks are already included when creating a fresh account.
Live activity saved after that workbook import still needs your exported backup.

## 8. Use it on your iPhone and iPad

1. Open the production website in **Safari**.
2. Tap **Share → Add to Home Screen**. If your iOS version offers it, enable **Open as Web App**.
3. Name it **Life OS** and tap **Add**.
4. Open the new icon and sign in if that app/browser has not signed in yet.
5. Repeat on your iPad. On PC, bookmark the same address.

The site includes Home Screen icons, a web manifest, safe-area spacing and a mobile navigation drawer.
It requires a connection for account data and saves. The development preview's local storage is separate from your account.

## 9. Confirm your first real save

1. In Today, save a small daily plan.
2. Open the same website on your other device and refresh.
3. Confirm that plan is present.
4. Record a small real transaction or practice entry only when you have one to record.
5. Download a fresh backup from Progress.

When two devices edit the same old revision, the later save is rejected instead of overwriting the newer document.
Use the refresh button, then retry your change. Your draft form stays until you leave that screen or close it.

## Troubleshooting

| What you see | What to check |
| --- | --- |
| “Your space is almost ready” | Set all three environment variables and redeploy. |
| Email/password rejected | Confirm the user exists in Supabase Authentication, is confirmed, and belongs to this project. |
| “This space belongs to another account” | Match the authenticated account's email to `OWNER_EMAIL`, then redeploy if you change it. |
| Data cannot be loaded or saved | Confirm the SQL migration ran in the same Supabase project as the configured URL/key. |
| Another device saved changes | Refresh the account document, then retry the edit. |
| Old records missing | Restore the old tracker's JSON export. Source files do not contain its hosted database. |
| Asked to sign in again | Check whether cookies were cleared, the browser/app is different, or an Auth session policy ended the session. |
| Preview records did not reach my phone | `/demo` is development-only browser storage; use the production URL and owner account for sync. |

## Optional: use your own Node.js server

Vercel is convenient but not required. On a server with Node.js 22.13+:

1. Clone the upgraded repository and run `npm ci`.
2. Supply the same three variables in the server environment.
   The two `NEXT_PUBLIC_` variables must also be present when building.
3. Run `npm run build`, then `npm start`.
4. Put a standard HTTPS reverse proxy in front of the Node.js process.
5. Keep the process running with your server's service manager and set the HTTPS address as the Supabase Site URL.

The standard production command uses your installed Next.js dependencies. Keep `node_modules` available on that server.

## Official references

- [Deploy a Git repository with Vercel](https://vercel.com/docs/git)
- [Vercel environment variables](https://vercel.com/docs/environment-variables)
- [Supabase server-side clients and session refresh](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs)
- [Supabase users](https://supabase.com/docs/guides/auth/users)
- [Supabase Auth general configuration](https://supabase.com/docs/guides/auth/general-configuration)
- [Supabase row security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Add a Safari website to the iPhone Home Screen](https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/ios)
