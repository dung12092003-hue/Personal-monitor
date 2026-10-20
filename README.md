# Dung Life OS

A private personal tracker adapted from the supplied Life OS project, combined with Dung's existing Finnish and GIS workbook importer and habit tracker.

## What was retained and changed

- `app/life-os.css` retains the supplied project's design tokens, card styles, sidebar, calendar and responsive foundations. `app/adaptation.css` applies the navy theme, accessible mobile drawer and larger controls.
- `app/life-panels.tsx` ports the original month/week calendar and sidebar work-timer experience into React. Calendar dates are generated from the selected month/week instead of fixed dates. React escapes user-entered text instead of concatenating it into HTML.
- The old Python/Electron server, installers and launchers are replaced with a hosted Vinext/Cloudflare backend. They are not included in this cleaned project because they contained personal defaults and integrations, and cannot run on the selected hosting runtime.
- The supplied database, financial documents, private calendar feed, account links, PIN, identity, sample health records and personal markdown files are excluded. Nothing connects to the supplied project's services.
- The hosted project has its own project ID and D1 database, and requires the owner's ChatGPT account. The new project does not read or write the earlier Steady site's database.
- Local development requests port **3517** and fails if that port is occupied. Runtime state is kept in this checkout's ignored directories.

## Features

- Finnish: first 24 weeks by default (six study months), with the source workbook's optional longer scopes; daily actions, vocabulary review and source learning links.
- GIS: 52-week career plan including Python, spatial databases, remote sensing, GeoBIM, projects and skill evidence.
- The study source includes Dung's 46 recorded Finnish checkmarks. It does not invent practice time. Imported dates and progress can be adjusted in Learning → Plan settings.
- Habits: cue, tiny action, reward, identity and weekly schedule; elapsed time since starting or the latest lapse for habits being reduced.
- Practice and task progress, meals/calories/protein, training, optional body measurements, wellbeing reflections and notes.
- A focus timer persists in the account; stopping it creates practice records split by the configured local calendar day. Sessions over 24 hours require manual correction instead of fabricating a large study record.
- JSON export in Progress. This is an export backup; no automatic import/restore UI is provided.

## Run and check

Node 22.13+ and pnpm are required. Use the package manager declared in package.json.

```sh
pnpm install
pnpm test
pnpm exec tsc --noEmit
pnpm build
pnpm dev
```

The source is configured for Sites. Hosted authentication and the provisioned D1 binding are required for account operations; a local dev process alone does not emulate hosted ChatGPT sign-in. Do not add fake identity headers or copy another app's database/credentials into this project. The hosted URL is the ready-to-use version.

## Storage and saves

`app/api/state/route.ts` checks the platform's signed-in user on every request and stores each user's document separately. Updates use a revision compare-and-swap, so a stale tab cannot silently overwrite newer changes. An expired sign-in redirects through a normal top-level link, not a JSON fetch. Failed saves keep the last saved document and show an error.

Schema declarations are in `db/schema.ts`; migrations are in `drizzle/`. Deploy through the Sites source workflow, retaining this project's `.openai/hosting.json`. Do not copy that identity when creating another person's app.

## Verification and limits

Automated tests cover imported plan counts, progress calculations, authentication response parsing, calendar boundaries, timer midnight/daylight-saving behavior, empty personal defaults and validation. The app uses responsive CSS for phone and desktop widths. Real-browser and physical-iPhone visual testing was not available during this build.

Learning links were retained from the supplied study workbooks; their availability has not been freshly verified. Progress measures completed actions and recorded practice, not certified fluency, medical status or guaranteed employability.
