# Deals watch — GitHub Actions + Telegram

Hourly watch: hardware discounts ≥30% across four departments (**SSD · PSU ·
Case · Monitor**) from **onliner.by**, plus a **RAM section** that tracks the
cheapest 16 GB and 32 GB DDR5 across **onliner.by, zeon.by and dns-shop.by**.
Results land in Telegram, and only when something fires.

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
| 16 GB DDR5 stick | cheapest in-stock **1×16** at ≥5200 MHz across all three shops | **new 30-day low** |
| 32 GB DDR5 (**1×32 or 2×16**) | cheapest in-stock kit of either layout at ≥5200 MHz across all three shops | **new 30-day low** |

Sources (all fetched each run, same filter — DDR5 DIMM, ≥5200 MHz):

- **onliner.by** — `catalog.onliner.by` search API, `volume_dram[from/to]` 16gb / 32gb
- **zeon.by** — category HTML (cp1251), `fp[3407]=ddr5 dimm` + `fp[3406]=16|32`.
  From datacenter IPs (GitHub runners) zeon serves a small JS challenge that sets
  `hg-client-security` + `hg-security` cookies; the fetcher reads both from the
  challenge response and replays the request with them (same cookie is reused for
  the second query in the run).
- **dns-shop.by** — `DDR5` category HTML, `group=avail`, all result pages; layout and
  speed are read from the product spec bracket (`[16 ГБ x 2 шт, 5600 МГц, CL46]`)

Slower 4800 MHz kits are never counted, only noted as an "excluded" footnote when
one is cheaper than the qualifying best. History lives in `state.json` as
`ram.hist` / `ram.hist32` (day → overall lowest price, 30-day window). The first
run is a silent baseline; any dip below the prior 30-day low produces the 🔥 line
with the previous low. The baseline includes earlier readings from the same day,
so a price that stays at its new low does not re-alert every hour.

The RAM message also lists the cheapest qualifying offer at each of the other
shops, plus store/model/layout for the winner.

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
