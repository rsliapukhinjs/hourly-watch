# Deals watch — GitHub Actions + Telegram

Hourly watch on **onliner.by**: hardware discounts ≥50% across four departments
(**SSD · PSU · Case · Monitor**), plus a **RAM section** (cheapest 16 GB sticks,
32 GB kits on discount). Results land in Telegram, and only when something fires.

## Files

- `watch.mjs` — runner: executes `automation-code.mjs` against `state.json`,
  writes the new state back, sends the report to Telegram (caption + `watch-*.md`
  attachment with the full table).
- `automation-code.mjs` — the job code (Code Mode fragment: globals
  `state`/`now`/`fetch`, returns `{state, send:{prompt}}`).
- `state.json` — Δ baselines per department, ETags, RAM price history. The
  workflow commits it back after every run.
- `.github/workflows/watch.yml` — **dispatch-only** (see `SETUP-CRON.md`).
- `SETUP-CRON.md` — external hourly trigger (cron-job.org → dispatch API).

## Hardware filters (discount ≥50%, onliner's % vs median across shops)

| Department | Endpoint | Filters | Price cap |
|---|---|---|---|
| SSD | `/search/ssd` | ≥512 GB · NVMe PCIe 4.0 x4 / 5.0 | ≤400 BYN |
| PSU | `/search/powersupply` | ≥750 W · 80 PLUS Gold / Platinum / Titanium | ≤400 BYN |
| Case | `/search/chassis` | ATX/micro-ATX · tempered glass · ≥2 included fans · no RGB/ARGB | ≤200 BYN |
| Monitor | `/search/display` | 27″ exactly · IPS · ≥100 Hz | ≤600 BYN |

Sorted by discount (tie-break: lower price), no row cap, one combined table.

## RAM section

Independent of the ≥50% hardware rule — RAM has its own two rules:

| Part | Rule | Alert trigger |
|---|---|---|
| 16 GB DDR5 stick | cheapest in-stock single stick (≥5200 MHz), tracked against price history in `state.json` | **new 30-day low** |
| 32 GB DDR5 kit (2×16) | ranked by onliner discount | first appearance, bigger discount, or lower price |

RAM alerts are edge-triggered: a kit that simply stays at −29% does not re-notify
every hour. The 16 GB low is stored as `ram.hist` (day → price, last 30 days), so
the first run is a silent baseline and later dips produce the 🔥 line.

## Delivery

A message is sent **only when at least one trigger fires** — a hardware deal at
≥50%, a new 30-day low on 16 GB RAM, or a new/improved 32 GB RAM discount.
Otherwise the run is silent; state still updates, so Δ and `Gone` tracking stay
correct.

## Triggering

GitHub's own `schedule` never fired for this repo (known private-repo/Free bug),
so the workflow is `workflow_dispatch` only and an external scheduler
(cron-job.org) calls it hourly. Setup: `SETUP-CRON.md`.

## Local test (no Telegram)

```bash
node watch.mjs   # prints the report when TELEGRAM_* env vars are absent
```
