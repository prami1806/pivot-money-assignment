# Pivot Money — Unified Portfolio Dashboard

A full-stack application that ingests financial data from three sources (Order Service,
MF Central, Account Aggregator/Finarkein), deduplicates overlapping holdings &
transactions, and surfaces a 360° portfolio view in a React dashboard.

---

## Stack

| Layer    | Tech                       |
| -------- | -------------------------- |
| Backend  | Node 20 · Express          |
| Frontend | React 18 · Vite            |
| Runtime  | Docker · docker-compose    |
| Storage  | None — JSON files on disk  |

The backend reads the three JSON datasets directly from `backend/data/` at startup,
normalises them into a common shape, runs deduplication, and exposes a small REST API.
The frontend is a single-page Vite/React app served by nginx in production, which also
reverse-proxies `/api` to the backend container.

---

## Option A — Run with Docker (recommended, one command)

Requires Docker Desktop to be running.

```bash
docker compose up --build
```

| Service | URL |
|---------|-----|
| **Dashboard (UI)** | http://127.0.0.1:8080 |
| Backend API | http://127.0.0.1:4000/api/portfolio/pivot_asgmt_user_001 |
| Health | http://127.0.0.1:4000/health |

To stop:

```bash
docker compose down
```

The three JSON files are bundled into the backend image at build time — no volume mounts needed.

### Platform notes (Docker)

#### macOS
`localhost` on macOS resolves to `::1` (IPv6) before `127.0.0.1` (IPv4). Docker
Desktop does not forward IPv6 ports reliably, so the browser shows
"connection refused" or "connection reset" when you use `localhost:8080`.
**Always use `127.0.0.1:8080`** — this forces IPv4 which Docker forwards correctly.

#### Windows
Both `localhost:8080` and `127.0.0.1:8080` work. 

#### Linux
Both `localhost:8080` and `127.0.0.1:8080` work.

---

## Option B — Run locally (without Docker)

Requires Node 20+.

```bash
# Terminal 1 — backend
cd backend
npm install
npm start              # → http://127.0.0.1:4000

# Terminal 2 — frontend
cd frontend
npm install --legacy-peer-deps
npm run dev            # → http://127.0.0.1:5173
```

Open **http://127.0.0.1:5173** in your browser (macOS) or
**http://localhost:5173** (Windows/Linux).

> The Vite dev server automatically proxies all `/api` requests to the backend
> on port 4000. Both servers must be running at the same time.
>
> `localhost:8080` / `127.0.0.1:8080` does **not** exist when running locally —
> that port is only used by the Docker nginx container.

---

## Project Structure

```
pivot-money-assign/
├── backend/
│   ├── data/                     # 3 source JSON files (bundled into image)
│   ├── src/
│   │   ├── server.js             # Express bootstrap
│   │   ├── routes/portfolio.js   # /api endpoints
│   │   ├── services/
│   │   │   ├── loader.js         # reads JSON files
│   │   │   ├── normalize.js      # source-specific -> common shape
│   │   │   ├── dedupe.js         # cross-source dedup
│   │   │   └── portfolio.js      # aggregation, KPIs, allocation
│   │   └── utils/dates.js        # date parsers (MF Central, AA epoch ms, ISO)
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx               # tabs + user selector
│   │   ├── api.js                # fetch helpers, formatters
│   │   └── components/           # cards, tables, donut, dedup evidence
│   ├── Dockerfile                # multi-stage build → nginx
│   ├── nginx.conf                # SPA + /api reverse-proxy
│   └── package.json
├── docker-compose.yml
└── README.md
```

---

## Backend API

| Method | Path                              | Description                                           |
| ------ | --------------------------------- | ----------------------------------------------------- |
| GET    | `/api/users`                      | All investor IDs (with email)                         |
| GET    | `/api/portfolio/:userId`          | Full portfolio (summary, holdings, txns, evidence)    |
| GET    | `/api/holdings/:userId`           | Deduplicated holdings + deposit accounts              |
| GET    | `/api/transactions/:userId`       | Deduplicated, unified transaction history             |
| GET    | `/api/orders`                     | Order Service stream (broker-side activity)           |
| GET    | `/api/integrity`                  | Global counts of kept vs. shadowed records            |

Every numeric field on the dashboard is computed from these endpoints, after
deduplication.

---

## Deduplication Strategy

> **Tie-break rule:** when the same record appears in both Account Aggregator and
> MF Central, the **AA copy is kept** and the MF Central copy is recorded as
> *shadowed*. Shadowed records are still returned by the API (and shown on the
> "Data Integrity" tab) for full auditability.

### Holdings

Same ISIN within a user's portfolio = same underlying instrument.

- **Mutual Funds** — keyed on `userId | ISIN`. AA holding wins on overlap.
- **Equity** — only in AA, no overlap to resolve.
- **Deposits** — only in AA, no overlap to resolve.

### Transactions

The hard part: AA reports **settlement / posted** dates while MF Central reports the
**transaction** date — they are typically **1 day apart**. AA also computes amount
as `units × NAV`, while MF Central reports the **paid amount** (incl. stamp duty),
so amounts also drift by a few rupees.

What *does* match exactly across both sources is the **unit count** (e.g. `9.618`
units appears verbatim in both the AA and MF Central record for the same SIP
purchase). Folio numbers can't be used as a key because AA masks them
(`XXXXXXXX7916`) while MF Central exposes the full folio.

The fingerprint used:

```
userId | ISIN | units(rounded to 3 dp) | action(BUY|SELL)
```

This is precise enough to reliably link the same purchase / redemption across
both sources without false positives. AA wins on overlap; the MF Central record
is shadowed.

Non-MF transactions (Equity, Deposit) only appear in one source so they pass
through unchanged.

### Action mapping

| Source                 | Class         | Field            | Mapping                              |
| ---------------------- | ------------- | ---------------- | ------------------------------------ |
| Account Aggregator     | Deposit       | `type`           | `DEBIT` → BUY  · `CREDIT` → SELL     |
| Account Aggregator     | Equity        | `type`           | `BUY` / `SELL` (passthrough)         |
| Account Aggregator     | Mutual Fund   | `type`           | `BUY` / `SELL` (passthrough)         |
| MF Central             | Mutual Fund   | `trxnSign`       | `+` → BUY  · `-` → SELL              |
| Order Service          | Mutual Fund   | `order_action`   | `REDEEM` → SELL  · else → BUY        |

---

## Net Worth Computation

```
Net Worth = Σ Deposit balances (AA)
          + Σ Equity holdings (AA, units × LTP)
          + Σ Mutual Fund holdings (deduped — AA wins, otherwise MF Central)
```

Order Service activity is shown on its own tab but **not** rolled into Net Worth.
Reasoning: orders represent broker-side intent (matched/payment_pending), use
ISINs that don't overlap with the holdings snapshots, and there is no NAV/unit
information to value them — so including them would either undercount (ignore
matched buys) or double-count (treat them as additional positions on top of AA).

---

## Features Implemented

### Total Portfolio Summary
- Aggregated **Net Worth** card
- **Cost basis** (from MF Central) and **unrealised P&L** (₹ + %)
- **Net Invested** (lifetime inflow − outflow, excluding deposits)
- Breakdown by asset class with instrument count

### Asset Allocation
- SVG donut chart by asset class (Deposit / Equity / Mutual Fund)
- Companion table with weight, value, item count
- **Issuer / AMC concentration** bar chart (where capital is deployed)

### Holdings
- One row per deduplicated position with: instrument, issuer, identifier (ISIN /
  folio / account), units, average cost, NAV / LTP, cost, current value, P&L
  (₹ + %), portfolio weight, source tag
- Records that survived a merge are tagged `merged ×N` to show provenance
- Separate **Deposit Accounts** table with bank, account ref, balance, as-of date

### Unified Transaction History
- Single deduplicated stream across MF Central + AA + Order-derived data
- Filters by **asset class** (All / MF / Equity / Deposit) and **action** (Buy / Sell)
- Each row shows source tag and `merged ×N` if the record absorbed duplicates
- Sorted by date desc

### Order Service Activity
- Status breakdown (matched / payment_pending) with counts and totals
- Filter by status, full order detail (UCC, scheme, ISIN, mode, amount, placed time)

### Data Integrity / Deduplication Evidence
- Counts: total ingested, kept, duplicates removed (per holdings + transactions)
- **Merged records** table showing kept-source + shadowed-sources for every
  deduped pair
- **Shadowed records** table showing every record that lost its dedup contest
  and which record replaced it — proof the merge actually happened
- Tie-break rule reminder up top

### Multi-investor support
- The bundled dataset has 7 investors; the dashboard exposes a selector so the
  same logic can be inspected for each `pivot_asgmt_user_*`

---

## Code Quality Notes

- **Modular backend** — `loader → normalize → dedupe → portfolio` are separate
  modules with single responsibilities and pure functions, so each step is
  unit-testable in isolation (no hidden globals beyond a tiny in-memory file
  cache).
- **Source-of-truth shape** — every record (holding/transaction) is reduced
  to the same flat schema regardless of origin, which is what makes
  cross-source dedup straightforward.
- **Audit trail** — dedup never silently drops data; the loser is preserved in
  `shadowed[]` and surfaced on the Data Integrity tab.
- **Frontend stays thin** — no global state library, no fetch library; one
  `App.jsx` orchestrates `/api` calls, components are presentational.

---

## Notes on the Sample Dataset

- The bundled JSON contains the **same 7 user records** with identical content
  (`pivot_asgmt_user_001` … `pivot_asgmt_user_007`). The dedup logic is keyed
  on `userId`, so each investor's view is correctly scoped — switching the
  investor selector exercises the same code path against fresh inputs.
- Per investor, **2 mutual fund holdings overlap** between AA and MF Central
  (`INF204K01XI3` Nippon LCF, `INF247L01445` Motilal Midcap) and **8
  mutual fund transactions overlap** (the 4 most recent SIP purchases for each
  of the two overlapping schemes).
- Across all 7 users the engine ingests 98 holdings + 812 transactions and
  removes 14 holding duplicates + 56 transaction duplicates — all visible on
  the Data Integrity tab.
