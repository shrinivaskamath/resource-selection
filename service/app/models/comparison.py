"""Schemas returned by POST /allocation/compare."""

from __future__ import annotations

from pydantic import BaseModel

from app.models.assignment import AllocationResponse


class PerOrderDiff(BaseModel):
    orderId: str
    greedyTruckId: str | None
    hungarianTruckId: str | None
    greedyEmptyMiles: float | None
    hungarianEmptyMiles: float | None
    # difference = greedy - hungarian (positive => hungarian is better)
    difference: float | None
    sameAssignment: bool


class ComparisonSummary(BaseModel):
    # Inputs
    totalOrders: int
    availableTrucks: int

    # Allocation totals
    greedyAssigned: int
    hungarianAssigned: int
    greedyTotalEmptyMiles: float
    hungarianTotalEmptyMiles: float
    greedyTotalLoadedMiles: float
    hungarianTotalLoadedMiles: float
    greedyUtilizationPercentage: float
    hungarianUtilizationPercentage: float

    # Derived comparison
    emptyMileReductionPct: float  # % reduction in empty miles (hungarian vs greedy)
    avoidedEmptyMiles: float  # absolute empty miles avoided by switching to hungarian


class AllocationComparison(BaseModel):
    greedy: AllocationResponse
    hungarian: AllocationResponse
    perOrder: list[PerOrderDiff]
    summary: ComparisonSummary
