# Enable free AI planning in Dung Life

The code is in [pull request #6](https://github.com/dung12092003-hue/Personal-monitor/pull/6). Adding an API key alone does not install the feature: deploy the code too. The app already includes the backend connection; you do not need to paste code into a website editor.

## 1. Create a Groq key

1. Sign up or sign in at [Groq Console](https://console.groq.com/).
2. Keep the account on its **Free** plan. Upgrading to Developer enables usage-based billing. The app does not change your plan or enable a paid fallback.
3. Open [API Keys](https://console.groq.com/keys) and create a key named `Dung Life`.
4. Copy the key directly into Vercel in the next step. Do not send it in chat, commit it to GitHub, or put it in a task or public browser variable.

## 2. Add the key to Vercel

Open the Vercel project that runs your Dung Life website, then **Settings → Environment Variables → Add Environment Variable**.

| Field | What to enter |
| --- | --- |
| Name / Key | `GROQ_API_KEY` |
| Value | The complete key you copied from Groq, without quotation marks |
| Type | Secret |
| Environments | Production; also Preview if you want AI on branch previews |

Save the variable. The name must be exactly `GROQ_API_KEY`, without a `NEXT_PUBLIC_` prefix. Leave the existing Supabase, owner and Google variables in place. The AI model is configured in code as `openai/gpt-oss-20b`; no model environment variable is required.

Vercel applies environment-variable changes to new deployments, not existing ones. If testing a branch preview, scope the key to that trusted branch when available.

## 3. Deploy the feature

1. Open [pull request #6](https://github.com/dung12092003-hue/Personal-monitor/pull/6), review it, then choose **Merge pull request → Confirm merge**.
2. In **Vercel → your project → Deployments**, wait for the new production deployment to show **Ready**.
3. If the key was added after that deployment started, open the latest production deployment's menu and choose **Redeploy**. Wait for Ready again.
4. Open your normal Dung Life website and sign in with your owner account.

No database migration or new Google Calendar permission is required for this change. Existing session expiration can still require a normal sign-in or Google reconnect.

## 4. Try AI planning

1. Open **Calendar → Plan my day** and select the date.
2. Add tasks using **Add chore** or **Add several tasks**. For example: `Study physics 90 min`, `Buy groceries 45 min`, `Laundry 30 min`.
3. Edit groceries to enter its location and your travel estimate. Give appointments a fixed start. Set **Day preferences** to your available hours. Load Google events first if you want the planner to reserve those times.
4. Choose **Check AI setup**. “Groq key configured” confirms the server can see the variable; the first planning request tests whether Groq accepts it.
5. In **Instructions for the listed tasks**, enter: “Study physics before lunch. Buy groceries after 15:00. Fit laundry in before 17:00.”
6. Choose **Plan with AI**. Review the suggested order, time constraints and anything that did not fit.
7. Choose **Save timetable to calendar** when satisfied. Generated blocks appear in Calendar, Today and Plan & review.

The instruction box arranges tasks you have already added; it does not create new tasks. Travel remains your manual estimate. AI cannot guarantee that every preference or task fits. The app checks collisions and leaves impossible tasks unscheduled.

If Groq is unavailable or the free quota is exhausted, an explicitly labelled rules-based preview remains available. It does not apply the AI instruction text. Free limits can change; consult your Groq account's Limits page. Provider calls are made only when you press **Plan with AI**, not when checking setup or using **Preview my day**.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| No “Plan with AI” button | Confirm PR #6 is merged and Vercel deployed that commit; refresh the page. |
| Add `GROQ_API_KEY` | Check the exact variable name, Production/Preview scope and value, then redeploy. |
| Sign in / device-only demo message | Open the normal deployed website and sign in as its configured owner. AI is unavailable in the local demo. |
| Plan with AI is disabled | Check setup, enter an instruction and add at least one unfinished flexible task. Fixed appointments alone need no AI ordering. |
| Groq rejected the key or model access | Replace a revoked or incorrect key in Vercel; check the Groq project's model permissions for `openai/gpt-oss-20b`, then redeploy. |
| Rate or free-quota limit | Wait and retry, or use Preview my day. Check your Groq account's Limits page; a daily quota may require a longer wait. |
| Invalid or incomplete suggestion | Retry once later with shorter, more specific instructions, or use Preview my day. The saved timetable is unchanged. |
| Outdated preview | Inputs changed while or after AI was planning. Generate a fresh preview before saving. |

## Optional local development

Put `GROQ_API_KEY` in the gitignored `.env.local` alongside the existing Supabase and owner settings, then restart `npm run dev`. Use the normal signed-in app, not `/demo`. Never add the key to `.env.example`, client code or a public variable.

## References

- [Groq Quickstart](https://console.groq.com/docs/quickstart)
- [Groq Free and Developer billing](https://console.groq.com/docs/billing-faqs)
- [Groq rate limits](https://console.groq.com/docs/rate-limits)
- [Groq structured outputs and supported models](https://console.groq.com/docs/structured-outputs)
- [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables)
- [Vercel Secret variable type](https://vercel.com/academy/vercel-foundations/vercel-settings)
