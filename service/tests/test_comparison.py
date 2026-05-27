"""Tests for the allocation comparison service and POST /allocation/compare."""

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models.order import OrderCreate
from app.models.truck import TruckCreate
from app.services.comparison import compare_allocations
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


def _seed_basic(s: InMemoryStore) -> None:
    s.create_truck(
        TruckCreate(
            name="A", currentLatitude=12.97, currentLongitude=77.59,
            capacity=10.0, available=True, capabilities=[],
        )
    )
    s.create_truck(
        TruckCreate(
            name="B", currentLatitude=12.99, currentLongitude=77.61,
            capacity=8.0, available=True, capabilities=[],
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
    s.create_order(
        OrderCreate(
            pickupLatitude=12.96, pickupLongitude=77.58,
            destinationLatitude=13.02, destinationLongitude=77.65,
            requiredCapacity=6.0, priority=5,
            requestedTime="13:00",
        )
    )


class TestCompareAllocations:
    def test_empty_inputs(self):
        result = compare_allocations([], [])
        assert result.greedy.assignments == []
        assert result.hungarian.assignments == []
        assert result.perOrder == []
        assert result.summary.totalOrders == 0
        assert result.summary.emptyMileReductionPct == 0.0
        assert result.summary.avoidedEmptyMiles == 0.0

    def test_returns_both_algorithms(self):
        s = InMemoryStore()
        _seed_basic(s)
        result = compare_allocations(s.list_trucks(), s.list_orders())
        assert result.greedy.algorithm == "greedy"
        assert result.hungarian.algorithm == "hungarian"

    def test_per_order_rows_match_orders(self):
        s = InMemoryStore()
        _seed_basic(s)
        result = compare_allocations(s.list_trucks(), s.list_orders())
        assert len(result.perOrder) == len(s.list_orders())
        for row in result.perOrder:
            assert row.orderId.startswith("order-")
            assert row.greedyEmptyMiles is None or row.greedyEmptyMiles >= 0
            assert row.hungarianEmptyMiles is None or row.hungarianEmptyMiles >= 0

    def test_difference_sign_convention(self):
        # Difference = greedy - hungarian. When hungarian is at least as good,
        # the sum of differences must be >= 0 (because Hungarian is optimal).
        s = InMemoryStore()
        _seed_basic(s)
        result = compare_allocations(s.list_trucks(), s.list_orders())
        diffs = [r.difference for r in result.perOrder if r.difference is not None]
        assert sum(diffs) >= -1e-6

    def test_same_assignment_flag(self):
        # With a single truck and a single order, both algorithms must pick the
        # same truck.
        s = InMemoryStore()
        s.create_truck(
            TruckCreate(
                name="A", currentLatitude=12.97, currentLongitude=77.59,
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
        result = compare_allocations(s.list_trucks(), s.list_orders())
        assert result.perOrder[0].sameAssignment is True

    def test_hungarian_never_worse_than_greedy(self):
        # Hungarian is globally optimal so its total empty miles must be <= greedy.
        s = InMemoryStore()
        _seed_basic(s)
        result = compare_allocations(s.list_trucks(), s.list_orders())
        assert (
            result.summary.hungarianTotalEmptyMiles
            <= result.summary.greedyTotalEmptyMiles + 1e-6
        )

    def test_summary_percentages_consistent(self):
        s = InMemoryStore()
        _seed_basic(s)
        result = compare_allocations(s.list_trucks(), s.list_orders())
        summary = result.summary

        # Empty mile reduction = (greedy - hungarian) / greedy * 100
        if summary.greedyTotalEmptyMiles > 0:
            expected = (
                (summary.greedyTotalEmptyMiles - summary.hungarianTotalEmptyMiles)
                / summary.greedyTotalEmptyMiles
                * 100.0
            )
            assert summary.emptyMileReductionPct == pytest.approx(round(expected, 2), abs=0.01)

        # Avoided empty miles is never negative
        assert summary.avoidedEmptyMiles >= 0.0

    def test_zero_empty_miles_division_safe(self):
        # Construct a case where greedy total empty miles is 0 (truck parked on pickup).
        s = InMemoryStore()
        s.create_truck(
            TruckCreate(
                name="A", currentLatitude=12.98, currentLongitude=77.60,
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
        result = compare_allocations(s.list_trucks(), s.list_orders())
        # Should not raise and should return safe zeros.
        assert result.summary.emptyMileReductionPct == 0.0
        assert result.summary.avoidedEmptyMiles == 0.0


class TestCompareEndpoint:
    def test_endpoint_returns_comparison(self, client):
        client.post(
            "/trucks",
            json={
                "name": "T", "currentLatitude": 12.97, "currentLongitude": 77.59,
                "capacity": 10.0, "available": True, "capabilities": [],
            },
        )
        client.post(
            "/orders",
            json={
                "pickupLatitude": 12.98, "pickupLongitude": 77.60,
                "destinationLatitude": 13.00, "destinationLongitude": 77.62,
                "requiredCapacity": 5.0, "priority": 3,
                "requestedTime": "12:00",
            },
        )

        response = client.post("/allocation/compare")
        assert response.status_code == 200
        body = response.json()
        assert "greedy" in body
        assert "hungarian" in body
        assert "perOrder" in body
        assert "summary" in body
        assert body["greedy"]["algorithm"] == "greedy"
        assert body["hungarian"]["algorithm"] == "hungarian"
        assert len(body["perOrder"]) == 1

    def test_compare_does_not_persist_as_last_allocation(self, client):
        # Make sure /allocation/compare leaves the dashboard's last_allocation alone.
        assert client.get("/allocation/last").json() is None
        client.post(
            "/trucks",
            json={
                "name": "T", "currentLatitude": 12.97, "currentLongitude": 77.59,
                "capacity": 10.0, "available": True, "capabilities": [],
            },
        )
        client.post(
            "/orders",
            json={
                "pickupLatitude": 12.98, "pickupLongitude": 77.60,
                "destinationLatitude": 13.00, "destinationLongitude": 77.62,
                "requiredCapacity": 5.0, "priority": 3,
                "requestedTime": "12:00",
            },
        )

        client.post("/allocation/compare")
        # last_allocation must still be null since compare doesn't persist.
        assert client.get("/allocation/last").json() is None

    def test_endpoint_filter_by_ids(self, client):
        t1 = client.post(
            "/trucks",
            json={
                "name": "A", "currentLatitude": 12.97, "currentLongitude": 77.59,
                "capacity": 10.0, "available": True, "capabilities": [],
            },
        ).json()
        client.post(
            "/trucks",
            json={
                "name": "B", "currentLatitude": 12.99, "currentLongitude": 77.61,
                "capacity": 8.0, "available": True, "capabilities": [],
            },
        )
        o1 = client.post(
            "/orders",
            json={
                "pickupLatitude": 12.98, "pickupLongitude": 77.60,
                "destinationLatitude": 13.00, "destinationLongitude": 77.62,
                "requiredCapacity": 5.0, "priority": 3,
                "requestedTime": "12:00",
            },
        ).json()
        client.post(
            "/orders",
            json={
                "pickupLatitude": 12.96, "pickupLongitude": 77.58,
                "destinationLatitude": 13.02, "destinationLongitude": 77.65,
                "requiredCapacity": 6.0, "priority": 5,
                "requestedTime": "13:00",
            },
        )

        response = client.post(
            "/allocation/compare",
            json={"orderIds": [o1["id"]], "truckIds": [t1["id"]]},
        )
        assert response.status_code == 200
        body = response.json()
        assert body["summary"]["totalOrders"] == 1
        assert len(body["perOrder"]) == 1
