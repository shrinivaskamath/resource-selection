# Fleet Resource Allocation Engine

> Truck delivery fleet optimization — assign trucks to delivery orders while **minimizing empty miles**.

A full-stack application that compares two allocation strategies (Greedy and Hungarian) for a city-scale delivery fleet, with a live dashboard, an interactive Bangalore-centered map, and a side-by-side benchmark page showing where the optimal solver actually saves money.

For screenshots and step-by-step UI flows, see the [User Guide](docs/USER_GUIDE.md).

---

## Table of Contents

1. [Architecture](#architecture)
2. [Tech Stack](#tech-stack)
3. [Setup](#setup)
4. [API Documentation](#api-documentation)
5. [Empty Mile Optimization Strategy](#empty-mile-optimization-strategy)
6. [Configurable Allocation Settings](#configurable-allocation-settings)
7. [Greedy vs Hungarian Analysis](#greedy-vs-hungarian-analysis)
8. [Tradeoffs](#tradeoffs)
9. [Future Enhancements](#future-enhancements)
10. [Testing](#testing)
11. [Project Structure](#project-structure)
12. [User Guide](docs/USER_GUIDE.md)

---

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[React + Vite SPA]
        UI --> Pages{{Pages}}
        Pages --> Dashboard
        Pages --> Resources
        Pages --> Orders
        Pages --> Comparison
        Pages --> Settings
        Pages --> FleetMap[Fleet Map<br/>react-leaflet + clustering]
    end

    subgraph FastAPI[FastAPI Backend]
        API[REST API<br/>/trucks /orders /allocation /metrics /settings /routes]
        API --> Storage[(In-Memory Store)]
        API --> SettingsSvc[Settings singleton<br/>weights + constraints]
        API --> Algos[Allocation Algorithms]
        Algos --> Greedy
        Algos --> Hungarian
        Hungarian --> SciPy[scipy.optimize.linear_sum_assignment]
        SettingsSvc --> Greedy
        SettingsSvc --> Hungarian
        API --> MetricsSvc[Metrics Service]
        API --> CompareSvc[Comparison Service]
        CompareSvc --> Greedy
        CompareSvc --> Hungarian
        API --> RoutingSvc[Routing Service<br/>OSRM + cache + Haversine fallback]
    end

    UI -->|axios JSON| API
    FleetMap -->|OSM tiles| OSM[OpenStreetMap]
    RoutingSvc -->|HTTP| OSRM[OSRM demo server]
```

**Request flow for an allocation run:**

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Dashboard (React)
    participant API as FastAPI
    participant Store as InMemoryStore
    participant Alg as Allocator

    U->>FE: Click "Run Hungarian"
    FE->>API: POST /allocation/hungarian
    API->>Store: list trucks + orders
    API->>Alg: allocate_hungarian(trucks, orders)
    Alg->>Alg: build |T|×|O| cost matrix
    Alg->>Alg: scipy linear_sum_assignment
    Alg-->>API: AllocationResponse
    API->>Store: save_allocation(result)
    API-->>FE: AllocationResponse
    FE->>API: GET /metrics, /trucks, /orders, /allocation/last (parallel)
    FE->>U: re-render cards + map polylines
```

---

## Tech Stack

| Layer | Tech |
|---|---|
| UI (`ui/`) | React 18, Vite 6, TypeScript 5, Material UI 6, React Router 6, Axios, react-leaflet 4, react-leaflet-cluster, Recharts 2 |
| Service (`service/`) | FastAPI, Pydantic v2, Uvicorn, SciPy (Hungarian solver), NumPy, httpx (OSRM client) |
| Tests | pytest, pytest-cov, httpx, FastAPI `TestClient` |
| Map | OpenStreetMap tiles via Leaflet, OSRM demo server for road routing (with Haversine fallback) |

---

## Setup

### Prerequisites

- Python 3.10+
- Node.js 18+ (Node 20+ preferred)
- Windows / macOS / Linux

### Service (API)

```powershell
cd service
python -m venv .venv
.\.venv\Scripts\activate              # Windows
# source .venv/bin/activate           # macOS / Linux
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```

- API base URL: `http://127.0.0.1:8000`
- Interactive docs: `http://127.0.0.1:8000/docs`
- Seed data loads automatically: **5 trucks + 12 orders** around Bangalore, curated to highlight the difference between Greedy and Hungarian.

### UI

```powershell
cd ui
npm install
npm run dev
```

- App URL: `http://localhost:5173`
- The dev server proxies `/api/*` to `http://127.0.0.1:8000/*`.

### Running tests

```powershell
cd service
pytest --cov=app --cov-report=term-missing
```

Coverage is enforced ≥ 80 % by `service/pyproject.toml` (`fail_under = 80`).

---

## API Documentation

All requests/responses are JSON. Lat/lon are decimal degrees. Miles are statute miles.

### Trucks

| Method | Path | Description |
|---|---|---|
| `GET` | `/trucks` | List all trucks |
| `POST` | `/trucks` | Create a truck |
| `PUT` | `/trucks/{id}` | Partial update |
| `DELETE` | `/trucks/{id}` | Delete |

**`Truck`** — `{ id, name, currentLatitude, currentLongitude, locationName, capacity, available, capabilities[], shiftStart, shiftEnd }`

`shiftStart` / `shiftEnd` are `HH:MM` strings (24-hour). Overnight shifts (`shiftEnd <= shiftStart`, e.g. `22:00 → 06:00`) are supported and wrap past midnight.

### Orders

| Method | Path | Description |
|---|---|---|
| `GET` | `/orders` | List all orders |
| `POST` | `/orders` | Create an order |
| `PUT` | `/orders/{id}` | Partial update |
| `DELETE` | `/orders/{id}` | Delete |

**`Order`** — `{ id, pickupLatitude, pickupLongitude, destinationLatitude, destinationLongitude, sourceLocationName, destinationLocationName, requiredCapacity, priority (1–5), requestedTime }`

`requestedTime` is a same-day `HH:MM` string — the system assumes single-day allocation so date is not part of the model.

### Allocation

| Method | Path | Description |
|---|---|---|
| `POST` | `/allocation/greedy` | Run the greedy allocator, persist result |
| `POST` | `/allocation/hungarian` | Run the Hungarian allocator, persist result |
| `POST` | `/allocation/compare` | Run both, return side-by-side analysis (does **not** persist) |
| `GET` | `/allocation/last` | Most recently persisted run, or `null` |

All `POST` endpoints accept an optional body `{ orderIds?: string[], truckIds?: string[] }` to scope the run to a subset. Each run snapshots the current settings (weights + constraint toggles) once at the start, so a mid-run settings change cannot produce inconsistent scores.

**`AllocationResponse`** — `{ algorithm, assignments[], unassignedOrderIds[], metrics, explanations[] }`

**`Assignment`** — `{ orderId, truckId, algorithm, emptyMiles, loadedMiles, score, explanation }`

### Metrics

| Method | Path | Description |
|---|---|---|
| `GET` | `/metrics` | Fleet snapshot + metrics derived from the last allocation |

**`FleetMetrics`** — `{ totalTrucks, availableTrucks, totalOrders, hasAllocation, lastAlgorithm, lastAllocationAt, assignedOrders, unassignedOrders, totalEmptyMiles, averageEmptyMiles, totalLoadedMiles, utilizationPercentage }`

### Settings

| Method | Path | Description |
|---|---|---|
| `GET` | `/settings` | Current allocation settings (weights + constraint toggles) |
| `PUT` | `/settings` | Partial update — any of `greedy`, `hungarian`, `constraints` may be omitted |
| `POST` | `/settings/reset` | Restore defaults |

**`AllocationSettings`** — `{ greedy: AlgorithmWeights, hungarian: AlgorithmWeights, constraints: ConstraintToggles }`

**`AlgorithmWeights`** — `{ emptyMilesWeight, capacityPenaltyWeight, orderTimeWeight, priorityWeight }` (all `>= 0`).

**`ConstraintToggles`** — `{ enforceAvailability, enforceCapacity, enforceShiftWindow }` (all `bool`, default `true`).

Settings live in a process-local singleton and reset to defaults when the service restarts.

### Routes

| Method | Path | Description |
|---|---|---|
| `POST` | `/routes/batch` | Resolve a batch of segments to road-following polylines via OSRM (cached in-memory; falls back to a straight Haversine line on error) |

Used by the Fleet Map to draw actual road-following routes instead of straight lines.

---

## Empty Mile Optimization Strategy

### What is an "empty mile"?

```
Truck Current Location ──────► Pickup Location ──────► Destination
        (empty miles)                  (loaded miles)
```

- **Empty miles**: the truck moves but isn't carrying paying cargo. Pure cost.
- **Loaded miles**: revenue-generating distance.

For a fixed set of orders, **loaded miles are roughly invariant** across allocation strategies — every chosen order has to make its pickup→destination trip. Empty miles, however, are entirely a function of *which truck* you send to *which pickup*. That is the optimization lever.

### Haversine distance

We use the great-circle Haversine formula on the WGS-84 mean radius (3958.7613 mi) for all distance calculations. This is accurate to about 0.5 % for city-scale Bangalore distances and avoids the latency / quota cost of a routing API for this prototype. The optimizer is agnostic — swapping in OSRM/Google Distance Matrix later only requires replacing `app/algorithms/haversine.py` and recomputing costs.

### Feasibility constraints

A `(truck, order)` pair is **feasible** iff every *enforced* check passes:

1. `truck.available is True` — when `enforceAvailability` is on.
2. `truck.capacity >= order.requiredCapacity` — when `enforceCapacity` is on.
3. The truck's shift covers `order.requestedTime` — when `enforceShiftWindow` is on. Overnight shifts (`22:00 → 06:00`) wrap past midnight; the end of the shift is exclusive.

Each check can be turned off from the Settings page for what-if analysis. Infeasible pairs are excluded from greedy candidates and assigned `INVALID_COST = 1e9` in the Hungarian cost matrix.

### Scoring

Four cost terms feed both algorithms. Weights are configurable per-algorithm (see [Configurable Allocation Settings](#configurable-allocation-settings)); zero disables a term.

| Component | Formula |
|---|---|
| Empty distance | `haversine(truck_loc, pickup)` |
| Capacity penalty | `max(0, truck.capacity − order.requiredCapacity)` |
| Time penalty | hours since `truck.shiftStart` at `order.requestedTime` (handles overnight wrap) |
| Priority penalty | `max(0, 5 − order.priority)` (range `0..4`) |
| **Greedy score** | `e·empty + c·capacity + t·time + p·priorityPenalty` (defaults `0.8 / 0.2 / 0 / 0`) |
| **Hungarian cell** | same weighted sum, defaults `1.0 / 1.0 / 0 / 0`, or `INVALID_COST` if infeasible |

The capacity penalty discourages over-assigning a 25-ton truck to a 1-ton order when a 3-ton truck is also available, which keeps big rigs free for big loads. The optional `time` and `priority` terms encourage assigning orders to trucks early in their shift, and biasing the global LSAP toward higher-priority orders respectively — both are off by default to preserve the original behaviour.

### Business proxies surfaced on the dashboard

- `utilizationPercentage = assignedOrders / availableTrucks × 100` (clamped to 100 %)

---

## Configurable Allocation Settings

The Settings page (and `/settings` API) exposes every knob the allocator uses, in two groups:

### Weights (per algorithm)

| Field | Default (greedy / hungarian) | What it does |
|---|---|---|
| `emptyMilesWeight` | `0.8 / 1.0` | Higher = prefer trucks closer to pickup. |
| `capacityPenaltyWeight` | `0.2 / 1.0` | Higher = prefer right-sized trucks; penalises wasted tons. |
| `orderTimeWeight` | `0.0 / 0.0` | Multiplied by hours-since-shift-start. Higher = prefer trucks fresh into their shift. |
| `priorityWeight` | `0.0 / 0.0` | Multiplied by `5 − order.priority`. Higher = bias toward high-priority orders. |

`priorityWeight > 0` is the first time Hungarian actually rewards higher-priority orders directly in its objective — Greedy still uses `priority` to pre-sort the order list as well.

### Constraint toggles (apply to both algorithms)

| Toggle | Effect when OFF |
|---|---|
| `enforceAvailability` | A truck marked `available=false` can still be assigned. |
| `enforceCapacity` | A truck with `capacity < order.requiredCapacity` can still be assigned. |
| `enforceShiftWindow` | A truck whose shift does not cover `order.requestedTime` can still be assigned. |

Disabling a check removes that line from `is_valid_pair` for the run. The Settings page surfaces a warning banner whenever any check is off. Defaults are all `true`, so by default the system behaves exactly as before the toggles existed.

### Lifetime

Settings live in a process-local singleton (`app.services.settings`). They are not persisted — restarting the service wipes overrides back to defaults. Tests use an autouse `reset_settings()` fixture so cross-test leakage is impossible.

---

## Greedy vs Hungarian Analysis

### Greedy

```
sort orders by (priority desc, requestedTime asc)
for each order:
    candidates = [t for t in remaining_trucks if is_valid_pair(t, order)]
    best = argmin(candidates, score)
    assign best, remove best from pool
```

- O(|orders| × |trucks|) work.
- Locally optimal at every step but **myopic**: an order that "wins" the closest truck can leave another order with an unnecessarily long empty-miles leg.
- Honours order priority by sorting first.

### Hungarian

```
build cost_matrix[|trucks|][|orders|]
    cost[i][j] = emptyMiles + capacityPenalty   (or INVALID_COST)
row_idx, col_idx = scipy.optimize.linear_sum_assignment(cost_matrix)
filter out matches that landed on INVALID_COST
```

- Solves the Linear Sum Assignment Problem in O(n³) (Kuhn–Munkres / Jonker–Volgenant).
- Returns the **provably minimum-total-cost** one-to-one assignment.
- SciPy handles rectangular matrices natively, so unequal truck and order counts are fine.

### Example output on the curated 5-truck / 12-order demo seed

```text
Greedy:    assigned=5/12  total empty=12.73 mi  util=100 %
Hungarian: assigned=5/12  total empty= 1.26 mi  util=100 %

Empty Mile Reduction: 90.1 %
Empty Miles Avoided:  ≈ 11.47 mi per dispatch cycle
```

The seed (`service/app/services/seed.py`) is engineered to expose the
algorithms' philosophies:

- **Greedy assigns priority-5 orders first.** They sit in *corridors* between
  two trucks, so greedy consumes all three inner-city trucks (T1 MG-Road,
  T2 Koramangala, T3 Indiranagar) on ~1-mile empty trips. Then it scrambles
  the remaining priority-3 orders to whichever truck is left — typically 5+
  empty miles away.
- **Hungarian sees the global picture.** Several priority-3 orders are
  placed *exactly on top of* specific trucks (~0 mi empty). Hungarian parks
  each truck on its co-located order and pays ~0 empty miles per match.
  Hungarian's total empty miles drop by an order of magnitude.

Both algorithms assign the same *count* of orders (5 = number of trucks),
but they pick different orders, which is the core trade-off:

| Algorithm | Priority orders served | Empty miles |
|---|---|---|
| Greedy | 4 of 4 priority-≥4 orders | 12.73 mi |
| Hungarian | 0 of 4 priority-≥4 orders | 1.26 mi |

In a real fleet operation you would combine the two: Greedy for online
per-order dispatch on high-priority requests, then a Hungarian re-balance
on a slower cadence. See [Future Enhancements](#future-enhancements).

---

## Tradeoffs

| Dimension | Greedy | Hungarian |
|---|---|---|
| Optimality (empty miles) | Local optimum | **Global optimum** |
| Time complexity | O(n²) | O(n³) |
| Wall-clock @ 20×50 | < 1 ms | ~ 2 ms |
| Wall-clock @ 1000×5000 | ~50 ms | ~ 4 s |
| Honours priority order | Yes (explicit sort) | Indirectly (via cost) |
| Handles capacity constraint | Filter before scoring | `INVALID_COST` sentinel |
| Explainability | High — "we picked the truck with the lowest score available *at that moment*" | Medium — "the global LSAP found this to be the joint optimum" |
| Online / streaming friendly | **Yes** — can run per-order as orders arrive | No — needs the full batch |
| Dependency footprint | Stdlib only | SciPy + NumPy (~50 MB wheels) |

**When to use which:**

- Greedy when orders arrive continuously and you need O(ms) per-order dispatch decisions.
- Hungarian for batch dispatch windows (e.g. every 15 minutes) where you can afford the global re-optimization and the empty-mile savings dwarf the compute cost.
- In practice: greedy for the *online* path, Hungarian on a slower cadence to re-balance.

---

## Future Enhancements

- **Real road distances** — swap Haversine for OSRM or Google Distance Matrix for actual driving distance and ETA.
- **Multi-leg trips** — let one truck serve N orders in a tour. Becomes a Capacitated Vehicle Routing Problem (CVRP); use OR-Tools.
- **Time windows** — incorporate `requestedTime`, service durations, and shift constraints.
- **Stochastic demand** — re-optimize when new orders or breakdowns arrive; rolling-horizon Hungarian or Adaptive Large Neighbourhood Search.
- **Persistence layer** — replace in-memory store with Postgres + Alembic migrations.
- **Auth & multi-tenant** — fleet operators each scoped by an `org_id`.
- **Map clustering** — Leaflet marker clustering plugin once we exceed ~500 markers.
- **Bundle splitting** — code-split Recharts and Leaflet routes to bring initial bundle under 500 KB.
- **CI/CD** — GitHub Actions workflow running `pytest --cov` + `npm run build` + Playwright smoke tests.
- **Observability** — Prometheus metrics on `/allocation/*` latencies and assignment quality over time.

---

## Testing

```text
service/tests/
  test_haversine.py           # geometry, validation, antipodes
  test_scoring.py             # capacity, availability, shift coverage, time/priority penalties,
                              # constraint-toggle behaviour, 4-term score formula
  test_greedy.py              # empty inputs, constraints, priority sort, metrics
  test_hungarian.py           # optimality, one-to-one, rectangular matrices
  test_metrics.py             # utilization & /metrics endpoint
  test_comparison.py          # diff signs, percentages, no-persist contract
  test_api_allocation.py      # POST /allocation/{greedy,hungarian,last}
  test_routing.py             # OSRM client, coordinate flipping, cache hits, fallback
  test_settings.py            # settings singleton + /settings round-trips,
                              # constraint toggles changing concrete allocations,
                              # extra cost terms (orderTime / priority) flipping choices
```

Run them:

```powershell
cd service
pytest --cov=app --cov-report=term-missing
```

Latest snapshot: **138 tests passing.** The 80 % `fail_under` threshold is enforced by `service/pyproject.toml`.

---

## Project Structure

```
resource-selection/
├── service/                        # FastAPI API (formerly backend/)
│   ├── app/
│   │   ├── algorithms/
│   │   │   ├── haversine.py        # Great-circle distance utility
│   │   │   ├── scoring.py          # Shared validity + scoring primitives
│   │   │   ├── greedy.py           # Greedy allocator
│   │   │   └── hungarian.py        # SciPy-backed Hungarian allocator
│   │   ├── api/
│   │   │   ├── trucks.py           # CRUD
│   │   │   ├── orders.py           # CRUD
│   │   │   ├── allocation.py       # /allocation/{greedy,hungarian,compare,last}
│   │   │   ├── metrics.py          # GET /metrics
│   │   │   ├── settings.py         # GET/PUT/POST /settings
│   │   │   └── routes.py           # POST /routes/batch (OSRM)
│   │   ├── models/
│   │   │   ├── truck.py
│   │   │   ├── order.py
│   │   │   ├── assignment.py
│   │   │   ├── metrics.py
│   │   │   ├── comparison.py
│   │   │   ├── settings.py
│   │   │   └── routing.py
│   │   ├── services/
│   │   │   ├── storage.py          # InMemoryStore + last_allocation
│   │   │   ├── seed.py             # Bangalore-area seed data
│   │   │   ├── metrics.py          # Fleet metrics (counts, utilization)
│   │   │   ├── comparison.py       # Side-by-side analysis
│   │   │   ├── settings.py         # Allocation weights + constraint toggles
│   │   │   └── routing.py          # OSRM proxy + cache
│   │   └── main.py
│   ├── tests/                      # pytest suite (see above)
│   ├── requirements.txt
│   ├── requirements-dev.txt
│   └── pyproject.toml              # pytest + coverage config
└── ui/                             # React SPA (formerly frontend/)
    └── src/
        ├── pages/
        │   ├── DashboardPage.tsx     # Cards + map + run buttons
        │   ├── ResourcesPage.tsx     # Truck CRUD
        │   ├── OrdersPage.tsx        # Order CRUD
        │   ├── ComparisonPage.tsx    # Side-by-side + charts + insights
        │   └── SettingsPage.tsx      # Weights + constraint toggles
        ├── components/
        │   ├── Layout.tsx
        │   ├── MetricCard.tsx
        │   ├── MetricComparisonCard.tsx
        │   ├── AssignmentExplanationPanel.tsx
        │   ├── FleetMap.tsx          # react-leaflet + OSM + OSRM routes
        │   ├── TruckFormDialog.tsx
        │   ├── OrderFormDialog.tsx
        │   ├── ConfirmDeleteDialog.tsx
        │   └── fleetmap/             # Map legend, layers, side panel, icons
        ├── services/
        │   ├── api.ts                # Shared axios instance
        │   ├── truckService.ts
        │   ├── orderService.ts
        │   ├── allocationService.ts
        │   ├── metricsService.ts
        │   ├── comparisonService.ts
        │   ├── settingsService.ts
        │   └── routingService.ts
        └── types/
            ├── truck.ts
            ├── order.ts
            ├── allocation.ts
            ├── metrics.ts
            ├── comparison.ts
            ├── settings.ts
            └── routing.ts
```
