# Deals watch — GitHub Actions + Telegram

Every-30-minutes watch on **onliner.by**: hardware discounts ≥20% across three departments
(**PSU · Case · Monitor**), plus a **RAM section** that tracks the cheapest
16 GB and 32 GB DDR5 and reports discounted RAM (≥20%). Results land in Telegram
immediately when something fires, or as a periodic summary every 6 hours.

## Files

- `watch.mjs` — runner: executes `automation-code.mjs` against `state.json`,
  writes the new state back, sends the report to Telegram (caption + `watch-*.md`
  attachment with the full structured report).
- `automation-code.mjs` — the job code (Code Mode fragment: globals
  `state`/`now`/`fetch`, returns `{state, send:{prompt,changes}}`).
- `state.json` — Δ baselines per department, ETags, RAM price history. The
  workflow commits it back after every run.
- `.github/workflows/watch.yml` — **dispatch-only** (see `SETUP-CRON.md`).
- `SETUP-CRON.md` — external 30-minute trigger (cron-job.org → dispatch API).

## Hardware filters (discount ≥20%, onliner's % vs median across shops)

| Department | Endpoint | Filters | Price cap |
|---|---|---|---|
| PSU | `/search/powersupply` | ≥750 W · 80 PLUS Gold / Platinum / Titanium | ≤300 BYN |
| Case | `/search/chassis` | ATX/micro-ATX · tempered glass · ≥2 included fans · no RGB/ARGB | ≤200 BYN |
| Monitor | `/search/display` | 27″ exactly · IPS · ≥2560×1440 · ≥100 Hz | ≤600 BYN |

Sorted by discount (tie-break: lower price), no row cap. Each department gets its
own section and table in the report.

## Report format (`watch-*.md`)

The `.md` contains **only category headings and tables** — no title, source or
filter notes, summaries, footers, `Gone:` lines, excluded footnotes or notes:

- `## PSU`, `## Case`, `## Monitor` — `Model | Price, BYN | Discount |
  Config | Stores | Rating | Δ | Link` (empty categories keep the header-only table).
- `## RAM` — `Capacity | Cheapest, BYN | Model | Layout | Stores | Rating |
  30-day low | Link`.
- `## Discounted RAM` — `Model | Price, BYN | Discount | Config | Stores | Rating |
  Δ | Link`.

Tables show the current active deals; `Δ` marks `new`, ↓/↑ price change, or `—`
relative to the previous run. The **Telegram caption contains only the change
bullets** from `send.changes` (no title, summaries or “report attached” line;
truncated to fit Telegram's 1024-char limit with an `…and N more` overflow line).

## RAM section

Two things, both on **onliner.by** `catalog.onliner.by` search API, DDR5 DIMM,
≥5200 MHz, 16 GB = **1×16 or 2×8**, 32 GB = **1×32 or 2×16**:

**Price tracking** (same mechanism as a price alert):

| Part | What is tracked | Alert trigger |
|---|---|---|
| 16 GB DDR5 (**1×16 or 2×8**) | cheapest in-stock kit of either layout | **new 30-day low** |
| 32 GB DDR5 (**1×32 or 2×16**) | cheapest in-stock kit of either layout | **new 30-day low** |

**RAM discounts**: separate discount-sorted API queries for 16gb / 32gb volumes,
filtered to **≥20%** discount (onliner's % vs median across shops). No price cap —
the 16/32 GB scope is the cap. Each qualifying discount deal is announced **once**
via the same `sent` map as hardware deals; it re-notifies only when its **discount
percentage increases** (not on kopeck price drift). Slower 4800 MHz kits are never
counted. History lives in `state.json`
as `ram.hist` / `ram.hist32` (day → lowest price, 30-day window) alongside the last
notified anchor low (`ram.ref` / `ram.ref32`); a new low requires a **meaningful
drop — at least 5% and 10 BYN** below the last notified 30-day low (so multi-step
drops accumulate instead of silently ratcheting down, while minor drift stays quiet).
The notification history in `sent` is kept across temporary disappearances (pruned
after 90 days unseen), so an item that flickers out and back does not re-announce
the same discount.

## Delivery

A message is sent when at least one trigger fires, or when **6 hours** have elapsed
since the last sent message:

- **New hardware deal** at ≥20%. Each deal is announced **once** — it is recorded in
  `state.json` (`sent`: id → best notified discount + price) and is not repeated
  on every run. It re-notifies only if its **discount grows** or its **price drops
  meaningfully (≥5% and ≥10 BYN)**. Notified history is kept across temporary
  disappearances (pruned after 90 days unseen), so returning items at the same discount
  stay quiet.
- **New/changed RAM discount deal** at ≥20% (announced once; re-notifies only when
  the discount percentage increases).
- **Meaningful new 30-day low** on the cheapest 16 GB or 32 GB RAM (≥5% and ≥10 BYN
  below the last notified 30-day low; minor drift is ignored).
- **6-hour summary**: if no alert has been sent for 6 hours, a summary message is
  delivered with current deal counts, cheapest RAM prices, and the full `.md` report.

Otherwise the run is silent; state still updates, so Δ and `Gone` tracking stay
correct.

## Triggering

GitHub's own `schedule` never fired for this repo (known private-repo/Free bug),
so the workflow is `workflow_dispatch` only and an external scheduler
(cron-job.org) calls it every 30 minutes. Setup: `SETUP-CRON.md`.

## Local test (no Telegram)

```bash
node watch.mjs   # prints the report + caption preview when TELEGRAM_* env vars are absent
```
