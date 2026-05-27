"""Tests for the fleet metrics service and GET /metrics endpoint."""

import pytest
from fastapi.testclient import TestClient

from app.algorithms.greedy import allocate_greedy
from app.main import app
from app.models.order import OrderCreate
from app.models.truck import TruckCreate
from app.services.metrics import build_metrics
from app.services.storage import InMemoryStore, store


@pytest.fixture(autouse=True)
def reset_global_store():
    saved = (
        dict(store.trucks),
        dict(store.orders),
        store._truck_counter,
        store._order_counter,
        store.last_allocation,
        store.last_allocation_at,
    )
    store.trucks.clear()
    store.orders.clear()
    store._truck_counter = 0
    store._order_counter = 0
    store.last_allocation = None
    store.last_allocation_at = None

    yield

    store.trucks.clear()
    store.orders.clear()
    store.trucks.update(saved[0])
    store.orders.update(saved[1])
    store._truck_counter = saved[2]
    store._order_counter = saved[3]
    store.last_allocation = saved[4]
    store.last_allocation_at = saved[5]


@pytest.fixture
def client():
    return TestClient(app)


class TestBuildMetricsNoAllocation:
    def test_empty_store_returns_zeros(self):
        m = build_metrics(InMemoryStore())
        assert m.totalTrucks == 0
        assert m.totalOrders == 0
        assert m.hasAllocation is False
        assert m.assignedOrders == 0
        assert m.unassignedOrders == 0
        assert m.utilizationPercentage == 0.0
        assert m.lastAlgorithm is None
        assert m.lastAllocationAt is None

    def test_no_allocation_counts_all_orders_unassigned(self):
        s = InMemoryStore()
        s.create_truck(
            TruckCreate(
                name="T", currentLatitude=12.97, currentLongitude=77.59,
                capacity=10.0, available=True, capabilities=[],
            )
        )
        s.create_order(
            OrderCreate(
                pickupLatitude=12.98, pickupLongitude=77.60,
                destinationLatitude=13.00, destinationLongitude=77.62,
                requiredCapacity=5.0, priority=3,
                requestedTime="12:00",
            )
        )
        m = build_metrics(s)
        assert m.totalTrucks == 1
        assert m.availableTrucks == 1
        assert m.totalOrders == 1
        assert m.assignedOrders == 0
        assert m.unassignedOrders == 1


class TestBuildMetricsWithAllocation:
    def _seed(self, store: InMemoryStore) -> None:
        store.create_truck(
            TruckCreate(
                name="A", currentLatitude=12.97, currentLongitude=77.59,
                capacity=10.0, available=True, capabilities=[],
            )
        )
        store.create_truck(
            TruckCreate(
                name="B", currentLatitude=12.99, currentLongitude=77.61,
                capacity=8.0, available=True, capabilities=[],
            )
        )
        store.create_order(
            OrderCreate(
                pickupLatitude=12.98, pickupLongitude=77.60,
                destinationLatitude=13.00, destinationLongitude=77.62,
                requiredCapacity=5.0, priority=3,
                requestedTime="12:00",
            )
        )

    def test_populated_after_allocation(self):
        s = InMemoryStore()
        self._seed(s)
        result = allocate_greedy(s.list_trucks(), s.list_orders())
        s.save_allocation(result)

        m = build_metrics(s)
        assert m.hasAllocation is True
        assert m.lastAlgorithm == "greedy"
        assert m.lastAllocationAt is not None
        assert m.assignedOrders == 1
        assert m.unassignedOrders == 0
        assert m.totalEmptyMiles > 0
        assert m.totalLoadedMiles > 0

    def test_utilization_percentage_formula(self):
        s = InMemoryStore()
        self._seed(s)
        # Add one more order so we assign 1 of 2 available trucks => 50%
        s.create_order(
            OrderCreate(
                pickupLatitude=12.98, pickupLongitude=77.60,
                destinationLatitude=13.00, destinationLongitude=77.62,
                requiredCapacity=50.0,  # no truck big enough -> unassigned
                priority=3,
                requestedTime="12:00",
            )
        )
        result = allocate_greedy(s.list_trucks(), s.list_orders())
        s.save_allocation(result)
        m = build_metrics(s)
        assert m.assignedOrders == 1
        assert m.availableTrucks == 2
        assert m.utilizationPercentage == 50.0

    def test_utilization_capped_at_100(self):
        # More feasible orders than available trucks; assigned == availableTrucks max.
        s = InMemoryStore()
        s.create_truck(
            TruckCreate(
                name="A", currentLatitude=12.97, currentLongitude=77.59,
                capacity=10.0, available=True, capabilities=[],
            )
        )
        for _ in range(3):
            s.create_order(
                OrderCreate(
                    pickupLatitude=12.98, pickupLongitude=77.60,
                    destinationLatitude=13.00, destinationLongitude=77.62,
                    requiredCapacity=5.0, priority=3,
                    requestedTime="12:00",
                )
            )
        result = allocate_greedy(s.list_trucks(), s.list_orders())
        s.save_allocation(result)
        m = build_metrics(s)
        assert m.utilizationPercentage <= 100.0


class TestMetricsEndpoint:
    def test_initial_state(self, client):
        response = client.get("/metrics")
        assert response.status_code == 200
        data = response.json()
        assert data["totalTrucks"] == 0
        assert data["hasAllocation"] is False
        assert data["lastAlgorithm"] is None

    def test_metrics_reflect_last_allocation(self, client):
        truck = client.post(
            "/trucks",
            json={
                "name": "T",
                "currentLatitude": 12.97,
                "currentLongitude": 77.59,
                "capacity": 10.0,
                "available": True,
                "capabilities": [],
            },
        ).json()
        client.post(
            "/orders",
            json={
                "pickupLatitude": 12.98,
                "pickupLongitude": 77.60,
                "destinationLatitude": 13.00,
                "destinationLongitude": 77.62,
                "requiredCapacity": 5.0,
                "priority": 3,
                "requestedTime": "12:00",
            },
        )

        client.post("/allocation/greedy")

        m = client.get("/metrics").json()
        assert m["hasAllocation"] is True
        assert m["lastAlgorithm"] == "greedy"
        assert m["assignedOrders"] == 1
        assert m["totalTrucks"] == 1
        assert m["availableTrucks"] == 1
        assert truck["id"]  # sanity

    def test_metrics_switches_algorithm(self, client):
        client.post(
            "/trucks",
            json={
                "name": "T",
                "currentLatitude": 12.97,
                "currentLongitude": 77.59,
                "capacity": 10.0,
                "available": True,
                "capabilities": [],
            },
        )
        client.post(
            "/orders",
            json={
                "pickupLatitude": 12.98,
                "pickupLongitude": 77.60,
                "destinationLatitude": 13.00,
                "destinationLongitude": 77.62,
                "requiredCapacity": 5.0,
                "priority": 3,
                "requestedTime": "12:00",
            },
        )

        client.post("/allocation/greedy")
        assert client.get("/metrics").json()["lastAlgorithm"] == "greedy"

        client.post("/allocation/hungarian")
        assert client.get("/metrics").json()["lastAlgorithm"] == "hungarian"
