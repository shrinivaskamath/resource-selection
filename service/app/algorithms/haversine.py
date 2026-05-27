"""Haversine distance utility.

Returns distances in **miles** to align with the business metric of empty miles
and loaded miles. The Earth's mean radius used here is 3958.7613 miles.
"""

from __future__ import annotations

import math

EARTH_RADIUS_MILES = 3958.7613


def haversine_miles(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float,
) -> float:
    """Great-circle distance between two (lat, lon) points in miles.

    Inputs are in decimal degrees. The result is always non-negative; identical
    points yield exactly 0.0.
    """
    if not (-90.0 <= lat1 <= 90.0 and -90.0 <= lat2 <= 90.0):
        raise ValueError("Latitude must be between -90 and 90 degrees")
    if not (-180.0 <= lon1 <= 180.0 and -180.0 <= lon2 <= 180.0):
        raise ValueError("Longitude must be between -180 and 180 degrees")

    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.asin(math.sqrt(min(1.0, a)))
    return EARTH_RADIUS_MILES * c
