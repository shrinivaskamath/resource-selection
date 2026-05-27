"""Fleet-level metrics returned by GET /metrics."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class FleetMetrics(BaseModel):
    # Fleet snapshot (always present)
    totalTrucks: int
    availableTrucks: int
    totalOrders: int

    # Derived from the last allocation run (zeros if none has run yet)
    hasAllocation: bool
    lastAlgorithm: str | None = None
    lastAllocationAt: datetime | None = None

    assignedOrders: int
    unassignedOrders: int
    totalEmptyMiles: float
    averageEmptyMiles: float
    totalLoadedMiles: float
    utilizationPercentage: float
