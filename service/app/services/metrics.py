"""Fleet metrics service.

Combines a live snapshot of the fleet (truck/order counts, availability) with
the results of the most recent allocation run that was persisted in the store.
If no allocation has been run, the assignment-derived fields are zero.

Heuristics
----------

``utilizationPercentage``
    Share of available trucks that received an assignment in the last run::

        assignedOrders / availableTrucks * 100

    Clamped to [0, 100]. Returns 0 when no trucks are available.
"""

from __future__ import annotations

from app.models.metrics import FleetMetrics
from app.services.storage import InMemoryStore


def _utilization_percentage(assigned_orders: int, available_trucks: int) -> float:
    if available_trucks <= 0:
        return 0.0
    pct = (assigned_orders / available_trucks) * 100.0
    return round(min(100.0, max(0.0, pct)), 2)


def build_metrics(store: InMemoryStore) -> FleetMetrics:
    total_trucks = len(store.trucks)
    available_trucks = sum(1 for t in store.trucks.values() if t.available)
    total_orders = len(store.orders)

    last = store.last_allocation
    if last is None:
        return FleetMetrics(
            totalTrucks=total_trucks,
            availableTrucks=available_trucks,
            totalOrders=total_orders,
            hasAllocation=False,
            lastAlgorithm=None,
            lastAllocationAt=None,
            assignedOrders=0,
            unassignedOrders=total_orders,
            totalEmptyMiles=0.0,
            averageEmptyMiles=0.0,
            totalLoadedMiles=0.0,
            utilizationPercentage=0.0,
        )

    m = last.metrics
    return FleetMetrics(
        totalTrucks=total_trucks,
        availableTrucks=available_trucks,
        totalOrders=total_orders,
        hasAllocation=True,
        lastAlgorithm=last.algorithm,
        lastAllocationAt=store.last_allocation_at,
        assignedOrders=m.assignedOrders,
        unassignedOrders=m.unassignedOrders,
        totalEmptyMiles=m.totalEmptyMiles,
        averageEmptyMiles=m.averageEmptyMiles,
        totalLoadedMiles=m.totalLoadedMiles,
        utilizationPercentage=_utilization_percentage(m.assignedOrders, available_trucks),
    )
