"""Tests for the greedy allocation algorithm."""

import pytest

from app.algorithms.greedy import allocate_greedy


class TestGreedyBasics:
    def test_empty_inputs_yields_empty_result(self):
        result = allocate_greedy([], [])
        assert result.assignments == []
        assert result.unassignedOrderIds == []
        assert result.metrics.totalOrders == 0
        assert result.metrics.assignedOrders == 0
        assert result.metrics.averageEmptyMiles == 0.0

    def test_orders_with_no_trucks_all_unassigned(self, make_order):
        order = make_order()
        result = allocate_greedy([], [order])
        assert result.assignments == []
        assert result.unassignedOrderIds == [order.id]
        assert "no trucks in fleet" in result.explanations[0]

    def test_single_truck_single_order(self, make_truck, make_order):
        truck = make_truck(lat=12.97, lon=77.59, capacity=10.0)
        order = make_order(
            pickup_lat=12.98, pickup_lon=77.60, required_capacity=5.0
        )
        result = allocate_greedy([truck], [order])
        assert len(result.assignments) == 1
        a = result.assignments[0]
        assert a.truckId == truck.id
        assert a.orderId == order.id
        assert a.emptyMiles > 0
        assert a.loadedMiles >= 0
        assert a.algorithm == "greedy"
        assert "score=" in a.explanation


class TestGreedyConstraints:
    def test_unavailable_truck_not_assigned(self, make_truck, make_order):
        truck = make_truck(available=False)
        order = make_order(required_capacity=1.0)
        result = allocate_greedy([truck], [order])
        assert result.assignments == []
        assert order.id in result.unassignedOrderIds
        assert any("no available trucks" in e for e in result.explanations)

    def test_insufficient_capacity_not_assigned(self, make_truck, make_order):
        truck = make_truck(capacity=2.0)
        order = make_order(required_capacity=10.0)
        result = allocate_greedy([truck], [order])
        assert result.assignments == []
        assert any("capacity >=" in e for e in result.explanations)

    def test_one_truck_cannot_serve_two_orders(self, make_truck, make_order):
        truck = make_truck(capacity=10.0)
        order_a = make_order(required_capacity=5.0)
        order_b = make_order(required_capacity=5.0)
        result = allocate_greedy([truck], [order_a, order_b])
        assert len(result.assignments) == 1
        assert len(result.unassignedOrderIds) == 1

    def test_picks_lowest_score_truck(self, make_truck, make_order):
        # Near truck at the pickup point, far truck 0.5 deg away.
        near = make_truck(lat=12.98, lon=77.60, capacity=10.0)
        far = make_truck(lat=13.50, lon=78.10, capacity=10.0)
        order = make_order(
            pickup_lat=12.98, pickup_lon=77.60, required_capacity=5.0
        )
        result = allocate_greedy([near, far], [order])
        assert result.assignments[0].truckId == near.id


class TestGreedyPriority:
    def test_higher_priority_order_assigned_first(self, make_truck, make_order):
        # Only one truck so only one order wins. The high-priority one should.
        truck = make_truck(lat=12.97, lon=77.59, capacity=10.0)
        low = make_order(
            pickup_lat=12.97, pickup_lon=77.59,
            required_capacity=5.0, priority=1, requested_time="10:00",
        )
        high = make_order(
            pickup_lat=13.10, pickup_lon=77.70,  # farther, but priority 5
            required_capacity=5.0, priority=5, requested_time="12:00",
        )
        result = allocate_greedy([truck], [low, high])
        assert len(result.assignments) == 1
        assert result.assignments[0].orderId == high.id


class TestGreedyMetrics:
    def test_metrics_aggregate_correctly(self, make_truck, make_order):
        t1 = make_truck(lat=12.97, lon=77.59, capacity=10.0)
        t2 = make_truck(lat=12.99, lon=77.61, capacity=8.0)
        o1 = make_order(pickup_lat=12.98, pickup_lon=77.60, required_capacity=5.0)
        o2 = make_order(pickup_lat=13.00, pickup_lon=77.62, required_capacity=5.0)
        result = allocate_greedy([t1, t2], [o1, o2])
        m = result.metrics
        assert m.totalOrders == 2
        assert m.assignedOrders == 2
        assert m.unassignedOrders == 0
        assert m.totalEmptyMiles == pytest.approx(
            sum(a.emptyMiles for a in result.assignments), rel=1e-6
        )
        assert m.averageEmptyMiles == pytest.approx(
            m.totalEmptyMiles / 2, rel=1e-6
        )

    def test_explanations_match_assignments_and_unassigned(
        self, make_truck, make_order
    ):
        truck = make_truck(capacity=10.0)
        served = make_order(required_capacity=5.0)
        too_big = make_order(required_capacity=50.0)
        result = allocate_greedy([truck], [served, too_big])
        # one assignment explanation + one unassigned explanation
        assert len(result.explanations) == 2
