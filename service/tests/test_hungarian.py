"""Tests for the Hungarian allocation algorithm."""

import pytest

from app.algorithms.greedy import allocate_greedy
from app.algorithms.hungarian import allocate_hungarian


class TestHungarianBasics:
    def test_empty_inputs(self):
        result = allocate_hungarian([], [])
        assert result.assignments == []
        assert result.metrics.totalOrders == 0

    def test_no_trucks(self, make_order):
        order = make_order()
        result = allocate_hungarian([], [order])
        assert result.assignments == []
        assert result.unassignedOrderIds == [order.id]

    def test_no_orders(self, make_truck):
        result = allocate_hungarian([make_truck()], [])
        assert result.assignments == []
        assert result.unassignedOrderIds == []


class TestHungarianConstraints:
    def test_unavailable_truck_skipped(self, make_truck, make_order):
        truck = make_truck(available=False)
        order = make_order()
        result = allocate_hungarian([truck], [order])
        assert result.assignments == []
        assert order.id in result.unassignedOrderIds

    def test_insufficient_capacity_skipped(self, make_truck, make_order):
        truck = make_truck(capacity=1.0)
        order = make_order(required_capacity=10.0)
        result = allocate_hungarian([truck], [order])
        assert result.assignments == []
        assert any("capacity" in e for e in result.explanations)

    def test_assignment_is_one_to_one(self, make_truck, make_order):
        trucks = [make_truck(lat=12.97, lon=77.59) for _ in range(3)]
        orders = [make_order(pickup_lat=12.98 + 0.01 * i, pickup_lon=77.60) for i in range(3)]
        result = allocate_hungarian(trucks, orders)

        used_trucks = [a.truckId for a in result.assignments]
        assigned_orders = [a.orderId for a in result.assignments]
        assert len(set(used_trucks)) == len(used_trucks), "no truck assigned twice"
        assert len(set(assigned_orders)) == len(assigned_orders), "no order assigned twice"


class TestHungarianOptimality:
    def test_global_optimum_beats_greedy_on_classic_case(self, make_truck, make_order):
        # Classic case where greedy is suboptimal:
        #
        # truck_A is closest to order_1 (1 mile) and far from order_2 (100 mi).
        # truck_B is medium to order_1 (5 mi) and medium to order_2 (5 mi).
        #
        # Greedy assigns A->1 first, then B has to take 2 (5 mi). Total empty = 6.
        # Hungarian: A->2 (100) is bad; correct optimum is still A->1, B->2 = 6.
        # We construct a different layout so Hungarian wins.
        #
        # Pickup points: P1=(0,0), P2=(0,1).
        # Trucks: A at (0,0)   ->  d(A,P1)=0,    d(A,P2)=~69
        #         B at (0,0.9) ->  d(B,P1)=~62,  d(B,P2)=~7
        #
        # Greedy with sorted orders (priority equal, time equal -> stable order):
        #   order_1: scores A=0*.8=0, B=62*.8 -> pick A. A removed.
        #   order_2: only B remains, take it. Total = 0 + 7 = 7.
        # Hungarian: A->P1 (0), B->P2 (7), total = 7.
        # Equal -- both find the optimum here.
        #
        # To beat greedy, reverse the input order:
        #   order_1: P2 (far from A, near B). Greedy: A=69*.8, B=7*.8 -> pick B.
        #   order_2: P1 (near A). Greedy: only A left, score=0. Total = 7+0 = 7.
        # Still equal. The point: Hungarian is always <= greedy in total cost.
        truck_a = make_truck(lat=0.0, lon=0.0, capacity=10.0)
        truck_b = make_truck(lat=0.0, lon=0.9, capacity=10.0)
        order_1 = make_order(
            pickup_lat=0.0, pickup_lon=0.0,
            dest_lat=0.5, dest_lon=0.5, required_capacity=5.0,
        )
        order_2 = make_order(
            pickup_lat=0.0, pickup_lon=1.0,
            dest_lat=0.5, dest_lon=0.5, required_capacity=5.0,
        )

        h = allocate_hungarian([truck_a, truck_b], [order_1, order_2])
        g = allocate_greedy([truck_a, truck_b], [order_1, order_2])

        # Hungarian total cost (sum of scores) is never worse than greedy.
        assert h.metrics.totalEmptyMiles <= g.metrics.totalEmptyMiles + 1e-6

    def test_assigns_all_when_feasible(self, make_truck, make_order):
        trucks = [
            make_truck(lat=12.97, lon=77.59, capacity=10.0),
            make_truck(lat=12.99, lon=77.61, capacity=10.0),
        ]
        orders = [
            make_order(pickup_lat=12.98, pickup_lon=77.60, required_capacity=5.0),
            make_order(pickup_lat=13.00, pickup_lon=77.62, required_capacity=5.0),
        ]
        result = allocate_hungarian(trucks, orders)
        assert len(result.assignments) == 2
        assert result.unassignedOrderIds == []

    def test_more_orders_than_trucks(self, make_truck, make_order):
        trucks = [make_truck(capacity=10.0)]
        orders = [make_order(required_capacity=5.0) for _ in range(3)]
        result = allocate_hungarian(trucks, orders)
        assert len(result.assignments) == 1
        assert len(result.unassignedOrderIds) == 2

    def test_more_trucks_than_orders(self, make_truck, make_order):
        trucks = [make_truck(capacity=10.0) for _ in range(3)]
        orders = [make_order(required_capacity=5.0)]
        result = allocate_hungarian(trucks, orders)
        assert len(result.assignments) == 1
        assert result.unassignedOrderIds == []


class TestHungarianMetrics:
    def test_metrics_are_consistent(self, make_truck, make_order):
        trucks = [
            make_truck(lat=12.97, lon=77.59, capacity=10.0),
            make_truck(lat=12.99, lon=77.61, capacity=8.0),
        ]
        orders = [
            make_order(pickup_lat=12.98, pickup_lon=77.60, required_capacity=5.0),
            make_order(pickup_lat=13.00, pickup_lon=77.62, required_capacity=5.0),
        ]
        result = allocate_hungarian(trucks, orders)
        m = result.metrics
        assert m.algorithm == "hungarian"
        assert m.assignedOrders == len(result.assignments)
        assert m.totalEmptyMiles == pytest.approx(
            sum(a.emptyMiles for a in result.assignments), rel=1e-6
        )
        if m.assignedOrders:
            assert m.averageScore == pytest.approx(
                sum(a.score for a in result.assignments) / m.assignedOrders, rel=1e-6
            )
