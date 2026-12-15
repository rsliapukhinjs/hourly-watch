# Deals watch — GitHub Actions + Telegram

Hourly watch on **onliner.by**: hardware discounts ≥30% across four departments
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

## Hardware filters (discount ≥30%, onliner's % vs median across shops)

| Department | Endpoint | Filters | Price cap |
|---|---|---|---|
| SSD | `/search/ssd` | ≥512 GB · NVMe PCIe 4.0 x4 / 5.0 | ≤400 BYN |
| PSU | `/search/powersupply` | ≥750 W · 80 PLUS Gold / Platinum / Titanium | ≤400 BYN |
| Case | `/search/chassis` | ATX/micro-ATX · tempered glass · ≥2 included fans · no RGB/ARGB | ≤200 BYN |
| Monitor | `/search/display` | 27″ exactly · IPS · ≥100 Hz | ≤600 BYN |

Sorted by discount (tie-break: lower price), no row cap, one combined table.

## RAM section

Price tracking, not discount tracking — same mechanism as a price alert:

| Part | What is tracked | Alert trigger |
|---|---|---|
| 16 GB DDR5 stick | cheapest in-stock single stick | **new 30-day low** |
| 32 GB DDR5 (1×32 **or** 2×16) | cheapest in-stock kit of either layout | **new 30-day low** |

Both use the server-side `volume_dram[from/to]` filter (one request each) and
require **≥5200 MHz**; slower 4800 MHz kits are listed only as an "excluded"
footnote. History lives in `state.json` as `ram.hist` / `ram.hist32`
(day → price, 30-day window), so the first run is a silent baseline and any
later dip produces the 🔥 line with the previous low.

RAM alerts are edge-triggered: a price that merely stays flat never re-notifies.

## Delivery

A message is sent **only when at least one trigger fires**:

- **New hardware deal** at ≥30%. Each deal is announced **once** — it is recorded in
  `state.json` (`sent`: id → best notified discount + price) and is not repeated
  every hour. It re-notifies only if its **discount grows** or its **price drops**;
  if it disappears and later returns, it counts as new again. The table lists only
  the new/changed deals, not the ones already announced.
- **New 30-day low** on the cheapest 16 GB or 32 GB RAM.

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
