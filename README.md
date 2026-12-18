# Deals watch — GitHub Actions + Telegram

Hourly watch on **onliner.by**: hardware discounts ≥30% across four departments
(**SSD · PSU · Case · Monitor**), plus a **RAM section** that tracks the cheapest
16 GB and 32 GB DDR5 and reports discounted RAM (≥30%). Results land in Telegram,
and only when something fires.

## Files

- `watch.mjs` — runner: executes `automation-code.mjs` against `state.json`,
  writes the new state back, sends the report to Telegram (caption + `watch-*.md`
  attachment with the full structured report).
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
| Monitor | `/search/display` | 27″ exactly · IPS · ≥2560×1440 · ≥100 Hz | ≤600 BYN |

Sorted by discount (tie-break: lower price), no row cap. Each department gets its
own section and table in the report.

## Report format (`watch-*.md`)

- Title + timestamp, source/filter line, hardware summary, RAM summary, and a
  `**Changes since last report:**` bullet list when something triggered the
  report (new deals, higher discounts, meaningful price drops, new RAM lows,
  gone deals).
- One `## <Department>` section per department (`SSD`, `PSU`, `Case`, `Monitor`),
  with its filter note, a table (`Model | Price, BYN | Discount | Config | Stores |
  Rating | Δ | Link`), and a footer (minimum price, biggest discount, active and
  new/changed counts). Empty departments say `No qualifying deals right now.`
- `Gone:` line inside a department when a previously listed item drops out.
- `## RAM` section with:
  - a price table (`Capacity | Cheapest, BYN | Model | Layout | Stores | Rating |
    30-day low | Link`) for 16 GB and 32 GB, plus an `Excluded` footnote for
    slower-than-5200 kits that are cheaper than the best qualifying one;
  - a `### Discounted RAM ≥30%` table (`Model | Price, BYN | Discount | Config |
    Stores | Rating | Δ | Link`) with biggest-discount footer.
- `## Notes` section only when a feed was unavailable.

Tables show the current active deals; `Δ` marks `new`, ↓/↑ price change, or `—`
relative to the previous run. The Telegram caption starts with a **`What changed`**
block built from `send.changes` (up to the 1024-char caption limit, with an
`…and N more in the report` overflow line), then the `**Hardware summary:**` and
`**RAM summary:**` lines. If `send.changes` is empty it falls back to the
summaries only.

## RAM section

Two things, both on **onliner.by** `catalog.onliner.by` search API, DDR5 DIMM,
≥5200 MHz, 16 GB = **1×16**, 32 GB = **1×32 or 2×16**:

**Price tracking** (same mechanism as a price alert):

| Part | What is tracked | Alert trigger |
|---|---|---|
| 16 GB DDR5 stick | cheapest in-stock **1×16** | **new 30-day low** |
| 32 GB DDR5 (**1×32 or 2×16**) | cheapest in-stock kit of either layout | **new 30-day low** |

**RAM discounts**: separate discount-sorted API queries for 16gb / 32gb volumes,
filtered to **≥30%** discount (onliner's % vs median across shops). No price cap —
the 16/32 GB scope is the cap. Each qualifying discount deal is announced **once**
via the same `sent` map as hardware deals; it re-notifies only when its **discount
percentage increases** (not on kopeck price drift). Slower 4800 MHz kits are never counted, only noted as an "excluded"
footnote when one is cheaper than the qualifying best. History lives in `state.json`
as `ram.hist` / `ram.hist32` (day → lowest price, 30-day window); a 🔥 new low
requires a **meaningful drop — at least 1% or 1 BYN** below the prior 30-day low,
so slow penny-by-penny drift does not alert hourly. The notification history in
`sent` is kept across temporary disappearances, so an item that flickers out and
back does not re-announce the same discount.

## Delivery

A message is sent **only when at least one trigger fires**:

- **New hardware deal** at ≥30%. Each deal is announced **once** — it is recorded in
  `state.json` (`sent`: id → best notified discount + price) and is not repeated
  every hour. It re-notifies only if its **discount grows** or its **price drops
  meaningfully (≥1% or ≥1 BYN)**. Notified history is kept across temporary
  disappearances, so returning items at the same discount stay quiet.
- **New/changed RAM discount deal** at ≥30% (announced once; re-notifies only when
  the discount percentage increases).
- **Meaningful new 30-day low** on the cheapest 16 GB or 32 GB RAM (≥1% or ≥1 BYN
  below the prior low; kopeck drift is ignored).

Otherwise the run is silent; state still updates, so Δ and `Gone` tracking stay
correct.

## Triggering

GitHub's own `schedule` never fired for this repo (known private-repo/Free bug),
so the workflow is `workflow_dispatch` only and an external scheduler
(cron-job.org) calls it hourly. Setup: `SETUP-CRON.md`.

## Local test (no Telegram)

```bash
node watch.mjs   # prints the report + caption preview when TELEGRAM_* env vars are absent
```
