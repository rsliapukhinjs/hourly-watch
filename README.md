# Deals watch — GitHub Actions + Telegram

Hourly watch: hardware discounts ≥30% across four departments (**SSD · PSU ·
Case · Monitor**) from **onliner.by**, plus a **RAM section** that tracks the
cheapest 16 GB and 32 GB DDR5 across **onliner.by, zeon.by and dns-shop.by** and
reports discounted RAM (≥30%, onliner). Results land in Telegram, and only when
something fires.

## Files

- `watch.mjs` — runner: executes `automation-code.mjs` against `state.json`,
  writes the new state back, sends the report to Telegram (caption + `watch-*.md`
  attachment with the full structured report).
- `automation-code.mjs` — the job code (Code Mode fragment: globals
  `state`/`now`/`fetch`, returns `{state, send:{prompt,changes}}`).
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

The `.md` contains **only category headings and tables** — no title, source or
filter notes, summaries, footers, `Gone:` lines, excluded footnotes or notes:

- `## SSD`, `## PSU`, `## Case`, `## Monitor` — `Model | Price, BYN | Discount |
  Config | Stores | Rating | Δ | Link` (empty categories keep the header-only table).
- `## RAM` — `Capacity | Cheapest, BYN | Model | Layout | Shop | Stores |
  Rating | 30-day low | Link`.
- `## Discounted RAM` — `Model | Price, BYN | Discount | Config | Stores | Rating |
  Δ | Link`.

Tables show the current active deals; `Δ` marks `new`, ↓/↑ price change, or `—`
relative to the previous run. The **Telegram caption contains only the change
bullets** from `send.changes` (no title, summaries or “report attached” line;
truncated to fit Telegram's 1024-char limit with an `…and N more` overflow line).

## RAM section

Filters for everything below: DDR5 DIMM, ≥5200 MHz, 16 GB = **1×16**, 32 GB =
**1×32 or 2×16**.

**Price tracking** (same mechanism as a price alert) — cheapest in-stock offer
overall across three shops:

| Part | What is tracked | Alert trigger |
|---|---|---|
| 16 GB DDR5 stick | cheapest in-stock **1×16** across all shops | **new 30-day low** |
| 32 GB DDR5 (**1×32 or 2×16**) | cheapest in-stock kit of either layout across all shops | **new 30-day low** |

Sources fetched every run:

- **onliner.by** — `catalog.onliner.by` search API (`volume_dram[from/to]` 16gb / 32gb)
- **zeon.by** — cp1251 category HTML (`fp[3407]=ddr5 dimm`, `fp[3406]=16|32`).
  From datacenter IPs (GitHub runners) zeon serves a small JS challenge that sets
  `hg-client-security` + `hg-security` cookies; the fetcher reads both from the
  challenge response and replays the request with them (same cookie reused for the
  second query in the run).
- **dns-shop.by** — `DDR5` category HTML, `group=avail`, all result pages; layout
  and speed are read from the product spec bracket (`[16 ГБ x 2 шт, 5600 МГц, CL46]`)

**RAM discounts** (onliner-only): separate discount-sorted API queries for 16gb / 32gb volumes,
filtered to **≥30%** discount (onliner's % vs median across shops). No price cap —
the 16/32 GB scope is the cap. Each qualifying discount deal is announced **once**
via the same `sent` map as hardware deals; it re-notifies only when its **discount
percentage increases** (not on kopeck price drift). Slower 4800 MHz kits are never
counted. History lives in `state.json`
as `ram.hist` / `ram.hist32` (day → lowest price, 30-day window); a 🔥 new low
requires a **meaningful drop — at least 1% or 1 BYN** below the prior 30-day low,
so slow penny-by-penny drift does not alert hourly. The notification history in
`sent` is kept across temporary disappearances, so an item that flickers out and
back does not re-announce the same discount. RAM history was re-baselined on
2026-12-22 when zeon/dns-shop were re-added to the price tracker (the `## RAM`
table shows the winning shop). The notification history in `sent` still keeps
the previous onliner RAM discount entries.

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
