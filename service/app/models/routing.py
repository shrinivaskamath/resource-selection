"""Routing schemas for POST /routes/batch."""

from __future__ import annotations

from pydantic import BaseModel, Field


class RouteSegment(BaseModel):
    id: str
    fromLatitude: float = Field(..., ge=-90, le=90)
    fromLongitude: float = Field(..., ge=-180, le=180)
    toLatitude: float = Field(..., ge=-90, le=90)
    toLongitude: float = Field(..., ge=-180, le=180)


class RouteResult(BaseModel):
    # List of [lat, lon] pairs ready for Leaflet's Polyline component.
    coordinates: list[list[float]]
    distanceMeters: float
    durationSeconds: float
    isFallback: bool = False


class RouteBatchRequest(BaseModel):
    segments: list[RouteSegment] = Field(..., min_length=1)


class RouteBatchResponse(BaseModel):
    routes: dict[str, RouteResult]
