"""Pydantic models for the in-memory allocation settings.

These mirror the constants currently hard-coded in
``app.algorithms.scoring`` (``greedy_score`` weights of ``0.8 / 0.2`` and
``hungarian_cost`` weights of ``1.0 / 1.0``). Exposing them via a settings
endpoint lets dispatchers tune the trade-off between minimizing empty miles,
avoiding oversized-truck assignments, factoring in delivery-time pressure,
and biasing toward higher-priority orders — without redeploying.

Hard feasibility checks (truck availability, capacity, shift coverage) are
also exposed as on/off toggles so the same UI can drive "what-if" runs that
intentionally violate a constraint.
"""

from __future__ import annotations

from pydantic import BaseModel, Field


class AlgorithmWeights(BaseModel):
    """Coefficients applied to the cost terms of an algorithm's objective.

    ``orderTimeWeight`` and ``priorityWeight`` default to ``0`` so behaviour
    matches the original two-term scoring until a user opts in.
    """

    emptyMilesWeight: float = Field(..., ge=0)
    capacityPenaltyWeight: float = Field(..., ge=0)
    orderTimeWeight: float = Field(default=0.0, ge=0)
    priorityWeight: float = Field(default=0.0, ge=0)


class ConstraintToggles(BaseModel):
    """Hard feasibility checks the allocator applies to every candidate pair.

    Disabling a check removes that line from ``is_valid_pair`` for the run,
    allowing the allocator to produce assignments that would otherwise be
    rejected — useful for what-if analysis only.
    """

    enforceAvailability: bool = True
    enforceCapacity: bool = True
    enforceShiftWindow: bool = True


class AllocationSettings(BaseModel):
    """Complete, fully-specified settings — what ``GET /settings`` returns."""

    greedy: AlgorithmWeights
    hungarian: AlgorithmWeights
    constraints: ConstraintToggles


class AllocationSettingsUpdate(BaseModel):
    """Partial-update payload for ``PUT /settings``.

    Any top-level group may be omitted; omitted groups keep their current
    values. A group included in the payload must be fully specified.
    """

    greedy: AlgorithmWeights | None = None
    hungarian: AlgorithmWeights | None = None
    constraints: ConstraintToggles | None = None
