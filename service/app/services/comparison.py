"""Side-by-side comparison of the Greedy and Hungarian allocators.

The service runs both algorithms against the same inputs, then layers a
per-order diff and a summary of business-relevant deltas (empty-mile
reduction) on top of the raw allocation responses.

The comparison is purely analytical: it does **not** persist either run in the
store, so it can be invoked at any time without disturbing the dashboard's
"last allocation" view of the map.
"""

from __future__ import annotations

from app.algorithms.greedy import allocate_greedy
from app.algorithms.hungarian import allocate_hungarian
from app.models.assignment import AllocationResponse, Assignment
from app.models.comparison import (
    AllocationComparison,
    ComparisonSummary,
    PerOrderDiff,
)
from app.models.order import Order
from app.models.truck import Truck


def _index_assignments(response: AllocationResponse) -> dict[str, Assignment]:
    return {a.orderId: a for a in response.assignments}


def _utilization_pct(assigned: int, available_trucks: int) -> float:
    if available_trucks <= 0:
        return 0.0
    return round(min(100.0, (assigned / available_trucks) * 100.0), 2)


def _build_per_order(
    orders: list[Order],
    greedy_idx: dict[str, Assignment],
    hungarian_idx: dict[str, Assignment],
) -> list[PerOrderDiff]:
    rows: list[PerOrderDiff] = []
    for order in orders:
        g = greedy_idx.get(order.id)
        h = hungarian_idx.get(order.id)

        greedy_empty = g.emptyMiles if g else None
        hungarian_empty = h.emptyMiles if h else None

        if greedy_empty is not None and hungarian_empty is not None:
            diff = round(greedy_empty - hungarian_empty, 4)
        else:
            diff = None

        same = g is not None and h is not None and g.truckId == h.truckId

        rows.append(
            PerOrderDiff(
                orderId=order.id,
                greedyTruckId=g.truckId if g else None,
                hungarianTruckId=h.truckId if h else None,
                greedyEmptyMiles=greedy_empty,
                hungarianEmptyMiles=hungarian_empty,
                difference=diff,
                sameAssignment=same,
            )
        )
    return rows


def _summary(
    trucks: list[Truck],
    orders: list[Order],
    greedy: AllocationResponse,
    hungarian: AllocationResponse,
) -> ComparisonSummary:
    available_trucks = sum(1 for t in trucks if t.available)

    if greedy.metrics.totalEmptyMiles > 0:
        empty_reduction = (
            (greedy.metrics.totalEmptyMiles - hungarian.metrics.totalEmptyMiles)
            / greedy.metrics.totalEmptyMiles
            * 100.0
        )
    else:
        empty_reduction = 0.0

    avoided_empty = max(
        0.0, greedy.metrics.totalEmptyMiles - hungarian.metrics.totalEmptyMiles
    )

    return ComparisonSummary(
        totalOrders=len(orders),
        availableTrucks=available_trucks,
        greedyAssigned=greedy.metrics.assignedOrders,
        hungarianAssigned=hungarian.metrics.assignedOrders,
        greedyTotalEmptyMiles=greedy.metrics.totalEmptyMiles,
        hungarianTotalEmptyMiles=hungarian.metrics.totalEmptyMiles,
        greedyTotalLoadedMiles=greedy.metrics.totalLoadedMiles,
        hungarianTotalLoadedMiles=hungarian.metrics.totalLoadedMiles,
        greedyUtilizationPercentage=_utilization_pct(
            greedy.metrics.assignedOrders, available_trucks
        ),
        hungarianUtilizationPercentage=_utilization_pct(
            hungarian.metrics.assignedOrders, available_trucks
        ),
        emptyMileReductionPct=round(empty_reduction, 2),
        avoidedEmptyMiles=round(avoided_empty, 4),
    )


def compare_allocations(
    trucks: list[Truck], orders: list[Order]
) -> AllocationComparison:
    greedy = allocate_greedy(trucks, orders)
    hungarian = allocate_hungarian(trucks, orders)

    per_order = _build_per_order(
        orders,
        _index_assignments(greedy),
        _index_assignments(hungarian),
    )
    summary = _summary(trucks, orders, greedy, hungarian)

    return AllocationComparison(
        greedy=greedy,
        hungarian=hungarian,
        perOrder=per_order,
        summary=summary,
    )
