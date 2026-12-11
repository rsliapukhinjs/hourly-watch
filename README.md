# Hourly watch — GitHub Actions + Telegram edition

Same RAM + SSD/PSU/Case/Monitor watch as the OpenCode automation, running on
GitHub's cron instead of an always-on host. Results land in Telegram hourly.

## Files

- `watch.mjs` — runner: executes `automation-code.mjs` against `state.json`,
  writes the new state back, sends the report to Telegram (caption summary +
  `watch-*.md` attachment with the full two-table report).
- `automation-code.mjs` — the exact combined job code (Code Mode fragment:
  globals `state`/`now`/`fetch`, returns `{state, send:{prompt}}`). Re-export
  from the OpenCode host when logic changes; do not hand-edit casually.
- `state.json` — snapshot state (Δ baselines, ETags, DNS cache). The workflow
  commits it back every run.
- `.github/workflows/watch.yml` — hourly cron (`57 * * * *` UTC = :00 Europe/Minsk).

## Setup (one time)

1. Create a **private** repo and push this folder's contents to its root:
   `watch.mjs`, `automation-code.mjs`, `state.json`, `.github/workflows/watch.yml`, this README.
2. Telegram bot: message **@BotFather** → `/newbot` → copy the token.
3. Get your chat id: message your new bot anything, then open
   `https://api.telegram.org/bot<TOKEN>/getUpdates` and read `result[0].message.chat.id`.
4. Repo **Settings → Secrets and variables → Actions** → add:
   - `TELEGRAM_BOT_TOKEN`
   - `TELEGRAM_CHAT_ID`
5. **Actions tab → Hourly watch → Run workflow** (manual test), then just wait for the next :00.

## What you receive in Telegram

One message per run: a short caption (RAM minimum, deals counts, biggest discount)
with a `watch-YYYYMMDD-HHMM.md` attachment containing the full two-table report
(model numbers after MHz stripped)
(RAM cheapest-10, then combined Deals ≥30%) in the exact OpenCode format.
Telegram chat itself can't render markdown tables, hence the attachment.

## Caveats

- GitHub cron at :00 often runs 5–15 min late and is occasionally dropped.
  State still compares correctly (Δ is vs. the last committed snapshot).
- Runner IPs are datacenter IPs abroad: zeon's HosterGuard typically challenges them.
  While zeon is blocked (automatic 3-hour backoff probes), zeon items are excluded
  from the RAM table entirely — RAM then reflects onliner vs DNS live prices only,
  and the report flags it. Onliner sections (incl. all discount departments) are unaffected.
- Each run commits `state.json` — one small commit per hour on the default branch.
- Keep the repo private: the token lives in secrets either way, but state/logs
  reference your watch parameters.

## Local test (no Telegram)

```bash
node watch.mjs   # without TELEGRAM_* env vars it just prints the report
```
