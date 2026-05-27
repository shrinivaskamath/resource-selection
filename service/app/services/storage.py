from datetime import datetime

from app.models.assignment import AllocationResponse
from app.models.order import Order, OrderCreate, OrderUpdate
from app.models.truck import Truck, TruckCreate, TruckUpdate


class InMemoryStore:
    def __init__(self) -> None:
        self.trucks: dict[str, Truck] = {}
        self.orders: dict[str, Order] = {}
        self._truck_counter = 0
        self._order_counter = 0
        self.last_allocation: AllocationResponse | None = None
        self.last_allocation_at: datetime | None = None

    def save_allocation(self, result: AllocationResponse) -> None:
        self.last_allocation = result
        self.last_allocation_at = datetime.utcnow()

    def _next_truck_id(self) -> str:
        self._truck_counter += 1
        return f"truck-{self._truck_counter:04d}"

    def _next_order_id(self) -> str:
        self._order_counter += 1
        return f"order-{self._order_counter:04d}"

    # Trucks
    def list_trucks(self) -> list[Truck]:
        return list(self.trucks.values())

    def get_truck(self, truck_id: str) -> Truck | None:
        return self.trucks.get(truck_id)

    def create_truck(self, data: TruckCreate) -> Truck:
        truck = Truck(id=self._next_truck_id(), **data.model_dump())
        self.trucks[truck.id] = truck
        return truck

    def update_truck(self, truck_id: str, data: TruckUpdate) -> Truck | None:
        existing = self.trucks.get(truck_id)
        if not existing:
            return None
        updates = data.model_dump(exclude_unset=True)
        updated = existing.model_copy(update=updates)
        self.trucks[truck_id] = updated
        return updated

    def delete_truck(self, truck_id: str) -> bool:
        if truck_id not in self.trucks:
            return False
        del self.trucks[truck_id]
        return True

    # Orders
    def list_orders(self) -> list[Order]:
        return list(self.orders.values())

    def get_order(self, order_id: str) -> Order | None:
        return self.orders.get(order_id)

    def create_order(self, data: OrderCreate) -> Order:
        order = Order(id=self._next_order_id(), **data.model_dump())
        self.orders[order.id] = order
        return order

    def update_order(self, order_id: str, data: OrderUpdate) -> Order | None:
        existing = self.orders.get(order_id)
        if not existing:
            return None
        updates = data.model_dump(exclude_unset=True)
        updated = existing.model_copy(update=updates)
        self.orders[order_id] = updated
        return updated

    def delete_order(self, order_id: str) -> bool:
        if order_id not in self.orders:
            return False
        del self.orders[order_id]
        return True


store = InMemoryStore()
