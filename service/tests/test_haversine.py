"""Tests for the Haversine distance utility."""

import math

import pytest

from app.algorithms.haversine import EARTH_RADIUS_MILES, haversine_miles


class TestHaversineBasics:
    def test_identical_points_is_zero(self):
        assert haversine_miles(12.97, 77.59, 12.97, 77.59) == 0.0

    def test_symmetric(self):
        a = haversine_miles(12.97, 77.59, 13.05, 77.65)
        b = haversine_miles(13.05, 77.65, 12.97, 77.59)
        assert math.isclose(a, b, rel_tol=1e-12)

    def test_non_negative(self):
        assert haversine_miles(12.97, 77.59, 13.05, 77.65) > 0


class TestHaversineKnownDistances:
    def test_antipodes_is_half_circumference(self):
        # Antipodal points are pi * R apart.
        distance = haversine_miles(0.0, 0.0, 0.0, 180.0)
        expected = math.pi * EARTH_RADIUS_MILES
        assert math.isclose(distance, expected, rel_tol=1e-6)

    def test_equator_quarter_turn(self):
        # 90 degrees of longitude on the equator is pi/2 * R.
        distance = haversine_miles(0.0, 0.0, 0.0, 90.0)
        expected = (math.pi / 2.0) * EARTH_RADIUS_MILES
        assert math.isclose(distance, expected, rel_tol=1e-6)

    def test_one_degree_latitude(self):
        # One degree of latitude is ~69 miles. Allow 0.5 mile slack.
        distance = haversine_miles(0.0, 0.0, 1.0, 0.0)
        assert 68.5 <= distance <= 69.5

    def test_bangalore_to_mumbai(self):
        # Bangalore ~ (12.9716, 77.5946), Mumbai ~ (19.0760, 72.8777).
        # Great-circle distance is ~ 519 miles.
        distance = haversine_miles(12.9716, 77.5946, 19.0760, 72.8777)
        assert 510 <= distance <= 530


class TestHaversineValidation:
    @pytest.mark.parametrize("lat", [-90.1, 90.1, 100.0, -180.0])
    def test_invalid_latitude_raises(self, lat):
        with pytest.raises(ValueError, match="Latitude"):
            haversine_miles(lat, 0.0, 0.0, 0.0)

    @pytest.mark.parametrize("lon", [-180.1, 180.1, 360.0])
    def test_invalid_longitude_raises(self, lon):
        with pytest.raises(ValueError, match="Longitude"):
            haversine_miles(0.0, lon, 0.0, 0.0)

    def test_second_point_validated(self):
        with pytest.raises(ValueError):
            haversine_miles(0.0, 0.0, 91.0, 0.0)
        with pytest.raises(ValueError):
            haversine_miles(0.0, 0.0, 0.0, 181.0)

    def test_boundary_values_are_valid(self):
        # No exception at the exact boundaries.
        haversine_miles(-90.0, -180.0, 90.0, 180.0)
