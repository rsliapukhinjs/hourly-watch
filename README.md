# Deals watch — GitHub Actions + Telegram

Every-30-minutes watch on **onliner.by** across **PSU · Case · Monitor · RAM**.
Tracks four complementary hardware deal signals (dual-threshold Onliner discounts,
per-product 30-day lows, under-budget target picks, and tiered category-cheapest
30-day lows), plus cheapest 16 GB / 32 GB DDR5 RAM and RAM deals (discounts ≥15%,
per-kit 30-day lows, good-value targets).
Results land in Telegram immediately when something fires, or as a periodic
summary every 6 hours.

## Files

- `watch.mjs` — runner: executes `automation-code.mjs` against `state.json`,
  writes the new state back, sends the report to Telegram (caption + `watch-*.md`
  attachment with the full structured report).
- `automation-code.mjs` — the job code (Code Mode fragment: globals
  `state`/`now`/`fetch`, returns `{state, send:{prompt,changes}}`).
- `state.json` — Δ baselines per department, per-product 30-day lows (`itemLow`),
  tiered hardware cheapest history (`tierLow`), RAM price history (`ram`), and
  dedup history (`sent`). The workflow commits it back after every run.
- `.github/workflows/watch.yml` — **dispatch-only** (see `SETUP-CRON.md`).
- `SETUP-CRON.md` — external 30-minute trigger (cron-job.org → dispatch API).

## Hardware filters & deal signals

All three departments scan the filtered pool under your price caps (PSU and
Monitor scan up to 2×50 pages by price; Case scans 2×50 by discount + 3×50 by
price so RGB cases never crowd out non-RGB discounts):

| Department | Endpoint | Base filters | Price cap | Sweet-spot cap (≥12% disc) | Good-value target |
|---|---|---|---|---|---|
| PSU | `/search/powersupply` | **ATX only** (excludes 1U/server) · ≥750 W · 80 PLUS Gold / Platinum / Titanium | ≤300 BYN | ≤260 BYN | Modular ATX, ≥2 stores, ≤240 BYN |
| Case | `/search/chassis` | ATX/micro-ATX · tempered glass · ≥2 included fans · no RGB/ARGB | ≤200 BYN | ≤160 BYN | Rating ≥4.5 (≥5 rev), ≥2 stores, ≤145 BYN |
| Monitor | `/search/display` | 27″ exactly · IPS · ≥2560×1440 · ≥100 Hz | ≤600 BYN | ≤520 BYN | Rating ≥4.3 (≥5 rev), ≥2 stores, ≤485 BYN |

A hardware product enters its department table if it hits **any** of:
1. **Per-product 30-day low (`30d low`)** — price drops **≥5% and ≥10 BYN** below
   that product's own 30-day rolling anchor (`state.itemLow`, non-ratcheting),
   even when Onliner reports `0%` discount. Held in the table for up to 3 days
   while the lower price holds.
2. **Dual-threshold discount (`disc` / `sweet disc`)** — Onliner discount **≥15%**
   anywhere up to the cap, or **≥12%** when inside the sweet-spot price cap.
3. **Good-value target (`target`)** — meets the department's under-budget quality
   target above even at `0%` Onliner discount.

Sorted by active 30d lows first, then discount descending, then lower price.

## Tiered hardware cheapest (`## Hardware cheapest`)

Applies the same 30-day rolling-low alert mechanism as RAM (`lowTrack`, ≥5% and
≥10 BYN below the last notified 30-day anchor) to outlier-safe hardware tiers:

| Tier | Filter |
|---|---|
| `PSU · 750W+ modular` | ATX, modular/semi-modular, ≥750 W, Gold+, ≥2 stores |
| `PSU · 850W+ modular` | ATX, modular/semi-modular, ≥850 W, Gold+, ≥2 stores |
| `Case · mATX/ATX (≥4★)` | Non-RGB, glass, ≥2 fans, rating ≥4.0 (≥3 rev), ≥2 stores |
| `Case · ATX (≥4★)` | ATX-compatible, non-RGB, glass, ≥2 fans, rating ≥4.0 (≥3 rev), ≥2 stores |
| `Monitor · 100–144 Hz (≥4★)` | 27″ 1440p IPS, 100–144 Hz, rating ≥4.0 (≥3 rev), ≥2 stores |
| `Monitor · ≥165 Hz (≥4★)` | 27″ 1440p IPS, ≥165 Hz, rating ≥4.0 (≥3 rev), ≥2 stores |

## Report format (`watch-*.md`)

The `.md` contains **only category headings and tables** — no title, source or
filter notes, summaries, footers, `Gone:` lines, excluded footnotes or notes:

- `## PSU`, `## Case`, `## Monitor` — `Model | Price, BYN | Discount | Signal |
  Config | Stores | Rating | Δ | Link` (empty categories keep the header-only table).
- `## Hardware cheapest` — `Tier | Cheapest, BYN | Model | Config | Stores |
  Rating | 30-day low | Link`.
- `## RAM` — `Capacity | Cheapest, BYN | Model | Layout | Stores | Rating |
  30-day low | Link`.
- `## RAM deals` — `Model | Price, BYN | Discount | Signal | Config | Stores |
  Rating | Δ | Link`.

Tables show the current active deals; `Δ` marks `new`, ↓/↑ price change, or `—`
relative to the previous run. The **Telegram caption contains only the change
bullets** from `send.changes` (no title, summaries or “report attached” line;
truncated to fit Telegram's 1024-char limit with an `…and N more` overflow line).

## RAM section

Two things, both on **onliner.by** `catalog.onliner.by` search API, DDR5 DIMM,
≥5200 MHz, 16 GB = **1×16 or 2×8**, 32 GB = **1×32 or 2×16**:

- **Price tracking**: cheapest in-stock 16 GB and 32 GB kits sold by **≥2 stores**
  vs. 30-day rolling anchor (`ram.hist`/`ram.ref`, `ram.hist32`/`ram.ref32`);
  alerts on drops **≥5% and ≥10 BYN**.
- **RAM deals**: every priced kit is scanned; a kit is listed if it hits any of:
  - **`30d low`** — drops ≥5% and ≥10 BYN below its own 30-day anchor
    (`state.itemLow`, same rules as hardware, any number of stores);
  - **`disc`** — onliner discount **≥15%** (no 12% sweet-spot rule for RAM);
  - **`target`** — ≥2 stores and **≤900 BYN (16 GB)** / **≤1850 BYN (32 GB)**
    (`RAM_TARGETS`).

  Announced once via `sent`; re-notifies like hardware, on a higher discount or a
  meaningful price drop. Slower 4800 MHz kits are never counted.

## Delivery

A message is sent when at least one trigger fires, or when **6 hours** have elapsed
since the last sent message:

- **New / updated hardware deal** (from discount, per-product 30-day low, or
  target price). Announced **once** via `sent` (kept across temporary
  disappearances and pruned after 90 days unseen); re-notifies only if its
  **discount grows** or its **price drops meaningfully (≥5% and ≥10 BYN)**.
- **New / updated RAM deal** (discount ≥15%, per-kit 30-day low, or target price),
  with the same re-notify rules.
- **Meaningful new 30-day low** on any **Hardware cheapest** tier or cheapest
  **16 GB / 32 GB RAM** (≥5% and ≥10 BYN below the last notified anchor).
- **6-hour summary**: if no alert has been sent for 6 hours, a summary message is
  delivered with current deal counts, cheapest tier prices, cheapest RAM prices,
  and the full `.md` report.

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
