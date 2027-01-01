# Deals watch — GitHub Actions + Telegram

Every-30-minutes watch on **onliner.by** across **RAM · PSU · Case · Monitor**.
Tracks two deal signals across every department: Onliner discounts (≥15%) and
per-product 30-day lows (≥10% and ≥10 BYN drop).
Results land in Telegram immediately when something fires, or as a periodic
summary every 6 hours.

## Files

- `watch.mjs` — runner: executes `automation-code.mjs` against `state.json`,
  writes the new state back, sends the report to Telegram (caption + `watch-*.md`
  attachment with the full structured report).
- `automation-code.mjs` — the job code (Code Mode fragment: globals
  `state`/`now`/`fetch`, returns `{state, send:{prompt,changes}}`).
- `state.json` — Δ baselines per department, per-product 30-day lows (`itemLow`),
  and dedup history (`sent`). The workflow commits it back after every run.
- `.github/workflows/watch.yml` — **dispatch-only** (see `SETUP-CRON.md`).
- `SETUP-CRON.md` — external 30-minute trigger (cron-job.org → dispatch API).

## Hardware filters & deal signals

All three hardware departments scan the filtered pool under your price caps (PSU
and Monitor scan up to 2×50 pages by price; Case scans up to 6×50 plain black
cases with no case lighting or backlight controller and excludes any with lit
fans via Onliner's `coocolor_shassis` facet):

| Department | Endpoint | Base filters | Price cap |
|---|---|---|---|
| PSU | `/search/powersupply` | **ATX only** (excludes 1U/server) · ≥750 W · 80 PLUS Gold / Platinum / Titanium | ≤300 BYN |
| Case | `/search/chassis` | ATX/micro-ATX · tempered glass · ≥2 included fans · plain black only · no RGB/ARGB/lit fans or case lighting | ≤200 BYN |
| Monitor | `/search/display` | 27″ exactly · IPS · ≥2560×1440 · ≥100 Hz | ≤600 BYN |

A product (hardware or RAM) enters its department table if it hits **either** of:
1. **Per-product 30-day low (`30d low`)** — price drops **≥10% and ≥10 BYN**
   below that product's own 30-day rolling anchor (`state.itemLow`,
   non-ratcheting), even when Onliner reports `0%` discount. Held in the table
   for up to 3 days while the lower price holds.
2. **Onliner discount (`discount`)** — Onliner's listed sale badge is **≥15%**.

Sorted by active 30d lows first, then discount descending, then lower price.

## Report format (`watch-*.md`)

The `.md` contains **only category headings and tables** — no title, source or
filter notes, summaries, footers, `Gone:` lines, excluded footnotes or notes:

- `## RAM` (first), `## PSU`, `## Case`, `## Monitor` — all four departments share
  the same table structure: `Model | Price, BYN | Discount | Signal | Config |
  Stores | Rating | Δ | Link` (empty categories keep the header-only table).

Tables show the current active deals. `Δ` marks `new`, ↓/↑ price change, or `—`
relative to the previous run. The **Telegram caption contains only the change
bullets** from `send.changes` (no title, summaries or “report attached” line;
truncated to fit Telegram's 1024-char limit with an `…and N more` overflow line).

## RAM section

Combined into a single `## RAM` table (first in the report) from **onliner.by**
`catalog.onliner.by` search API, DDR5 DIMM, ≥5200 MHz, 16 GB = **1×16 or 2×8**
(≤1000 BYN), 32 GB = **1×32 or 2×16** (≤1500 BYN). Every priced kit under its
cap is scanned and listed if it hits:

- **`30d low`** — drops ≥10% and ≥10 BYN below its own 30-day anchor
  (`state.itemLow`, same rules as hardware);
- **`discount`** — Onliner discount **≥15%**.

Announced once via `sent`; re-notifies like hardware, on a higher discount or a
meaningful price drop. Slower 4800 MHz kits are never counted.

## Delivery

A message is sent when at least one trigger fires, or when **6 hours** have elapsed
since the last sent message:

- **New / updated RAM or hardware deal** (from discount ≥15% or per-product
  30-day low ≥10%). Announced **once** via `sent` (kept across temporary
  disappearances and pruned after 90 days unseen); re-notifies only if its
  **discount grows** or its **price drops meaningfully (≥10% and ≥10 BYN)**.
- **6-hour summary**: if no alert has been sent for 6 hours, a summary message is
  delivered with current counts per department and the full `.md` report.

Otherwise the run is silent; state still updates, so Δ, per-product lows, and
`Gone` tracking stay accurate.

## Triggering

GitHub's own `schedule` never fired for this repo (known private-repo/Free bug),
so the workflow is `workflow_dispatch` only and an external scheduler
(cron-job.org) calls it every 30 minutes. Setup: `SETUP-CRON.md`.

## Local test (no Telegram)

```bash
node watch.mjs   # prints the report + caption preview when TELEGRAM_* env vars are absent
```
