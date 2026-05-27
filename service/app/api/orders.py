from fastapi import APIRouter, HTTPException, status

from app.models.order import Order, OrderCreate, OrderUpdate
from app.services.storage import store

router = APIRouter(prefix="/orders", tags=["orders"])


@router.get("", response_model=list[Order])
def list_orders() -> list[Order]:
    return store.list_orders()


@router.post("", response_model=Order, status_code=status.HTTP_201_CREATED)
def create_order(data: OrderCreate) -> Order:
    return store.create_order(data)


@router.put("/{order_id}", response_model=Order)
def update_order(order_id: str, data: OrderUpdate) -> Order:
    order = store.update_order(order_id, data)
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Order {order_id} not found",
        )
    return order


@router.delete("/{order_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_order(order_id: str) -> None:
    if not store.delete_order(order_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Order {order_id} not found",
        )
