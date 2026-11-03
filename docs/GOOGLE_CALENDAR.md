# Private Google Calendar inside Life OS

Open **Calendar** to view the chosen Google calendar and your own plans together. Week and month navigation controls both sources. Select a day for its all-day events, timed Google events and planned blocks, followed by study, tasks and logged activity. Times follow the Life OS timezone. Google events are shown read-only and planner entries stay in Life OS.

## One-time setup

1. In [Google Cloud Console](https://console.cloud.google.com/), create or choose a project and enable **Google Calendar API**.
2. Configure **Google Auth Platform** branding/consent and audience. For a personal external app in Testing, add the Google account you want to use as a test user. Add these Data Access scopes:
   - `https://www.googleapis.com/auth/calendar.calendarlist.readonly`
   - `https://www.googleapis.com/auth/calendar.events.readonly`
3. Create an OAuth client of type **Web application**. Add the exact **Authorized JavaScript origins**, without paths or trailing slashes:
   - Live app: `https://personal-monitor-puce.vercel.app`
   - Original calendar branch preview: `https://personal-monitor-git-codex-pixel-world-diet-learning-cv-qdung1.vercel.app`
   - Any other production/preview domain must also be explicitly authorized. Preview deployment URLs change; prefer the stable branch alias.
4. Copy the public client ID (ending in `.apps.googleusercontent.com`) into the app's **Connection setup**, then save. Alternatively set `NEXT_PUBLIC_GOOGLE_CALENDAR_CLIENT_ID` in Vercel and redeploy; an ID saved in the app takes precedence.
5. Click **Connect Google Calendar**, choose the account, and approve both read permissions. Select a calendar to see its agenda.

No API key, client secret, Supabase provider change or database migration is needed. Never put a Google client secret into a `NEXT_PUBLIC_` variable. The site must use an origin Google accepts; the managed HTTP preview `terminal.local` is not an OAuth testing origin. Test actual Google authorization on the authorized HTTPS Vercel domain or on Google's supported localhost development origins.

## Privacy and behavior

- The integration uses Google's Identity Services browser token model. It requests only calendar-list and event read access. It has no Google write calls.
- Google access tokens live in React memory in the authenticated Tracker component. They are never written to localStorage, cookies, tracker state, backups, logs or URLs. Calls send them in the Authorization header directly to Google's Calendar API.
- Navigating between Life OS sections keeps the connection while the tab remains loaded. Reloading, closing the tab, signing out or token expiry requires reconnecting. No long-lived refresh tokens are stored.
- Google events live only in the calendar component's memory. The only Google setting saved with the private account state is the public OAuth client ID.
- Disconnect clears local access and asks Google to revoke the current grant. If revocation fails, the UI explains how to remove access from Google Account's third-party connections page.
- Calendar data does not need to be made public. There is no public-calendar iframe or secret iCal URL.
- This is a viewing integration, not two-way synchronization. Use Google Calendar itself for edits.

## Troubleshooting

`origin_mismatch`: add the exact origin shown in Connection setup to your Web OAuth client. `access_denied`: verify the test-user email, consent settings, enabled Calendar API, and both read permissions. Popup blocked/closed: allow the Google window and click Connect again. Expired or revoked access: reconnect. The app reports API failures instead of showing them as an empty calendar.

## Verification and remaining setup

Automated checks cover API pagination, recurrence expansion parameters, local timezone/DST boundaries, exclusive all-day end dates, cancellation and authorization errors. Browser QA covers navigation, setup guidance and invalid client-ID feedback. Live Google authorization and real event retrieval require the owner's OAuth client and consent, and have not been verified with an actual account.

References: [Google token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [OAuth client setup](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid), [Calendar events list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list).
