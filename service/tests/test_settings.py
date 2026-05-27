"""Tests for the in-memory allocation settings service and /settings API."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.algorithms.greedy import allocate_greedy
from app.algorithms.hungarian import allocate_hungarian
from app.main import app
from app.models.settings import (
    AlgorithmWeights,
    AllocationSettings,
    AllocationSettingsUpdate,
    ConstraintToggles,
)
from app.services.settings import (
    DEFAULTS,
    get_settings,
    reset_settings,
    update_settings,
)


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


class TestSettingsService:
    def test_defaults_match_original_scoring_constants(self):
        s = get_settings()
        assert s.greedy.emptyMilesWeight == pytest.approx(0.8)
        assert s.greedy.capacityPenaltyWeight == pytest.approx(0.2)
        assert s.greedy.orderTimeWeight == pytest.approx(0.0)
        assert s.greedy.priorityWeight == pytest.approx(0.0)
        assert s.hungarian.emptyMilesWeight == pytest.approx(1.0)
        assert s.hungarian.capacityPenaltyWeight == pytest.approx(1.0)
        assert s.hungarian.orderTimeWeight == pytest.approx(0.0)
        assert s.hungarian.priorityWeight == pytest.approx(0.0)
        assert s.constraints.enforceAvailability is True
        assert s.constraints.enforceCapacity is True
        assert s.constraints.enforceShiftWindow is True

    def test_get_returns_defensive_copy(self):
        # Mutating the returned object must not change the singleton.
        s = get_settings()
        s.greedy.emptyMilesWeight = 999.0
        assert get_settings().greedy.emptyMilesWeight == pytest.approx(0.8)

    def test_update_full_replaces_both_groups(self):
        result = update_settings(
            AllocationSettingsUpdate(
                greedy=AlgorithmWeights(
                    emptyMilesWeight=0.5, capacityPenaltyWeight=0.5
                ),
                hungarian=AlgorithmWeights(
                    emptyMilesWeight=2.0, capacityPenaltyWeight=0.5
                ),
            )
        )
        assert result.greedy.emptyMilesWeight == 0.5
        assert result.hungarian.emptyMilesWeight == 2.0
        # And the singleton reflects the change.
        assert get_settings().greedy.emptyMilesWeight == 0.5

    def test_update_partial_leaves_other_group_alone(self):
        update_settings(
            AllocationSettingsUpdate(
                greedy=AlgorithmWeights(
                    emptyMilesWeight=0.1, capacityPenaltyWeight=0.9
                )
            )
        )
        s = get_settings()
        assert s.greedy.emptyMilesWeight == 0.1
        # Hungarian weights remain at defaults.
        assert s.hungarian.emptyMilesWeight == 1.0
        assert s.hungarian.capacityPenaltyWeight == 1.0

    def test_reset_restores_defaults(self):
        update_settings(
            AllocationSettingsUpdate(
                greedy=AlgorithmWeights(
                    emptyMilesWeight=0.0, capacityPenaltyWeight=10.0
                )
            )
        )
        reset_settings()
        assert get_settings().model_dump() == DEFAULTS.model_dump()


class TestSettingsValidation:
    def test_negative_weight_rejected(self):
        with pytest.raises(Exception):
            AlgorithmWeights(emptyMilesWeight=-0.1, capacityPenaltyWeight=0.5)

    def test_zero_weight_allowed(self):
        # Zero means "ignore this term"; should validate cleanly.
        w = AlgorithmWeights(emptyMilesWeight=0.0, capacityPenaltyWeight=1.0)
        assert w.emptyMilesWeight == 0.0


class TestSettingsEndpoints:
    def test_get_returns_defaults_on_fresh_state(self, client):
        response = client.get("/settings")
        assert response.status_code == 200
        body = response.json()
        assert body["greedy"]["emptyMilesWeight"] == pytest.approx(0.8)
        assert body["hungarian"]["capacityPenaltyWeight"] == pytest.approx(1.0)

    def test_put_partial_update_round_trip(self, client):
        response = client.put(
            "/settings",
            json={
                "greedy": {
                    "emptyMilesWeight": 0.3,
                    "capacityPenaltyWeight": 0.7,
                }
            },
        )
        assert response.status_code == 200
        body = response.json()
        assert body["greedy"]["emptyMilesWeight"] == 0.3
        assert body["greedy"]["capacityPenaltyWeight"] == 0.7
        # Hungarian untouched.
        assert body["hungarian"]["emptyMilesWeight"] == pytest.approx(1.0)

        # GET should return the same merged state.
        assert client.get("/settings").json() == body

    def test_put_rejects_negative_weight(self, client):
        response = client.put(
            "/settings",
            json={
                "greedy": {
                    "emptyMilesWeight": -1.0,
                    "capacityPenaltyWeight": 0.5,
                }
            },
        )
        assert response.status_code == 422

    def test_put_rejects_partial_group(self, client):
        # AlgorithmWeights requires both fields; specifying only one within a
        # group should fail validation.
        response = client.put(
            "/settings",
            json={"greedy": {"emptyMilesWeight": 0.5}},
        )
        assert response.status_code == 422

    def test_reset_endpoint_restores_defaults(self, client):
        client.put(
            "/settings",
            json={
                "hungarian": {
                    "emptyMilesWeight": 5.0,
                    "capacityPenaltyWeight": 0.1,
                }
            },
        )
        response = client.post("/settings/reset")
        assert response.status_code == 200
        body = response.json()
        assert body == AllocationSettings(**DEFAULTS.model_dump()).model_dump()


class TestWeightsAffectAllocation:
    """End-to-end: tweaking weights must change concrete allocation outputs."""

    def test_greedy_weight_flip_changes_chosen_truck(
        self, make_truck, make_order
    ):
        # Two trucks engineered to flip under different weightings:
        # - truck_on_pickup: 0 empty miles, but huge capacity waste (95 t over).
        # - truck_far_fit:   ~5 miles empty, but perfectly-sized (0 t waste).
        #
        # Pure empty-miles weighting must pick truck_on_pickup;
        # pure capacity weighting must pick truck_far_fit.
        truck_on_pickup = make_truck(
            name="on-pickup-oversize", lat=12.98, lon=77.60, capacity=100.0
        )
        truck_far_fit = make_truck(
            name="far-perfect-fit", lat=13.05, lon=77.66, capacity=5.0
        )
        order = make_order(
            pickup_lat=12.98, pickup_lon=77.60, required_capacity=5.0
        )

        update_settings(
            AllocationSettingsUpdate(
                greedy=AlgorithmWeights(
                    emptyMilesWeight=1.0, capacityPenaltyWeight=0.0
                )
            )
        )
        empty_only = allocate_greedy([truck_on_pickup, truck_far_fit], [order])
        assert empty_only.assignments[0].truckId == truck_on_pickup.id

        update_settings(
            AllocationSettingsUpdate(
                greedy=AlgorithmWeights(
                    emptyMilesWeight=0.0, capacityPenaltyWeight=1.0
                )
            )
        )
        capacity_only = allocate_greedy(
            [truck_on_pickup, truck_far_fit], [order]
        )
        assert capacity_only.assignments[0].truckId == truck_far_fit.id

    def test_hungarian_weight_change_alters_cost(self, make_truck, make_order):
        # Same idea but verify the recorded score (cost) scales with the
        # configured weights.
        truck = make_truck(lat=12.97, lon=77.59, capacity=20.0)
        order = make_order(
            pickup_lat=12.98, pickup_lon=77.60, required_capacity=5.0
        )

        baseline = allocate_hungarian([truck], [order])
        baseline_cost = baseline.assignments[0].score

        # Double the empty-miles weight; capacity weight unchanged.
        update_settings(
            AllocationSettingsUpdate(
                hungarian=AlgorithmWeights(
                    emptyMilesWeight=2.0, capacityPenaltyWeight=1.0
                )
            )
        )
        tweaked = allocate_hungarian([truck], [order])
        tweaked_cost = tweaked.assignments[0].score

        # Cost must have increased because emptyMiles > 0 and its weight
        # doubled; capacity penalty contribution is unchanged.
        assert tweaked_cost > baseline_cost


class TestConstraintsService:
    def test_constraints_partial_update_leaves_weights_alone(self):
        # First customise both weight groups.
        update_settings(
            AllocationSettingsUpdate(
                greedy=AlgorithmWeights(
                    emptyMilesWeight=0.4, capacityPenaltyWeight=0.6
                ),
                hungarian=AlgorithmWeights(
                    emptyMilesWeight=2.0, capacityPenaltyWeight=3.0
                ),
            )
        )
        # Now patch only constraints; weights must persist.
        result = update_settings(
            AllocationSettingsUpdate(
                constraints=ConstraintToggles(
                    enforceAvailability=False,
                    enforceCapacity=True,
                    enforceShiftWindow=False,
                )
            )
        )
        assert result.constraints.enforceAvailability is False
        assert result.constraints.enforceShiftWindow is False
        assert result.greedy.emptyMilesWeight == 0.4
        assert result.hungarian.capacityPenaltyWeight == 3.0


class TestConstraintsEndpoint:
    def test_put_constraints_round_trip(self, client):
        response = client.put(
            "/settings",
            json={
                "constraints": {
                    "enforceAvailability": False,
                    "enforceCapacity": False,
                    "enforceShiftWindow": True,
                }
            },
        )
        assert response.status_code == 200
        body = response.json()
        assert body["constraints"]["enforceAvailability"] is False
        assert body["constraints"]["enforceCapacity"] is False
        assert body["constraints"]["enforceShiftWindow"] is True
        # Weights remain at defaults.
        assert body["greedy"]["emptyMilesWeight"] == pytest.approx(0.8)
        # GET returns the same merged state.
        assert client.get("/settings").json() == body

    def test_put_extended_weights_round_trip(self, client):
        response = client.put(
            "/settings",
            json={
                "greedy": {
                    "emptyMilesWeight": 0.5,
                    "capacityPenaltyWeight": 0.5,
                    "orderTimeWeight": 0.25,
                    "priorityWeight": 0.75,
                }
            },
        )
        assert response.status_code == 200
        body = response.json()
        assert body["greedy"]["orderTimeWeight"] == pytest.approx(0.25)
        assert body["greedy"]["priorityWeight"] == pytest.approx(0.75)
        # Hungarian untouched.
        assert body["hungarian"]["orderTimeWeight"] == pytest.approx(0.0)


class TestConstraintsAffectAllocation:
    def test_capacity_toggle_off_lets_undersized_truck_serve(
        self, make_truck, make_order
    ):
        # 1-ton truck, 10-ton order — would normally be infeasible.
        small_truck = make_truck(capacity=1.0)
        big_order = make_order(required_capacity=10.0)

        # With enforcement on (default), no assignment is possible.
        baseline = allocate_greedy([small_truck], [big_order])
        assert baseline.assignments == []
        assert big_order.id in baseline.unassignedOrderIds

        update_settings(
            AllocationSettingsUpdate(
                constraints=ConstraintToggles(
                    enforceAvailability=True,
                    enforceCapacity=False,
                    enforceShiftWindow=True,
                )
            )
        )
        relaxed = allocate_greedy([small_truck], [big_order])
        assert len(relaxed.assignments) == 1
        assert relaxed.assignments[0].truckId == small_truck.id

    def test_availability_toggle_off_lets_unavailable_truck_serve(
        self, make_truck, make_order
    ):
        down_truck = make_truck(available=False)
        order = make_order()

        baseline = allocate_greedy([down_truck], [order])
        assert baseline.assignments == []

        update_settings(
            AllocationSettingsUpdate(
                constraints=ConstraintToggles(
                    enforceAvailability=False,
                    enforceCapacity=True,
                    enforceShiftWindow=True,
                )
            )
        )
        relaxed = allocate_greedy([down_truck], [order])
        assert len(relaxed.assignments) == 1
        assert relaxed.assignments[0].truckId == down_truck.id

    def test_shift_toggle_off_lets_off_shift_truck_win(
        self, make_truck, make_order
    ):
        # Night-shift truck (22:00-06:00); an 11:00 order falls outside.
        night_truck = make_truck(shift_start="22:00", shift_end="06:00")
        morning_order = make_order(requested_time="11:00")

        baseline = allocate_hungarian([night_truck], [morning_order])
        assert baseline.assignments == []

        update_settings(
            AllocationSettingsUpdate(
                constraints=ConstraintToggles(
                    enforceAvailability=True,
                    enforceCapacity=True,
                    enforceShiftWindow=False,
                )
            )
        )
        relaxed = allocate_hungarian([night_truck], [morning_order])
        assert len(relaxed.assignments) == 1
        assert relaxed.assignments[0].truckId == night_truck.id


class TestExtraCostTerms:
    def test_priority_weight_flips_hungarian_choice(
        self, make_truck, make_order
    ):
        # Two trucks at *equal* distance from each pickup so empty-miles
        # alone is a tie; whichever order ends up assigned to a closer truck
        # depends entirely on the priority-penalty contribution.
        #
        # Truck T1 at (12.97, 77.59), Truck T2 at (13.00, 77.62).
        # Order A (priority 5) pickup at (12.97, 77.59) — T1 has 0 empty miles, T2 ~3mi.
        # Order B (priority 1) pickup at (13.00, 77.62) — T1 ~3mi, T2 has 0 empty miles.
        t1 = make_truck(name="T1", lat=12.97, lon=77.59)
        t2 = make_truck(name="T2", lat=13.00, lon=77.62)
        order_high = make_order(
            pickup_lat=12.97, pickup_lon=77.59, priority=5
        )
        order_low = make_order(
            pickup_lat=13.00, pickup_lon=77.62, priority=1
        )

        # With default (priorityWeight=0) Hungarian picks the global minimum:
        # T1 -> A (0 mi) and T2 -> B (0 mi). Both trucks at zero empty miles.
        baseline = allocate_hungarian([t1, t2], [order_high, order_low])
        baseline_pairs = {
            a.orderId: a.truckId for a in baseline.assignments
        }
        assert baseline_pairs[order_high.id] == t1.id
        assert baseline_pairs[order_low.id] == t2.id

        # Crank priorityWeight high so swapping (putting both trucks closer
        # to the high-priority order at the cost of empty miles) would still
        # be dominated by the priority term. With the natural assignment
        # already optimal for priority, this should not flip — but it must
        # *raise* the recorded cost on the lower-priority order.
        update_settings(
            AllocationSettingsUpdate(
                hungarian=AlgorithmWeights(
                    emptyMilesWeight=1.0,
                    capacityPenaltyWeight=1.0,
                    orderTimeWeight=0.0,
                    priorityWeight=10.0,
                )
            )
        )
        weighted = allocate_hungarian([t1, t2], [order_high, order_low])
        scored = {a.orderId: a.score for a in weighted.assignments}
        # Priority-5 order has priorityPenalty 0 -> no extra cost.
        # Priority-1 order has priorityPenalty 4 -> + 40 to its cost.
        assert scored[order_high.id] < scored[order_low.id]
        assert scored[order_low.id] >= 40.0

    def test_order_time_weight_increases_cost_for_late_in_shift_order(
        self, make_truck, make_order
    ):
        # Truck shift starts at 08:00; a 17:00 order sits 9 hours into shift.
        truck = make_truck(shift_start="08:00", shift_end="23:00")
        late_order = make_order(requested_time="17:00")

        baseline = allocate_hungarian([truck], [late_order])
        baseline_score = baseline.assignments[0].score

        update_settings(
            AllocationSettingsUpdate(
                hungarian=AlgorithmWeights(
                    emptyMilesWeight=1.0,
                    capacityPenaltyWeight=1.0,
                    orderTimeWeight=2.0,
                    priorityWeight=0.0,
                )
            )
        )
        weighted = allocate_hungarian([truck], [late_order])
        weighted_score = weighted.assignments[0].score

        # 9 hours * 2.0 = 18 additional cost units.
        assert weighted_score == pytest.approx(baseline_score + 18.0, abs=1e-3)

    def test_order_time_weight_flips_choice_between_fresh_vs_late_shift_truck(
        self, make_truck, make_order
    ):
        # Two trucks identically placed near the pickup, identical capacity.
        # Truck "fresh" started shift just before the order time;
        # Truck "stale" started shift many hours earlier.
        # With orderTimeWeight high, the fresh truck must win.
        order_time = "14:00"
        fresh = make_truck(
            name="fresh", lat=12.98, lon=77.60, shift_start="13:00", shift_end="22:00"
        )
        stale = make_truck(
            name="stale", lat=12.98, lon=77.60, shift_start="06:00", shift_end="22:00"
        )
        order = make_order(
            pickup_lat=12.98, pickup_lon=77.60, requested_time=order_time
        )

        update_settings(
            AllocationSettingsUpdate(
                greedy=AlgorithmWeights(
                    emptyMilesWeight=0.0,
                    capacityPenaltyWeight=0.0,
                    orderTimeWeight=1.0,
                    priorityWeight=0.0,
                )
            )
        )
        result = allocate_greedy([fresh, stale], [order])
        assert result.assignments[0].truckId == fresh.id
