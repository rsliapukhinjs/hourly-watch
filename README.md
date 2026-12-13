# Deals watch — GitHub Actions + Telegram

Hourly watch for **onliner.by discounts ≥30%** across four departments:
**SSD · PSU · Case · Monitor**. Results land in Telegram every hour.

RAM and the zeon.by / dns-shop.by sources were removed — this repo only tracks
onliner deals now.

## Files

- `watch.mjs` — runner: executes `automation-code.mjs` against `state.json`,
  writes the new state back, sends the report to Telegram (caption + `watch-*.md`
  attachment with the full table).
- `automation-code.mjs` — the job code (Code Mode fragment: globals
  `state`/`now`/`fetch`, returns `{state, send:{prompt}}`).
- `state.json` — Δ baselines per department + ETags. The workflow commits it back.
- `.github/workflows/watch.yml` — **dispatch-only** (see `SETUP-CRON.md`).
- `SETUP-CRON.md` — external hourly trigger (cron-job.org → dispatch API).

## Filters

| Department | Endpoint | Filters |
|---|---|---|
| SSD | `/search/ssd` | ≥512 GB · NVMe PCIe 4.0/5.0 · ≤300 BYN |
| PSU | `/search/powersupply` | ≥650 W · 80 PLUS Gold or better · ≤300 BYN |
| Case | `/search/chassis` | ATX/micro-ATX · tempered glass · ≥2 included fans · no RGB/ARGB · ≤200 BYN |
| Monitor | `/search/display` | 27″ · IPS · ≥100 Hz · ≤600 BYN |

All sections: **discount ≥50%** (onliner's % vs median across shops), sorted by
discount, **no row cap**.

## Delivery

Messages are sent **only when at least one deal meets the filters**. Empty runs are
silent — state still updates, so Δ and `Gone` tracking stay correct.

## Triggering

GitHub's own `schedule` never fired for this repo (known private-repo/Free bug),
so the workflow is `workflow_dispatch` only and an external scheduler
(cron-job.org) calls it hourly. Setup: `SETUP-CRON.md`.

## Local test (no Telegram)

```bash
node watch.mjs   # prints the report when TELEGRAM_* env vars are absent
```
