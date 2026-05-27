# Fleet Resource Allocation Engine — User Guide

This guide describes how to use the web UI: navigation, typical workflows, and what each screen does. Screenshots are included so reviewers can preview the application on GitHub without running it locally.

For setup, API details, and algorithm theory, see the [project README](../README.md).

---

## Table of Contents

1. [Introduction](#introduction)
2. [Application shell](#application-shell)
3. [End-to-end user flows](#end-to-end-user-flows)
4. [Dashboard](#dashboard)
5. [Resources](#resources)
6. [Orders](#orders)
7. [Comparison](#comparison)
8. [Settings](#settings)
9. [Allocation algorithms (summary)](#allocation-algorithms-summary)
10. [Troubleshooting](#troubleshooting)

---

## Introduction

The **Fleet Resource Allocation Engine** is a demo application for assigning delivery trucks to orders around **Bangalore**. It minimizes **empty miles** (distance from a truck’s current location to an order’s pickup) while respecting availability, capacity, and shift windows.

On first start, the API service seeds **5 trucks** and **12 orders** designed to show a clear difference between the **Greedy** and **Hungarian** allocators.

### Prerequisites

| Component | URL | How to start |
|-----------|-----|--------------|
| API service | `http://127.0.0.1:8000` | See [README — Service](../README.md#service-api) |
| Web UI | `http://localhost:5173` | See [README — UI](../README.md#ui) |

The UI proxies `/api/*` to the API service during development. Both must be running for full functionality.

---

## Application shell

Every page shares the same header and navigation.

- **Title:** Fleet Resource Allocation Engine (with truck icon).
- **Context:** Bangalore Delivery Fleet (top right on larger screens).
- **Tabs:**

| Tab | Route | Purpose |
|-----|-------|---------|
| Dashboard | `/` | Run allocations, view KPIs, interactive map |
| Resources | `/resources` | Manage trucks |
| Orders | `/orders` | Manage delivery orders |
| Comparison | `/comparison` | Side-by-side Greedy vs Hungarian benchmark |
| Settings | `/settings` | Weights and feasibility constraints |

---

## End-to-end user flows

### Flow A — First-time demo

```mermaid
flowchart TD
    start[Start service and UI] --> resources[Resources: review trucks]
    resources --> orders[Orders: review orders]
    orders --> run[Dashboard: Run Greedy or Hungarian]
    run --> inspect[Inspect KPIs, Last Allocation, map]
    inspect --> compare[Comparison: Re-run Comparison]
    compare --> done[Optional: Settings then re-run on Dashboard]
```

1. Start the API service and UI (see [README Setup](../README.md#setup)).
2. Open **Resources** and skim the truck list (location, shift, capacity, capabilities).
3. Open **Orders** and skim delivery requests (source, destination, priority, requested time).
4. Go to **Dashboard** and click **Run Greedy Allocation** or **Run Hungarian Allocation**.
5. Review the eight KPI cards, the **Last allocation** summary, and the **Fleet map** (routes and assignment panel).
6. Open **Comparison** and use **Re-run Comparison** to see both algorithms on the same snapshot.
7. Optionally open **Settings**, change weights or constraints, **Save**, then run allocation again from the Dashboard.

### Flow B — What-if with settings

1. **Settings** → turn off a feasibility check or change algorithm weights → **Save**.
2. **Dashboard** → run Greedy or Hungarian again (settings apply on the next run).
3. **Comparison** → **Re-run Comparison** to quantify the impact vs the previous configuration.

**Note:** Settings are stored **in memory** on the API service. Restarting the service restores defaults.

---

## Dashboard

**Route:** `/`

![Fleet Dashboard](screenshots/dashboard.png)

The Dashboard is the operational home screen: fleet snapshot, allocation actions, and a map of trucks and routes.

### Toolbar actions

| Action | Description |
|--------|-------------|
| **Refresh** | Reloads metrics, trucks, orders, and the last persisted allocation from the API. |
| **Run Greedy Allocation** | Runs the greedy allocator on the full fleet, **persists** the result as “last allocation,” and refreshes the page. |
| **Run Hungarian Allocation** | Runs the Hungarian (global optimum) allocator, persists, and refreshes. |

While a run is in progress, the active button shows a loading state.

### KPI cards

Eight cards summarize fleet state and the **most recent persisted** allocation:

| Card | Meaning |
|------|---------|
| Total Trucks | Count of trucks; helper text shows how many are **available**. |
| Total Orders | Count of delivery orders in the system. |
| Assigned Orders | Orders matched to a truck in the last allocation. |
| Unassigned Orders | Orders with no feasible truck in the last allocation. |
| Total Empty Miles | Sum of empty legs for assigned pairs. |
| Average Empty Miles | Total empty miles ÷ assigned orders. |
| Total Loaded Miles | Sum of pickup→destination distances for assigned orders. |
| Fleet Utilization | Assigned orders ÷ available trucks (capped at 100%). |

### Last allocation

A banner below the cards shows:

- Which algorithm ran last (**greedy** or **hungarian**).
- When it was saved (India timezone).
- How many orders were assigned vs total.
- An example assignment line (truck, order, empty miles).

If no allocation has been run yet, this section indicates that.

### Fleet map

The map is centered on **Bangalore** and visualizes the last allocation (or the result of the run you just triggered).

**Markers**

- **Green truck icons** — truck current location (clustered when zoomed out).
- **Colored pins** — pickups and destinations for **assigned** orders (color per order).
- **Gray pins** — unassigned order pickups/destinations (when layer enabled).

**Routes**

- **Dotted lines** — empty miles (truck → pickup), same color as the order.
- **Solid lines** — loaded miles (pickup → destination), same color as the order.
- Route geometry follows roads when the OSRM routing service is reachable; otherwise straight-line fallback.

**Layers** (top-right panel)

Toggle visibility of:

- Trucks  
- Pickups  
- Destinations  
- Empty miles (routes)  
- Loaded miles (routes)  
- Unassigned orders  

**Interaction**

- Click a **truck** or **route** to open a popup and populate the **Assignment detail** side panel.
- The panel shows truck shift/capability, order priority and locations, and route metrics (empty, loaded, ratio).

---

## Resources

**Route:** `/resources`

![Fleet Resources](screenshots/resources.png)

Manage the truck fleet used by both allocation algorithms.

### Table columns

| Column | Description |
|--------|-------------|
| ID | System identifier (e.g. `truck-0001`). |
| Name | Display name (e.g. `MG-Road-01`). |
| Location | Named stop / hub (e.g. MG Road, Koramangala). |
| Shift | Working window (`shiftStart` – `shiftEnd`, same-day or overnight). |
| Capacity | Maximum load in tons. |
| Available | Whether the truck can be assigned (`Yes` / `No`). |
| Capabilities | Tags such as `express`, `refrigerated`, `oversized` (optional). |
| Actions | Edit or delete. |

### Actions

| Action | Description |
|--------|-------------|
| **Refresh** | Reload the truck list from the API. |
| **+ Add Truck** | Opens a dialog: name, location autocomplete, shift times, capacity, availability, capabilities. |
| **Edit (pencil)** | Update an existing truck. |
| **Delete (trash)** | Remove a truck after confirmation. |

Trucks marked **unavailable** are excluded from allocation when **Enforce availability** is on in Settings.

---

## Orders

**Route:** `/orders`

![Delivery Orders](screenshots/orders.png)

Manage delivery orders that trucks can be assigned to.

### Table columns

| Column | Description |
|--------|-------------|
| ID | System identifier (e.g. `order-0001`). |
| Source | Pickup location name. |
| Destination | Drop-off location name. |
| Capacity | Required capacity in tons. |
| Priority | 1 (lowest) to 5 (highest), shown as a colored badge. |
| Requested Time | Same-day time (`HH:MM`); used for shift matching. |
| Actions | Edit or delete. |

Coordinates for routing are stored in the API; the table focuses on human-readable names.

### Actions

| Action | Description |
|--------|-------------|
| **Refresh** | Reload orders from the API. |
| **+ Add Order** | Create order: source/destination autocompletes, capacity, priority, requested time. |
| **Edit / Delete** | Update or remove an order. |

---

## Comparison

**Route:** `/comparison`

The Comparison page runs **both** allocators on the current fleet **without** changing the Dashboard’s “last allocation.” It is the best place to decide which algorithm fits your scenario.

### Overview — summary and charts

![Algorithm Comparison overview](screenshots/comparison-overview.png)

**Toolbar**

- **Re-run Comparison** — Executes Greedy and Hungarian again on the latest trucks/orders and refreshes all widgets.

**Headline cards** (gradient)

- **Empty Mile Reduction** — Percent change in total empty miles (Hungarian vs Greedy).
- **Empty Miles Avoided** — Absolute miles saved.
- **Recommendation** — Suggests **Use Hungarian** or **Use Greedy** based on empty-mile performance (both may assign the same *count* of orders).

**Metric comparison cards** (six tiles)

Side-by-side values for: assigned orders, unassigned orders, total empty miles, average empty miles, total loaded miles, fleet utilization. **Hungarian wins** badges appear where that algorithm is better on empty-mile metrics.

**Charts**

- Empty miles (total and average per order).  
- Fleet utilization.  
- Assigned vs unassigned (stacked).  
- Total empty miles (simple bar).  

**Color convention:** blue = Greedy, orange = Hungarian.

### Detail — per order and explanations

![Comparison detail — per order and insights](screenshots/comparison-detail.png)

**Per-order comparison table**

| Column | Description |
|--------|-------------|
| Order ID | Order identifier. |
| Greedy Truck | Truck chosen by Greedy (blue chip), or — if unassigned. |
| Hungarian Truck | Truck chosen by Hungarian (orange chip), or —. |
| Greedy Empty / Hungarian Empty | Empty miles for that assignment. |
| Difference | Hungarian empty − Greedy empty (negative means Hungarian used fewer empty miles for that row). |

**Click a row** to load that order into the **Assignment Explanation** panels below.

**Assignment Explanation**

- **Greedy panel** — Assignment text, coordinates, empty/loaded distance, capacity usage, score, and formula breakdown when assigned.  
- **Hungarian panel** — Same for Hungarian, or an info message if that order was not assigned under Hungarian.

**Business Insights**

Bullet points summarizing the benchmark (e.g. total empty-mile reduction, orders re-routed to different trucks, how many orders remain unassigned due to constraints). These are **rule-based summaries** from the API, not generative AI.

---

## Settings

**Route:** `/settings`

![Allocation Settings](screenshots/settings.png)

Configure how Greedy and Hungarian score and filter truck–order pairs. Changes apply to the **next** allocation run after **Save**.

### Info banner

Settings live in memory on the API service and reset when the service restarts. After saving, re-run allocation from the **Dashboard** (or **Re-run Comparison**) to see the effect.

### Feasibility constraints

Hard checks applied **before** scoring. Each can be **Enforced** or **Ignored**:

| Toggle | When enforced |
|--------|----------------|
| **Enforce availability** | Only trucks with `available = true` can be assigned. |
| **Enforce capacity** | Truck capacity must be ≥ order `requiredCapacity`. |
| **Enforce shift window** | Order `requestedTime` must fall within the truck’s shift. |

If any toggle is off, a **warning** appears — assignments may violate real-world rules (intended for what-if analysis only).

**Reset section** restores all three toggles to defaults (all enforced).

### Greedy weights

Coefficients for the greedy score (default **0.8 / 0.2 / 0 / 0**):

| Weight | Effect |
|--------|--------|
| Empty miles | Prefer trucks closer to pickup. |
| Capacity penalty | Prefer right-sized trucks; penalize excess capacity. |
| Order time | Prefer trucks earlier in their shift (hours since shift start). |
| Priority | Penalize low-priority orders in the cost (Greedy still sorts by priority first). |

Live formula preview shows `score = …` with zero weights greyed out.

### Hungarian weights

Same four terms for the global cost matrix (default **1.0 / 1.0 / 0 / 0**).

### Save and reset

| Action | Description |
|--------|-------------|
| **Reset all to defaults** | Calls API reset; restores weights and constraints. |
| **Save** | Enabled when the form differs from the last saved server state; writes settings via `PUT /settings`. |

---

## Allocation algorithms (summary)

| Algorithm | Behavior | Best for |
|-----------|----------|----------|
| **Greedy** | Sorts orders by priority and time; assigns each to the best remaining truck locally. | Fast, explainable, online-style dispatch. |
| **Hungarian** | Builds a cost matrix and finds a **global** minimum-cost one-to-one matching. | Batch windows where total empty miles matter most. |

Both assign **at most one order per truck per run** in the current version.

Deeper technical detail: [Empty Mile Optimization Strategy](../README.md#empty-mile-optimization-strategy), [Configurable Allocation Settings](../README.md#configurable-allocation-settings), [Greedy vs Hungarian Analysis](../README.md#greedy-vs-hungarian-analysis).

---

## Troubleshooting

| Symptom | What to do |
|---------|------------|
| “Failed to load … Is the API service running?” | Start the service: `cd service`, activate venv, `python -m uvicorn app.main:app --reload --port 8000`. |
| Map shows straight lines only | OSRM demo server may be down; Haversine fallback is used. |
| Settings changes have no effect | Click **Save**, then re-run allocation on Dashboard or Comparison. |
| Settings reverted | API service was restarted; defaults are reloaded. |
| Images missing on GitHub | Ensure `docs/screenshots/*.png` is committed with `docs/USER_GUIDE.md`. |

---

## Screenshot index

| File | Screen |
|------|--------|
| `screenshots/dashboard.png` | Fleet Dashboard |
| `screenshots/resources.png` | Fleet Resources |
| `screenshots/orders.png` | Delivery Orders |
| `screenshots/comparison-overview.png` | Algorithm Comparison (summary) |
| `screenshots/comparison-detail.png` | Algorithm Comparison (detail) |
| `screenshots/settings.png` | Allocation Settings |
