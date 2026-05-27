from pydantic import BaseModel


class Assignment(BaseModel):
    orderId: str
    truckId: str
    algorithm: str
    emptyMiles: float
    loadedMiles: float
    score: float
    explanation: str


class AllocationMetrics(BaseModel):
    algorithm: str
    totalOrders: int
    assignedOrders: int
    unassignedOrders: int
    totalEmptyMiles: float
    totalLoadedMiles: float
    averageEmptyMiles: float
    averageScore: float


class AllocationResponse(BaseModel):
    algorithm: str
    assignments: list[Assignment]
    unassignedOrderIds: list[str]
    metrics: AllocationMetrics
    explanations: list[str]


class AllocationRequest(BaseModel):
    orderIds: list[str] | None = None
    truckIds: list[str] | None = None
