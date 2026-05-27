"""Test fixtures shared across the suite."""

from __future__ import annotations

import pytest

from app.models.order import Order, OrderCreate
from app.models.truck import Truck, TruckCreate
from app.services.settings import reset_settings
from app.services.storage import InMemoryStore


@pytest.fixture(autouse=True)
def _reset_allocation_settings():
    """Allocation settings live in a module-level singleton; reset to defaults
    before and after every test so weight tweaks don't leak across tests."""
    reset_settings()
    yield
    reset_settings()


@pytest.fixture
def fresh_store() -> InMemoryStore:
    """A brand-new in-memory store, isolated from the singleton."""
    return InMemoryStore()


@pytest.fixture
def sample_time() -> str:
    """Default requested time used by ``make_order`` — comfortably inside the
    default truck shift of 08:00-18:00 so plain tests don't accidentally
    trip the shift-coverage feasibility check."""
    return "12:00"


@pytest.fixture
def make_truck():
    counter = {"n": 0}

    def _make(
        *,
        name: str | None = None,
        lat: float = 12.97,
        lon: float = 77.59,
        capacity: float = 10.0,
        available: bool = True,
        capabilities: list[str] | None = None,
        shift_start: str = "00:00",
        shift_end: str = "23:59",
    ) -> Truck:
        # Default to an effectively 24-hour shift so existing tests that
        # don't care about shift constraints still allocate freely.
        counter["n"] += 1
        return Truck(
            id=f"truck-test-{counter['n']:03d}",
            name=name or f"TestTruck-{counter['n']}",
            currentLatitude=lat,
            currentLongitude=lon,
            capacity=capacity,
            available=available,
            capabilities=capabilities or [],
            shiftStart=shift_start,
            shiftEnd=shift_end,
        )

    return _make


@pytest.fixture
def make_order(sample_time):
    counter = {"n": 0}

    def _make(
        *,
        pickup_lat: float = 12.98,
        pickup_lon: float = 77.60,
        dest_lat: float = 13.00,
        dest_lon: float = 77.62,
        required_capacity: float = 5.0,
        priority: int = 3,
        requested_time: str | None = None,
    ) -> Order:
        counter["n"] += 1
        return Order(
            id=f"order-test-{counter['n']:03d}",
            pickupLatitude=pickup_lat,
            pickupLongitude=pickup_lon,
            destinationLatitude=dest_lat,
            destinationLongitude=dest_lon,
            requiredCapacity=required_capacity,
            priority=priority,
            requestedTime=requested_time or sample_time,
        )

    return _make


@pytest.fixture
def seeded_store(make_truck, make_order) -> InMemoryStore:
    """A store with a few trucks and orders for integration-style tests."""
    store = InMemoryStore()

    # Use create_* so the store assigns its own IDs and we keep them in sync.
    # All seeded trucks get a 24h shift so this fixture stays focused on
    # availability/capacity behaviour, not shift coverage.
    store.create_truck(
        TruckCreate(
            name="T-A",
            currentLatitude=12.97,
            currentLongitude=77.59,
            capacity=12.0,
            available=True,
            capabilities=[],
            shiftStart="00:00",
            shiftEnd="23:59",
        )
    )
    store.create_truck(
        TruckCreate(
            name="T-B",
            currentLatitude=12.99,
            currentLongitude=77.61,
            capacity=8.0,
            available=True,
            capabilities=[],
            shiftStart="00:00",
            shiftEnd="23:59",
        )
    )
    store.create_truck(
        TruckCreate(
            name="T-C-down",
            currentLatitude=12.95,
            currentLongitude=77.55,
            capacity=20.0,
            available=False,
            capabilities=[],
            shiftStart="00:00",
            shiftEnd="23:59",
        )
    )

    store.create_order(
        OrderCreate(
            pickupLatitude=12.98,
            pickupLongitude=77.60,
            destinationLatitude=13.00,
            destinationLongitude=77.62,
            requiredCapacity=5.0,
            priority=3,
            requestedTime="12:00",
        )
    )
    store.create_order(
        OrderCreate(
            pickupLatitude=12.96,
            pickupLongitude=77.58,
            destinationLatitude=13.02,
            destinationLongitude=77.65,
            requiredCapacity=10.0,
            priority=5,
            requestedTime="13:00",
        )
    )

    return store
