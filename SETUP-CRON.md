# External trigger — every 30 minutes (GitHub's own cron does not work here)

GitHub's `schedule` never produced a single run for this repo (`event=schedule` → 0
runs, while `workflow_dispatch` works every time). That is the known private-repo /
Free-plan scheduler bug; making the repo public did not fix it either.
So the workflow now has **only `workflow_dispatch`**, and an external scheduler
calls it every 30 minutes. Downside: none — same job, same Telegram output.

## Why an external trigger

Without a `schedule`, nothing runs on its own. The dispatches are ordinary API calls:

```
POST https://api.github.com/repos/rsliapukhinjs/hourly-watch/actions/workflows/449973396/dispatches
Authorization: Bearer <token>
Accept: application/vnd.github+json
Content-Type: application/json

{"ref":"main"}
```

## Step 1 — create a token (2 min, GitHub UI)

1. Open https://github.com/settings/personal-access-tokens/new (fine-grained token)
2. Token name: `hourly-watch-cron`; Expiration: 1 year
3. **Repository access** → *Only select repositories* → `rsliapukhinjs/hourly-watch`
4. **Repository permissions** → find **Actions** → set **Read and write**
   (leave everything else as No access)
5. Generate token → copy it (shown once). Keep it private; never commit it here.

## Step 2 — schedule it (cron-job.org, free)

1. Sign up / log in at https://cron-job.org
2. **Create cronjob**
3. Title: `Price watch`
4. URL: `https://api.github.com/repos/rsliapukhinjs/hourly-watch/actions/workflows/449973396/dispatches`
5. Schedule: **Every 30 minutes** (cron-job.org: *Every 30 minutes*, or a custom
   `2,32 * * * *` schedule to avoid top-of-hour congestion)
6. Expand **Advanced**:
   - Request method: **POST**
   - Headers:
     - `Authorization: Bearer <token from step 1>`
     - `Accept: application/vnd.github+json`
     - `Content-Type: application/json`
   - Request body: `{"ref":"main"}`
7. Save → **Test run** (expect HTTP 204 No Content)

## Step 3 — verify

- Repo → **Actions**: a new run appears within seconds of each trigger, `event=workflow_dispatch`
- Telegram: one message with the `.md` attachment per run

## Notes

- Token only needs `Actions: write` on this repo; if it ever leaks, revoke it under
  Settings → Developer settings → Fine-grained tokens and create a new one.
- Free cron-job.org allows 1-minute granularity; every 30 minutes is far below its limits.
- Already have the hourly cronjob? Just edit its schedule to every 30 minutes — URL,
  headers and body stay the same.
- Alternative schedulers with the same request work equally well
  (cronjob.de, EasyCron, a Cloudflare Worker cron, or any always-on machine's `curl`).
- If GitHub's own scheduler ever starts working, adding `schedule:` back would
  double-run — keep dispatch-only while the external trigger is active.
