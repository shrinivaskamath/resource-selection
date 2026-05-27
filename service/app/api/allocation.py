from fastapi import APIRouter, HTTPException, status

from app.algorithms.greedy import allocate_greedy
from app.algorithms.hungarian import allocate_hungarian
from app.models.assignment import AllocationRequest, AllocationResponse
from app.models.comparison import AllocationComparison
from app.models.order import Order
from app.models.truck import Truck
from app.services.comparison import compare_allocations
from app.services.storage import store

router = APIRouter(prefix="/allocation", tags=["allocation"])


def _resolve_inputs(request: AllocationRequest | None) -> tuple[list[Truck], list[Order]]:
    request = request or AllocationRequest()

    if request.truckIds is None:
        trucks = store.list_trucks()
    else:
        trucks = []
        for tid in request.truckIds:
            truck = store.get_truck(tid)
            if not truck:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Truck {tid} not found",
                )
            trucks.append(truck)

    if request.orderIds is None:
        orders = store.list_orders()
    else:
        orders = []
        for oid in request.orderIds:
            order = store.get_order(oid)
            if not order:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Order {oid} not found",
                )
            orders.append(order)

    return trucks, orders


@router.get("/last", response_model=AllocationResponse | None)
def get_last_allocation() -> AllocationResponse | None:
    """Most recently persisted allocation, or ``null`` if none has been run."""
    return store.last_allocation


@router.post("/greedy", response_model=AllocationResponse)
def run_greedy(request: AllocationRequest | None = None) -> AllocationResponse:
    trucks, orders = _resolve_inputs(request)
    result = allocate_greedy(trucks, orders)
    store.save_allocation(result)
    return result


@router.post("/hungarian", response_model=AllocationResponse)
def run_hungarian(request: AllocationRequest | None = None) -> AllocationResponse:
    trucks, orders = _resolve_inputs(request)
    result = allocate_hungarian(trucks, orders)
    store.save_allocation(result)
    return result


@router.post("/compare", response_model=AllocationComparison)
def run_compare(request: AllocationRequest | None = None) -> AllocationComparison:
    """Run both algorithms on the same inputs and return a structured comparison.

    Intentionally does not persist a "last allocation" so the dashboard map view
    is unaffected by analytical runs.
    """
    trucks, orders = _resolve_inputs(request)
    return compare_allocations(trucks, orders)
