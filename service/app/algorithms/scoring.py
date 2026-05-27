"""Shared scoring primitives used by greedy and hungarian allocators."""

from __future__ import annotations

from app.algorithms.haversine import haversine_miles
from app.models.order import Order
from app.models.settings import ConstraintToggles
from app.models.truck import Truck

# Sentinel cost for infeasible (truck, order) pairings inside the cost matrix.
# Large enough that scipy.optimize.linear_sum_assignment will never select it
# unless every alternative is also infeasible.
INVALID_COST: float = 1.0e9


def _hhmm_to_minutes(hhmm: str) -> int:
    """Convert a ``HH:MM`` string to minutes-since-midnight."""
    if not hhmm:
        return 0
    h, m = hhmm.split(":")
    return int(h) * 60 + int(m)


def shift_covers(shift_start: str, shift_end: str, t: str) -> bool:
    """Return True iff ``t`` (HH:MM) falls inside ``[shift_start, shift_end)``.

    Handles overnight shifts where ``shift_end <= shift_start`` (e.g.
    ``22:00 -> 06:00``) by wrapping past midnight.

    If any field is missing/empty, the constraint is treated as not applicable
    (returns True) so existing data without shift / time still allocates.
    """
    if not shift_start or not shift_end or not t:
        return True
    start = _hhmm_to_minutes(shift_start)
    end = _hhmm_to_minutes(shift_end)
    now = _hhmm_to_minutes(t)
    if start == end:
        # Degenerate zero-length shift — treat as 24/7 rather than rejecting.
        return True
    if start < end:
        return start <= now < end
    # Overnight wrap: shift runs from ``start`` through midnight into ``end``.
    return now >= start or now < end


def is_valid_pair(
    truck: Truck,
    order: Order,
    toggles: ConstraintToggles | None = None,
) -> bool:
    """A (truck, order) pair is valid iff every *enforced* constraint passes.

    ``toggles`` lets the allocator turn each of the three default checks
    (availability, capacity, shift window) off independently for what-if
    analysis. When ``toggles`` is ``None`` we behave as if all three checks
    are enabled — that's what every test in the suite that constructs pairs
    directly expects, so default-call sites need no changes.
    """
    t = toggles or ConstraintToggles()
    if t.enforceAvailability and not truck.available:
        return False
    if t.enforceCapacity and truck.capacity < order.requiredCapacity:
        return False
    if t.enforceShiftWindow and not shift_covers(
        truck.shiftStart, truck.shiftEnd, order.requestedTime
    ):
        return False
    return True


def capacity_penalty(truck: Truck, order: Order) -> float:
    """Excess capacity that would be wasted if this truck served this order.

    Returned in the same units as truck capacity (tons). Negative excess means
    the truck cannot serve the order; we surface that as ``INVALID_COST`` in
    the cost matrix path instead of mixing semantics here.
    """
    return max(0.0, truck.capacity - order.requiredCapacity)


def empty_miles(truck: Truck, order: Order) -> float:
    return haversine_miles(
        truck.currentLatitude,
        truck.currentLongitude,
        order.pickupLatitude,
        order.pickupLongitude,
    )


def loaded_miles(order: Order) -> float:
    return haversine_miles(
        order.pickupLatitude,
        order.pickupLongitude,
        order.destinationLatitude,
        order.destinationLongitude,
    )


def time_penalty(truck: Truck, order: Order) -> float:
    """Hours between the truck's shift start and the order's requested time.

    Encourages assigning orders to trucks early in their shift (i.e. with
    fresh runway): the deeper an order sits into a shift, the larger the
    penalty grows. Overnight shifts (``shiftEnd <= shiftStart``) are handled
    by wrapping the difference past midnight, so a 23:30 order on a 22:00
    start shift returns ``1.5`` (not a negative).

    Missing shift-start or requested-time strings collapse to ``0.0`` so a
    nonzero ``orderTimeWeight`` doesn't blow up on incomplete data.
    """
    if not truck.shiftStart or not order.requestedTime:
        return 0.0
    start = _hhmm_to_minutes(truck.shiftStart)
    now = _hhmm_to_minutes(order.requestedTime)
    if now >= start:
        return (now - start) / 60.0
    # Order time falls before the shift start in clock-time terms — happens
    # when the shift wraps past midnight (e.g. 22:00 start, 03:00 order).
    return ((24 * 60 - start) + now) / 60.0


def priority_penalty(order: Order) -> float:
    """Penalty in the range ``0..4``: ``5 - priority`` clamped at ``0``.

    Priority-5 orders pay 0; priority-1 orders pay 4. Adding this to a cost
    function biases both algorithms toward serving higher-priority orders
    when the empty-miles math is close.
    """
    return float(max(0, 5 - order.priority))


def greedy_score(
    truck: Truck,
    order: Order,
    *,
    empty_w: float = 0.8,
    capacity_w: float = 0.2,
    time_w: float = 0.0,
    priority_w: float = 0.0,
) -> float:
    """Greedy score = weighted sum of the four cost terms.

    Defaults reproduce the original ``0.8 * emptyMiles + 0.2 * capacityPenalty``
    formula (time / priority terms default to zero) so unit tests and callers
    that don't pass the new keyword args see no behaviour change.
    """
    return (
        empty_w * empty_miles(truck, order)
        + capacity_w * capacity_penalty(truck, order)
        + time_w * time_penalty(truck, order)
        + priority_w * priority_penalty(order)
    )


def hungarian_cost(
    truck: Truck,
    order: Order,
    *,
    empty_w: float = 1.0,
    capacity_w: float = 1.0,
    time_w: float = 0.0,
    priority_w: float = 0.0,
    toggles: ConstraintToggles | None = None,
) -> float:
    """Hungarian cell cost = weighted sum of the four cost terms, or
    ``INVALID_COST`` for infeasible pairs.

    ``toggles`` is forwarded to ``is_valid_pair``; when omitted we enforce
    every check (matching the original behaviour). Defaults preserve the
    unweighted ``emptyMiles + capacityPenalty`` sum used before the settings
    system was introduced.
    """
    if not is_valid_pair(truck, order, toggles):
        return INVALID_COST
    return (
        empty_w * empty_miles(truck, order)
        + capacity_w * capacity_penalty(truck, order)
        + time_w * time_penalty(truck, order)
        + priority_w * priority_penalty(order)
    )
