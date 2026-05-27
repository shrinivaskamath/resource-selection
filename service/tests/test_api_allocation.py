"""Integration tests for the /allocation endpoints."""

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.storage import store


@pytest.fixture(autouse=True)
def reset_store():
    # Snapshot, then restore so tests don't leak state.
    saved_trucks = dict(store.trucks)
    saved_orders = dict(store.orders)
    saved_tc = store._truck_counter
    saved_oc = store._order_counter
    saved_alloc = store.last_allocation
    saved_alloc_at = store.last_allocation_at

    store.trucks.clear()
    store.orders.clear()
    store._truck_counter = 0
    store._order_counter = 0
    store.last_allocation = None
    store.last_allocation_at = None

    yield

    store.trucks.clear()
    store.orders.clear()
    store.trucks.update(saved_trucks)
    store.orders.update(saved_orders)
    store._truck_counter = saved_tc
    store._order_counter = saved_oc
    store.last_allocation = saved_alloc
    store.last_allocation_at = saved_alloc_at


@pytest.fixture
def client():
    return TestClient(app)


def _create_truck(client, **overrides):
    payload = {
        "name": "T",
        "currentLatitude": 12.97,
        "currentLongitude": 77.59,
        "capacity": 10.0,
        "available": True,
        "capabilities": [],
    }
    payload.update(overrides)
    response = client.post("/trucks", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def _create_order(client, **overrides):
    payload = {
        "pickupLatitude": 12.98,
        "pickupLongitude": 77.60,
        "destinationLatitude": 13.00,
        "destinationLongitude": 77.62,
        "requiredCapacity": 5.0,
        "priority": 3,
        "requestedTime": "12:00",
    }
    payload.update(overrides)
    response = client.post("/orders", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


class TestGreedyEndpoint:
    def test_returns_assignment_for_feasible_order(self, client):
        truck = _create_truck(client, capacity=10.0)
        order = _create_order(client, requiredCapacity=5.0)

        response = client.post("/allocation/greedy")
        assert response.status_code == 200
        data = response.json()
        assert data["algorithm"] == "greedy"
        assert len(data["assignments"]) == 1
        assert data["assignments"][0]["truckId"] == truck["id"]
        assert data["assignments"][0]["orderId"] == order["id"]
        assert data["metrics"]["assignedOrders"] == 1
        assert len(data["explanations"]) >= 1

    def test_unavailable_truck_yields_unassigned(self, client):
        _create_truck(client, available=False)
        order = _create_order(client)
        response = client.post("/allocation/greedy")
        assert response.status_code == 200
        data = response.json()
        assert data["assignments"] == []
        assert order["id"] in data["unassignedOrderIds"]

    def test_filter_by_order_and_truck_ids(self, client):
        truck_a = _create_truck(client, name="A")
        _create_truck(client, name="B")
        order_a = _create_order(client)
        _create_order(client)

        response = client.post(
            "/allocation/greedy",
            json={"orderIds": [order_a["id"]], "truckIds": [truck_a["id"]]},
        )
        assert response.status_code == 200
        data = response.json()
        assert len(data["assignments"]) == 1
        assert data["assignments"][0]["truckId"] == truck_a["id"]
        assert data["metrics"]["totalOrders"] == 1

    def test_unknown_truck_id_returns_404(self, client):
        _create_order(client)
        response = client.post(
            "/allocation/greedy", json={"truckIds": ["truck-does-not-exist"]}
        )
        assert response.status_code == 404


class TestHungarianEndpoint:
    def test_returns_assignment(self, client):
        truck = _create_truck(client, capacity=10.0)
        order = _create_order(client, requiredCapacity=5.0)
        response = client.post("/allocation/hungarian")
        assert response.status_code == 200
        data = response.json()
        assert data["algorithm"] == "hungarian"
        assert len(data["assignments"]) == 1
        assert data["assignments"][0]["truckId"] == truck["id"]
        assert data["assignments"][0]["orderId"] == order["id"]

    def test_unknown_order_id_returns_404(self, client):
        _create_truck(client)
        response = client.post(
            "/allocation/hungarian", json={"orderIds": ["order-does-not-exist"]}
        )
        assert response.status_code == 404

    def test_empty_store_returns_empty_result(self, client):
        response = client.post("/allocation/hungarian")
        assert response.status_code == 200
        data = response.json()
        assert data["assignments"] == []
        assert data["metrics"]["totalOrders"] == 0


class TestLastAllocationEndpoint:
    def test_returns_null_before_any_run(self, client):
        response = client.get("/allocation/last")
        assert response.status_code == 200
        assert response.json() is None

    def test_returns_last_run_after_greedy(self, client):
        _create_truck(client)
        _create_order(client)
        client.post("/allocation/greedy")
        response = client.get("/allocation/last")
        assert response.status_code == 200
        data = response.json()
        assert data is not None
        assert data["algorithm"] == "greedy"
        assert len(data["assignments"]) == 1

    def test_overwritten_by_subsequent_hungarian_run(self, client):
        _create_truck(client)
        _create_order(client)
        client.post("/allocation/greedy")
        client.post("/allocation/hungarian")
        data = client.get("/allocation/last").json()
        assert data["algorithm"] == "hungarian"
