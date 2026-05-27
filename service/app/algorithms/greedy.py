"""Greedy allocator.

For each order (sorted by descending priority, then earliest requested time):

1. Find all valid trucks under the currently *enforced* feasibility checks
   (availability, capacity, shift window — any of which may be turned off
   via the constraint toggles).
2. Compute a weighted score over up to four cost terms (empty miles,
   capacity penalty, time-since-shift-start, ``5 - priority``). Weights and
   toggles are pulled from the live allocation settings.
3. Assign the truck with the lowest score; mark it unavailable for the rest
   of this run so it cannot be double-booked.

Orders with no feasible truck are returned in ``unassignedOrderIds`` along
with a human-readable explanation describing why no truck matched.
"""

from __future__ import annotations

from app.algorithms.scoring import (
    capacity_penalty,
    empty_miles,
    greedy_score,
    is_valid_pair,
    loaded_miles,
    shift_covers,
)
from app.models.assignment import AllocationResponse, Assignment
from app.models.order import Order
from app.models.settings import AlgorithmWeights, ConstraintToggles
from app.models.truck import Truck
from app.services.settings import get_settings

ALGORITHM_NAME = "greedy"


def _order_sort_key(order: Order) -> tuple[int, str]:
    # Higher priority first, then earliest requestedTime first. HH:MM strings
    # sort lexicographically in the same order as the actual time of day, so
    # we can use them directly as the secondary key.
    return (-order.priority, order.requestedTime)


def _explain_assignment(
    truck: Truck,
    order: Order,
    empty: float,
    score: float,
    weights: AlgorithmWeights,
) -> str:
    penalty = capacity_penalty(truck, order)
    return (
        f"Assigned {truck.id} ({truck.name}) to {order.id}: "
        f"emptyMiles={empty:.2f}, capacityPenalty={penalty:.2f} tons, "
        f"score={score:.2f} ("
        f"{weights.emptyMilesWeight:g} * empty + "
        f"{weights.capacityPenaltyWeight:g} * penalty + "
        f"{weights.orderTimeWeight:g} * time + "
        f"{weights.priorityWeight:g} * priorityPenalty)."
    )


def _explain_unassigned(
    order: Order,
    trucks: list[Truck],
    toggles: ConstraintToggles,
) -> str:
    """Return a reason that respects which constraints are actually enforced.

    We walk the same checks ``is_valid_pair`` would walk, but only those that
    are enabled — so we never report e.g. "no available trucks" when
    availability is being ignored by the current run.
    """
    if not trucks:
        return f"Order {order.id}: no trucks in fleet."

    candidates: list[Truck] = list(trucks)

    if toggles.enforceAvailability:
        candidates = [t for t in candidates if t.available]
        if not candidates:
            return (
                f"Order {order.id}: no available trucks "
                f"(all {len(trucks)} trucks marked unavailable)."
            )

    if toggles.enforceCapacity:
        capable = [t for t in candidates if t.capacity >= order.requiredCapacity]
        if not capable:
            max_cap = max((t.capacity for t in candidates), default=0.0)
            return (
                f"Order {order.id}: no truck has capacity >= "
                f"{order.requiredCapacity} tons "
                f"({len(candidates)} candidates, max capacity {max_cap:.1f})."
            )
        candidates = capable

    if toggles.enforceShiftWindow:
        on_shift = [
            t for t in candidates
            if shift_covers(t.shiftStart, t.shiftEnd, order.requestedTime)
        ]
        if not on_shift:
            return (
                f"Order {order.id}: no truck on-shift at {order.requestedTime} "
                f"({len(candidates)} candidates rejected by shift window)."
            )
        candidates = on_shift

    return f"Order {order.id}: no feasible truck remaining (all candidates already assigned)."


def allocate_greedy(trucks: list[Truck], orders: list[Order]) -> AllocationResponse:
    # Snapshot the current settings once per run so a mid-run settings change
    # can't produce inconsistent scores or toggle interpretations.
    settings = get_settings()
    weights = settings.greedy
    toggles = settings.constraints

    assignments: list[Assignment] = []
    unassigned: list[str] = []
    explanations: list[str] = []

    remaining_trucks: dict[str, Truck] = {t.id: t for t in trucks}

    for order in sorted(orders, key=_order_sort_key):
        best_id: str | None = None
        best_score = float("inf")
        best_empty = 0.0

        for truck in remaining_trucks.values():
            if not is_valid_pair(truck, order, toggles):
                continue
            score = greedy_score(
                truck,
                order,
                empty_w=weights.emptyMilesWeight,
                capacity_w=weights.capacityPenaltyWeight,
                time_w=weights.orderTimeWeight,
                priority_w=weights.priorityWeight,
            )
            if score < best_score:
                best_score = score
                best_id = truck.id
                best_empty = empty_miles(truck, order)

        if best_id is None:
            unassigned.append(order.id)
            explanations.append(_explain_unassigned(order, trucks, toggles))
            continue

        truck = remaining_trucks.pop(best_id)
        loaded = loaded_miles(order)
        explanation = _explain_assignment(truck, order, best_empty, best_score, weights)
        explanations.append(explanation)
        assignments.append(
            Assignment(
                orderId=order.id,
                truckId=truck.id,
                algorithm=ALGORITHM_NAME,
                emptyMiles=round(best_empty, 4),
                loadedMiles=round(loaded, 4),
                score=round(best_score, 4),
                explanation=explanation,
            )
        )

    return AllocationResponse(
        algorithm=ALGORITHM_NAME,
        assignments=assignments,
        unassignedOrderIds=unassigned,
        metrics=_compute_metrics(assignments, orders),
        explanations=explanations,
    )


def _compute_metrics(assignments: list[Assignment], orders: list[Order]):
    from app.models.assignment import AllocationMetrics

    assigned = len(assignments)
    total_orders = len(orders)
    total_empty = sum(a.emptyMiles for a in assignments)
    total_loaded = sum(a.loadedMiles for a in assignments)
    total_score = sum(a.score for a in assignments)

    return AllocationMetrics(
        algorithm=ALGORITHM_NAME,
        totalOrders=total_orders,
        assignedOrders=assigned,
        unassignedOrders=total_orders - assigned,
        totalEmptyMiles=round(total_empty, 4),
        totalLoadedMiles=round(total_loaded, 4),
        averageEmptyMiles=round(total_empty / assigned, 4) if assigned else 0.0,
        averageScore=round(total_score / assigned, 4) if assigned else 0.0,
    )
