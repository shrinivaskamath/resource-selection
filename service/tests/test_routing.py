"""Tests for the OSRM-backed routing service and POST /routes/batch."""

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models.routing import RouteResult
from app.services import routing as routing_service
from app.services.routing import (
    _straight_line_fallback,
    cache_size,
    clear_cache,
    fetch_route,
)


@pytest.fixture(autouse=True)
def reset_cache():
    clear_cache()
    yield
    clear_cache()


@pytest.fixture
def client():
    return TestClient(app)


def _fake_route(from_lat: float, from_lon: float, to_lat: float, to_lon: float) -> RouteResult:
    """A predictable OSRM response: 3 waypoints, fixed distance/duration."""
    mid_lat = (from_lat + to_lat) / 2
    mid_lon = (from_lon + to_lon) / 2
    return RouteResult(
        coordinates=[[from_lat, from_lon], [mid_lat, mid_lon], [to_lat, to_lon]],
        distanceMeters=1234.5,
        durationSeconds=120.0,
        isFallback=False,
    )


class TestFetchRouteCache:
    def test_cache_hit_avoids_second_fetch(self):
        calls = []

        def counting(*args):
            calls.append(args)
            return _fake_route(*args)

        a = fetch_route(12.97, 77.60, 12.98, 77.61, fetcher=counting)
        b = fetch_route(12.97, 77.60, 12.98, 77.61, fetcher=counting)

        assert a == b
        assert len(calls) == 1
        assert cache_size() == 1

    def test_different_coords_are_separate_cache_entries(self):
        calls = []

        def counting(*args):
            calls.append(args)
            return _fake_route(*args)

        fetch_route(12.97, 77.60, 12.98, 77.61, fetcher=counting)
        fetch_route(13.00, 77.60, 12.98, 77.61, fetcher=counting)

        assert len(calls) == 2
        assert cache_size() == 2

    def test_coords_rounded_to_five_decimals_share_cache(self):
        # 12.9700001 and 12.9700002 both round to 12.97000 -> same key.
        calls = []

        def counting(*args):
            calls.append(args)
            return _fake_route(*args)

        fetch_route(12.9700001, 77.60, 12.98, 77.61, fetcher=counting)
        fetch_route(12.9700002, 77.60, 12.98, 77.61, fetcher=counting)

        assert len(calls) == 1

    def test_coords_differing_in_fifth_decimal_are_distinct(self):
        calls = []

        def counting(*args):
            calls.append(args)
            return _fake_route(*args)

        fetch_route(12.97001, 77.60, 12.98, 77.61, fetcher=counting)
        fetch_route(12.97002, 77.60, 12.98, 77.61, fetcher=counting)

        assert len(calls) == 2


class TestFetchRouteFallback:
    def test_exception_returns_straight_line_fallback(self):
        def raises(*_args):
            raise RuntimeError("OSRM down")

        result = fetch_route(12.97, 77.60, 12.98, 77.61, fetcher=raises)
        assert result.isFallback is True
        assert result.coordinates == [[12.97, 77.60], [12.98, 77.61]]
        assert result.distanceMeters > 0
        assert result.durationSeconds > 0

    def test_fallback_is_cached_no_retry_storm(self):
        calls = []

        def raises(*args):
            calls.append(args)
            raise RuntimeError("transient")

        fetch_route(12.97, 77.60, 12.98, 77.61, fetcher=raises)
        fetch_route(12.97, 77.60, 12.98, 77.61, fetcher=raises)
        fetch_route(12.97, 77.60, 12.98, 77.61, fetcher=raises)

        assert len(calls) == 1, "OSRM must not be re-hit after a failure"

    def test_straight_line_fallback_distance_matches_haversine(self):
        # Verify the fallback's distance is consistent with the Haversine util.
        from app.algorithms.haversine import haversine_miles

        fallback = _straight_line_fallback(12.97, 77.60, 12.98, 77.61)
        expected_miles = haversine_miles(12.97, 77.60, 12.98, 77.61)
        expected_meters = expected_miles * 1609.344
        assert fallback.distanceMeters == pytest.approx(round(expected_meters, 2), abs=0.05)


class TestBatchEndpoint:
    def test_returns_route_per_segment(self, client, monkeypatch):
        monkeypatch.setattr(routing_service, "_default_osrm_fetcher", _fake_route)

        response = client.post(
            "/routes/batch",
            json={
                "segments": [
                    {
                        "id": "seg-a",
                        "fromLatitude": 12.97,
                        "fromLongitude": 77.60,
                        "toLatitude": 12.98,
                        "toLongitude": 77.61,
                    },
                    {
                        "id": "seg-b",
                        "fromLatitude": 12.93,
                        "fromLongitude": 77.62,
                        "toLatitude": 12.94,
                        "toLongitude": 77.63,
                    },
                ]
            },
        )
        assert response.status_code == 200
        body = response.json()
        assert set(body["routes"].keys()) == {"seg-a", "seg-b"}
        assert body["routes"]["seg-a"]["distanceMeters"] == 1234.5
        assert len(body["routes"]["seg-a"]["coordinates"]) == 3
        assert body["routes"]["seg-a"]["isFallback"] is False

    def test_endpoint_falls_back_when_osrm_unreachable(self, client, monkeypatch):
        def boom(*_args):
            raise RuntimeError("network down")

        monkeypatch.setattr(routing_service, "_default_osrm_fetcher", boom)

        response = client.post(
            "/routes/batch",
            json={
                "segments": [
                    {
                        "id": "only",
                        "fromLatitude": 12.97,
                        "fromLongitude": 77.60,
                        "toLatitude": 12.98,
                        "toLongitude": 77.61,
                    }
                ]
            },
        )
        assert response.status_code == 200
        body = response.json()
        assert body["routes"]["only"]["isFallback"] is True
        assert len(body["routes"]["only"]["coordinates"]) == 2

    def test_empty_segments_rejected(self, client):
        response = client.post("/routes/batch", json={"segments": []})
        assert response.status_code == 422

    def test_invalid_latitude_rejected(self, client):
        response = client.post(
            "/routes/batch",
            json={
                "segments": [
                    {
                        "id": "bad",
                        "fromLatitude": 95.0,
                        "fromLongitude": 77.60,
                        "toLatitude": 12.98,
                        "toLongitude": 77.61,
                    }
                ]
            },
        )
        assert response.status_code == 422

    def test_batch_reuses_cache_across_requests(self, client, monkeypatch):
        calls = []

        def counting(*args):
            calls.append(args)
            return _fake_route(*args)

        monkeypatch.setattr(routing_service, "_default_osrm_fetcher", counting)

        payload = {
            "segments": [
                {
                    "id": "seg",
                    "fromLatitude": 12.97,
                    "fromLongitude": 77.60,
                    "toLatitude": 12.98,
                    "toLongitude": 77.61,
                }
            ]
        }
        client.post("/routes/batch", json=payload).raise_for_status()
        client.post("/routes/batch", json=payload).raise_for_status()
        assert len(calls) == 1
