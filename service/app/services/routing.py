"""Road-route lookup against the public OSRM demo.

We hit ``https://router.project-osrm.org`` (driving profile) to convert each
``(from, to)`` lat/lon pair into a sequence of waypoints that the UI can
render as a polyline that actually follows roads.

The service is purely additive on top of the in-memory app: results are cached
in-process keyed by coordinates rounded to 5 decimals (~ 1 m precision). The
first allocation run on a fresh process makes one OSRM request per unique
segment; every subsequent render of the same fleet snapshot is served from
cache, so the dashboard stays responsive.

Failure modes
-------------

OSRM is a free public service with no uptime guarantees. Any exception
(network error, non-200 status, ``code != "Ok"``, malformed JSON) falls back
to a straight-line route whose distance is computed from Haversine and whose
duration assumes 40 km/h average speed. The fallback is cached too, so we
don't keep hammering a service that just told us it can't answer.
"""

from __future__ import annotations

import logging
from typing import Callable

import httpx

from app.algorithms.haversine import haversine_miles
from app.models.routing import RouteResult

logger = logging.getLogger(__name__)

OSRM_BASE_URL = "https://router.project-osrm.org/route/v1/driving"
OSRM_TIMEOUT_SECONDS = 5.0
FALLBACK_AVG_SPEED_KMH = 40.0
_METERS_PER_MILE = 1609.344

Fetcher = Callable[[float, float, float, float], RouteResult]

_cache: dict[tuple[float, float, float, float], RouteResult] = {}


def _cache_key(
    from_lat: float, from_lon: float, to_lat: float, to_lon: float
) -> tuple[float, float, float, float]:
    return (
        round(from_lat, 5),
        round(from_lon, 5),
        round(to_lat, 5),
        round(to_lon, 5),
    )


def _straight_line_fallback(
    from_lat: float, from_lon: float, to_lat: float, to_lon: float
) -> RouteResult:
    miles = haversine_miles(from_lat, from_lon, to_lat, to_lon)
    meters = miles * _METERS_PER_MILE
    # m / (km/h * 1000/3600) = m / (m/s) = seconds.
    seconds = meters / (FALLBACK_AVG_SPEED_KMH * 1000.0 / 3600.0)
    return RouteResult(
        coordinates=[[from_lat, from_lon], [to_lat, to_lon]],
        distanceMeters=round(meters, 2),
        durationSeconds=round(seconds, 2),
        isFallback=True,
    )


def _default_osrm_fetcher(
    from_lat: float, from_lon: float, to_lat: float, to_lon: float
) -> RouteResult:
    """Call the public OSRM demo and return its driving route.

    NOTE: OSRM expects ``lon,lat`` order in the URL path, and returns
    coordinates as ``[lon, lat]`` pairs. We swap to ``[lat, lon]`` before
    returning so the result is ready to drop into Leaflet.
    """
    url = f"{OSRM_BASE_URL}/{from_lon},{from_lat};{to_lon},{to_lat}"
    params = {"overview": "full", "geometries": "geojson"}
    with httpx.Client(timeout=OSRM_TIMEOUT_SECONDS) as client:
        response = client.get(url, params=params)
    response.raise_for_status()
    payload = response.json()
    if payload.get("code") != "Ok" or not payload.get("routes"):
        raise ValueError(f"OSRM returned non-Ok response: {payload.get('code')!r}")
    route = payload["routes"][0]
    lonlat_coords = route["geometry"]["coordinates"]
    latlon_coords = [[c[1], c[0]] for c in lonlat_coords]
    return RouteResult(
        coordinates=latlon_coords,
        distanceMeters=float(route["distance"]),
        durationSeconds=float(route["duration"]),
        isFallback=False,
    )


def fetch_route(
    from_lat: float,
    from_lon: float,
    to_lat: float,
    to_lon: float,
    *,
    fetcher: Fetcher | None = None,
) -> RouteResult:
    """Return a cached route, fetching from OSRM (or ``fetcher``) on miss.

    Any exception raised by the fetcher is swallowed and converted to a
    straight-line fallback. The fallback is also cached so we don't retry
    a known-bad route on every render.
    """
    key = _cache_key(from_lat, from_lon, to_lat, to_lon)
    cached = _cache.get(key)
    if cached is not None:
        return cached

    fn = fetcher or _default_osrm_fetcher
    try:
        result = fn(from_lat, from_lon, to_lat, to_lon)
    except Exception as exc:
        logger.warning(
            "OSRM lookup failed for (%s, %s) -> (%s, %s): %s",
            from_lat, from_lon, to_lat, to_lon, exc,
        )
        result = _straight_line_fallback(from_lat, from_lon, to_lat, to_lon)

    _cache[key] = result
    return result


def clear_cache() -> None:
    """Hook for tests; not exposed via the HTTP API."""
    _cache.clear()


def cache_size() -> int:
    return len(_cache)
