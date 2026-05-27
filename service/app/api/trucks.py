from fastapi import APIRouter, HTTPException, status

from app.models.truck import Truck, TruckCreate, TruckUpdate
from app.services.storage import store

router = APIRouter(prefix="/trucks", tags=["trucks"])


@router.get("", response_model=list[Truck])
def list_trucks() -> list[Truck]:
    return store.list_trucks()


@router.post("", response_model=Truck, status_code=status.HTTP_201_CREATED)
def create_truck(data: TruckCreate) -> Truck:
    return store.create_truck(data)


@router.put("/{truck_id}", response_model=Truck)
def update_truck(truck_id: str, data: TruckUpdate) -> Truck:
    truck = store.update_truck(truck_id, data)
    if not truck:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Truck {truck_id} not found",
        )
    return truck


@router.delete("/{truck_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_truck(truck_id: str) -> None:
    if not store.delete_truck(truck_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Truck {truck_id} not found",
        )
