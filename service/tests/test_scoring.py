"""Tests for capacity / availability validation and scoring primitives."""

import math

import pytest

from app.algorithms.scoring import (
    INVALID_COST,
    capacity_penalty,
    empty_miles,
    greedy_score,
    hungarian_cost,
    is_valid_pair,
    loaded_miles,
    priority_penalty,
    shift_covers,
    time_penalty,
)
from app.models.settings import ConstraintToggles


class TestIsValidPair:
    def test_unavailable_truck_is_invalid(self, make_truck, make_order):
        truck = make_truck(available=False, capacity=50.0)
        order = make_order(required_capacity=5.0)
        assert is_valid_pair(truck, order) is False

    def test_insufficient_capacity_is_invalid(self, make_truck, make_order):
        truck = make_truck(capacity=4.0)
        order = make_order(required_capacity=5.0)
        assert is_valid_pair(truck, order) is False

    def test_exact_capacity_is_valid(self, make_truck, make_order):
        truck = make_truck(capacity=5.0)
        order = make_order(required_capacity=5.0)
        assert is_valid_pair(truck, order) is True

    def test_excess_capacity_is_valid(self, make_truck, make_order):
        truck = make_truck(capacity=10.0)
        order = make_order(required_capacity=5.0)
        assert is_valid_pair(truck, order) is True

    def test_unavailable_and_insufficient_both_block(self, make_truck, make_order):
        truck = make_truck(available=False, capacity=1.0)
        order = make_order(required_capacity=5.0)
        assert is_valid_pair(truck, order) is False

    def test_order_outside_shift_window_is_invalid(self, make_truck, make_order):
        truck = make_truck(capacity=10.0, shift_start="06:00", shift_end="14:00")
        order = make_order(required_capacity=5.0, requested_time="15:30")
        assert is_valid_pair(truck, order) is False

    def test_order_inside_shift_window_is_valid(self, make_truck, make_order):
        truck = make_truck(capacity=10.0, shift_start="06:00", shift_end="14:00")
        order = make_order(required_capacity=5.0, requested_time="10:00")
        assert is_valid_pair(truck, order) is True


class TestShiftCovers:
    def test_inside_window(self):
        assert shift_covers("08:00", "18:00", "12:30") is True

    def test_at_start_is_covered(self):
        assert shift_covers("08:00", "18:00", "08:00") is True

    def test_at_end_is_excluded(self):
        # End is exclusive — a 08:00–18:00 shift does not include 18:00 sharp.
        assert shift_covers("08:00", "18:00", "18:00") is False

    def test_before_start_is_excluded(self):
        assert shift_covers("08:00", "18:00", "07:59") is False

    def test_after_end_is_excluded(self):
        assert shift_covers("08:00", "18:00", "20:00") is False

    def test_overnight_shift_wraps_past_midnight(self):
        # Night shift: 22:00 -> 06:00 wraps midnight.
        assert shift_covers("22:00", "06:00", "23:30") is True
        assert shift_covers("22:00", "06:00", "01:00") is True
        assert shift_covers("22:00", "06:00", "12:00") is False
        assert shift_covers("22:00", "06:00", "06:00") is False

    def test_empty_shift_fields_skip_check(self):
        # Backward-compat: trucks/orders missing shift/time fall through.
        assert shift_covers("", "18:00", "12:00") is True
        assert shift_covers("08:00", "", "12:00") is True
        assert shift_covers("08:00", "18:00", "") is True

    def test_zero_length_shift_is_treated_as_always_open(self):
        assert shift_covers("08:00", "08:00", "12:00") is True


class TestCapacityPenalty:
    def test_exact_match_zero_penalty(self, make_truck, make_order):
        truck = make_truck(capacity=5.0)
        order = make_order(required_capacity=5.0)
        assert capacity_penalty(truck, order) == 0.0

    def test_excess_capacity_penalty(self, make_truck, make_order):
        truck = make_truck(capacity=12.0)
        order = make_order(required_capacity=5.0)
        assert capacity_penalty(truck, order) == pytest.approx(7.0)

    def test_insufficient_capacity_clamped_to_zero(self, make_truck, make_order):
        # We never feed infeasible pairs to capacity_penalty in production,
        # but the function should not return a negative number.
        truck = make_truck(capacity=2.0)
        order = make_order(required_capacity=5.0)
        assert capacity_penalty(truck, order) == 0.0


class TestDistanceHelpers:
    def test_empty_miles_uses_truck_to_pickup(self, make_truck, make_order):
        truck = make_truck(lat=12.97, lon=77.59)
        order = make_order(pickup_lat=12.97, pickup_lon=77.59)
        assert empty_miles(truck, order) == 0.0

    def test_loaded_miles_uses_pickup_to_destination(self, make_order):
        order = make_order(
            pickup_lat=12.97, pickup_lon=77.59, dest_lat=12.97, dest_lon=77.59
        )
        assert loaded_miles(order) == 0.0

    def test_empty_miles_increases_with_distance(self, make_truck, make_order):
        truck = make_truck(lat=12.97, lon=77.59)
        near = make_order(pickup_lat=12.98, pickup_lon=77.60)
        far = make_order(pickup_lat=13.20, pickup_lon=77.80)
        assert empty_miles(truck, far) > empty_miles(truck, near)


class TestGreedyScore:
    def test_greedy_score_formula(self, make_truck, make_order):
        truck = make_truck(lat=12.97, lon=77.59, capacity=12.0)
        order = make_order(pickup_lat=12.98, pickup_lon=77.60, required_capacity=5.0)
        empty = empty_miles(truck, order)
        penalty = capacity_penalty(truck, order)
        expected = 0.8 * empty + 0.2 * penalty
        assert math.isclose(greedy_score(truck, order), expected, rel_tol=1e-9)


class TestHungarianCost:
    def test_valid_cost_is_empty_plus_penalty(self, make_truck, make_order):
        truck = make_truck(lat=12.97, lon=77.59, capacity=12.0)
        order = make_order(pickup_lat=12.98, pickup_lon=77.60, required_capacity=5.0)
        expected = empty_miles(truck, order) + capacity_penalty(truck, order)
        assert math.isclose(hungarian_cost(truck, order), expected, rel_tol=1e-9)

    def test_invalid_pair_uses_sentinel(self, make_truck, make_order):
        truck = make_truck(available=False)
        order = make_order(required_capacity=5.0)
        assert hungarian_cost(truck, order) == INVALID_COST

    def test_insufficient_capacity_uses_sentinel(self, make_truck, make_order):
        truck = make_truck(capacity=1.0)
        order = make_order(required_capacity=10.0)
        assert hungarian_cost(truck, order) == INVALID_COST


class TestConstraintToggles:
    def test_is_valid_pair_skips_availability_when_disabled(
        self, make_truck, make_order
    ):
        truck = make_truck(available=False)
        order = make_order(required_capacity=5.0)
        toggles = ConstraintToggles(
            enforceAvailability=False,
            enforceCapacity=True,
            enforceShiftWindow=True,
        )
        assert is_valid_pair(truck, order, toggles) is True

    def test_is_valid_pair_skips_capacity_when_disabled(
        self, make_truck, make_order
    ):
        truck = make_truck(capacity=1.0)
        order = make_order(required_capacity=10.0)
        toggles = ConstraintToggles(
            enforceAvailability=True,
            enforceCapacity=False,
            enforceShiftWindow=True,
        )
        assert is_valid_pair(truck, order, toggles) is True

    def test_is_valid_pair_skips_shift_when_disabled(
        self, make_truck, make_order
    ):
        truck = make_truck(shift_start="22:00", shift_end="06:00")
        order = make_order(requested_time="11:00")
        toggles = ConstraintToggles(
            enforceAvailability=True,
            enforceCapacity=True,
            enforceShiftWindow=False,
        )
        assert is_valid_pair(truck, order, toggles) is True

    def test_hungarian_cost_honours_toggles(self, make_truck, make_order):
        # Truck is too small under default toggles -> sentinel.
        truck = make_truck(capacity=1.0)
        order = make_order(required_capacity=10.0)
        assert hungarian_cost(truck, order) == INVALID_COST

        # With capacity check disabled, the cell should report a real cost.
        toggles = ConstraintToggles(
            enforceAvailability=True,
            enforceCapacity=False,
            enforceShiftWindow=True,
        )
        cost = hungarian_cost(truck, order, toggles=toggles)
        assert cost < INVALID_COST
        assert cost >= 0.0


class TestTimePenalty:
    def test_zero_when_order_is_at_shift_start(self, make_truck, make_order):
        truck = make_truck(shift_start="08:00", shift_end="18:00")
        order = make_order(requested_time="08:00")
        assert time_penalty(truck, order) == pytest.approx(0.0)

    def test_linear_in_hours_after_start(self, make_truck, make_order):
        truck = make_truck(shift_start="08:00", shift_end="18:00")
        order = make_order(requested_time="11:30")
        assert time_penalty(truck, order) == pytest.approx(3.5)

    def test_overnight_wrap(self, make_truck, make_order):
        # Shift starts at 22:00; a 23:30 order is 1.5 hours in.
        truck = make_truck(shift_start="22:00", shift_end="06:00")
        order = make_order(requested_time="23:30")
        assert time_penalty(truck, order) == pytest.approx(1.5)

        # Same shift, 03:00 order -> 5 hours in (22:00 -> 03:00 = 5h).
        late = make_order(requested_time="03:00")
        assert time_penalty(truck, late) == pytest.approx(5.0)

    def test_missing_request_time_returns_zero(
        self, make_truck, make_order
    ):
        # The order model still requires HH:MM, but if upstream code somehow
        # passes an empty string the helper must degrade gracefully rather
        # than throw on the split.
        truck = make_truck(shift_start="08:00", shift_end="18:00")
        order = make_order(requested_time="12:00")
        # Forge an empty requestedTime by bypassing validation — assignment
        # equivalent of "missing data" code path.
        order_dict = order.model_dump()
        order_dict["requestedTime"] = ""
        from app.models.order import Order as _O
        forged = _O.model_construct(**order_dict)
        assert time_penalty(truck, forged) == 0.0


class TestPriorityPenalty:
    def test_max_priority_zero_penalty(self, make_order):
        assert priority_penalty(make_order(priority=5)) == 0.0

    def test_min_priority_max_penalty(self, make_order):
        assert priority_penalty(make_order(priority=1)) == 4.0

    def test_mid_priority(self, make_order):
        assert priority_penalty(make_order(priority=3)) == 2.0


class TestExtendedCostFunctions:
    def test_greedy_score_with_all_four_weights(self, make_truck, make_order):
        truck = make_truck(
            lat=12.97, lon=77.59, capacity=12.0,
            shift_start="08:00", shift_end="18:00",
        )
        order = make_order(
            pickup_lat=12.98, pickup_lon=77.60,
            required_capacity=5.0,
            priority=2,
            requested_time="10:00",
        )
        expected = (
            0.5 * empty_miles(truck, order)
            + 0.5 * capacity_penalty(truck, order)
            + 0.5 * time_penalty(truck, order)
            + 0.5 * priority_penalty(order)
        )
        actual = greedy_score(
            truck, order,
            empty_w=0.5, capacity_w=0.5, time_w=0.5, priority_w=0.5,
        )
        assert math.isclose(actual, expected, rel_tol=1e-9)
