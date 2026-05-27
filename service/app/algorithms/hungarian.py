"""Hungarian allocator backed by ``scipy.optimize.linear_sum_assignment``.

Builds an |trucks| x |orders| cost matrix where each cell is::

    cost[i][j] = empty_w    * emptyMiles(truck_i, order_j)
               + capacity_w * capacityPenalty(truck_i, order_j)
               + time_w     * timePenalty(truck_i, order_j)
               + priority_w * priorityPenalty(order_j)

All four weights come from the live allocation settings (defaults
``1.0 / 1.0 / 0.0 / 0.0`` reproduce the original two-term sum). Infeasible
pairings — those rejected by any *enforced* feasibility constraint — are
set to a very large sentinel ``INVALID_COST`` so the optimizer avoids them
unless every alternative is also infeasible. After solving the LSAP we
filter out any selections that fell back to the sentinel; those orders are
reported as unassigned with an explanation.
"""

from __future__ import annotations

import numpy as np
from scipy.optimize import linear_sum_assignment

from app.algorithms.scoring import (
    INVALID_COST,
    capacity_penalty,
    empty_miles,
    hungarian_cost,
    is_valid_pair,
    loaded_miles,
    shift_covers,
)

from app.models.assignment import AllocationMetrics, AllocationResponse, Assignment
from app.models.order import Order
from app.models.settings import AlgorithmWeights, ConstraintToggles
from app.models.truck import Truck
from app.services.settings import get_settings

ALGORITHM_NAME = "hungarian"


def _build_cost_matrix(
    trucks: list[Truck],
    orders: list[Order],
    *,
    weights: AlgorithmWeights,
    toggles: ConstraintToggles,
) -> np.ndarray:
    rows = len(trucks)
    cols = len(orders)
    matrix = np.full((rows, cols), INVALID_COST, dtype=float)
    for i, truck in enumerate(trucks):
        for j, order in enumerate(orders):
            matrix[i, j] = hungarian_cost(
                truck,
                order,
                empty_w=weights.emptyMilesWeight,
                capacity_w=weights.capacityPenaltyWeight,
                time_w=weights.orderTimeWeight,
                priority_w=weights.priorityWeight,
                toggles=toggles,
            )
    return matrix


def _explain_unassigned(
    order: Order,
    trucks: list[Truck],
    toggles: ConstraintToggles,
) -> str:
    """Mirror greedy's logic: only mention constraints that are enforced."""
    if not trucks:
        return f"Order {order.id}: no trucks in fleet."

    candidates: list[Truck] = list(trucks)

    if toggles.enforceAvailability:
        candidates = [t for t in candidates if t.available]
        if not candidates:
            return f"Order {order.id}: no available trucks."

    if toggles.enforceCapacity:
        capable = [t for t in candidates if t.capacity >= order.requiredCapacity]
        if not capable:
            return (
                f"Order {order.id}: no truck has capacity >= "
                f"{order.requiredCapacity} tons."
            )
        candidates = capable

    if toggles.enforceShiftWindow:
        on_shift = [
            t for t in candidates
            if shift_covers(t.shiftStart, t.shiftEnd, order.requestedTime)
        ]
        if not on_shift:
            return f"Order {order.id}: no truck on-shift at {order.requestedTime}."
        candidates = on_shift

    return f"Order {order.id}: pre-empted by a higher-value global assignment."


def allocate_hungarian(trucks: list[Truck], orders: list[Order]) -> AllocationResponse:
    settings = get_settings()
    weights = settings.hungarian
    toggles = settings.constraints

    if not trucks or not orders:
        return AllocationResponse(
            algorithm=ALGORITHM_NAME,
            assignments=[],
            unassignedOrderIds=[o.id for o in orders],
            metrics=AllocationMetrics(
                algorithm=ALGORITHM_NAME,
                totalOrders=len(orders),
                assignedOrders=0,
                unassignedOrders=len(orders),
                totalEmptyMiles=0.0,
                totalLoadedMiles=0.0,
                averageEmptyMiles=0.0,
                averageScore=0.0,
            ),
            explanations=[_explain_unassigned(o, trucks, toggles) for o in orders],
        )

    cost_matrix = _build_cost_matrix(trucks, orders, weights=weights, toggles=toggles)
    row_idx, col_idx = linear_sum_assignment(cost_matrix)

    assignments: list[Assignment] = []
    explanations: list[str] = []
    assigned_order_ids: set[str] = set()

    for r, c in zip(row_idx, col_idx):
        truck = trucks[r]
        order = orders[c]
        if not is_valid_pair(truck, order, toggles) or cost_matrix[r, c] >= INVALID_COST:
            continue

        empty = empty_miles(truck, order)
        loaded = loaded_miles(order)
        penalty = capacity_penalty(truck, order)
        score = float(cost_matrix[r, c])
        explanation = (
            f"Assigned {truck.id} ({truck.name}) to {order.id}: "
            f"emptyMiles={empty:.2f}, capacityPenalty={penalty:.2f} tons, "
            f"cost={score:.2f} ("
            f"{weights.emptyMilesWeight:g} * empty + "
            f"{weights.capacityPenaltyWeight:g} * penalty + "
            f"{weights.orderTimeWeight:g} * time + "
            f"{weights.priorityWeight:g} * priorityPenalty), "
            f"chosen by global LSAP optimum."
        )
        explanations.append(explanation)
        assignments.append(
            Assignment(
                orderId=order.id,
                truckId=truck.id,
                algorithm=ALGORITHM_NAME,
                emptyMiles=round(empty, 4),
                loadedMiles=round(loaded, 4),
                score=round(score, 4),
                explanation=explanation,
            )
        )
        assigned_order_ids.add(order.id)

    unassigned: list[str] = []
    for order in orders:
        if order.id not in assigned_order_ids:
            unassigned.append(order.id)
            explanations.append(_explain_unassigned(order, trucks, toggles))

    return AllocationResponse(
        algorithm=ALGORITHM_NAME,
        assignments=assignments,
        unassignedOrderIds=unassigned,
        metrics=_compute_metrics(assignments, orders),
        explanations=explanations,
    )


def _compute_metrics(
    assignments: list[Assignment], orders: list[Order]
) -> AllocationMetrics:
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
