"""HTTP surface for the in-memory allocation settings."""

from __future__ import annotations

from fastapi import APIRouter

from app.models.settings import AllocationSettings, AllocationSettingsUpdate
from app.services.settings import (
    get_settings,
    reset_settings,
    update_settings,
)

router = APIRouter(prefix="/settings", tags=["settings"])


@router.get("", response_model=AllocationSettings)
def read_settings() -> AllocationSettings:
    """Return the currently active allocation settings."""
    return get_settings()


@router.put("", response_model=AllocationSettings)
def write_settings(patch: AllocationSettingsUpdate) -> AllocationSettings:
    """Merge a partial update into the current settings and return the result.

    Omitted top-level groups (``greedy`` / ``hungarian``) keep their current
    values; a group included in the payload must specify both of its
    weights.
    """
    return update_settings(patch)


@router.post("/reset", response_model=AllocationSettings)
def reset_to_defaults() -> AllocationSettings:
    """Restore the built-in defaults (``0.8/0.2`` greedy, ``1.0/1.0`` hungarian)."""
    return reset_settings()
