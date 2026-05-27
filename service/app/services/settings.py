"""Process-local allocation settings.

State lives in a module-level singleton — same lifetime semantics as
``app.services.storage.InMemoryStore``. Restarting the service wipes any
overrides back to ``DEFAULTS``.

The numeric defaults below mirror the literals that used to live directly
inside ``app.algorithms.scoring`` so that with no configuration the system
behaves exactly as before. The two new weights (``orderTimeWeight`` and
``priorityWeight``) default to ``0.0`` so they're effectively off until the
operator opts in. The constraint toggles default to ``True`` so feasibility
checks remain strict by default.
"""

from __future__ import annotations

from app.models.settings import (
    AlgorithmWeights,
    AllocationSettings,
    AllocationSettingsUpdate,
    ConstraintToggles,
)

DEFAULTS: AllocationSettings = AllocationSettings(
    greedy=AlgorithmWeights(
        emptyMilesWeight=0.8,
        capacityPenaltyWeight=0.2,
        orderTimeWeight=0.0,
        priorityWeight=0.0,
    ),
    hungarian=AlgorithmWeights(
        emptyMilesWeight=1.0,
        capacityPenaltyWeight=1.0,
        orderTimeWeight=0.0,
        priorityWeight=0.0,
    ),
    constraints=ConstraintToggles(),
)


_current: AllocationSettings = DEFAULTS.model_copy(deep=True)


def get_settings() -> AllocationSettings:
    """Return the live settings. The returned object is a defensive copy so
    callers can't mutate the singleton by accident."""
    return _current.model_copy(deep=True)


def update_settings(patch: AllocationSettingsUpdate) -> AllocationSettings:
    """Merge ``patch`` into the current settings and return the new state.

    Any top-level group may be omitted from ``patch`` (it then stays
    unchanged). A provided group must be fully specified — partial weights
    within a group would risk an inconsistent objective function, so we
    require all fields together at the Pydantic layer.
    """
    global _current
    merged = _current.model_copy(deep=True)
    if patch.greedy is not None:
        merged.greedy = patch.greedy.model_copy(deep=True)
    if patch.hungarian is not None:
        merged.hungarian = patch.hungarian.model_copy(deep=True)
    if patch.constraints is not None:
        merged.constraints = patch.constraints.model_copy(deep=True)
    _current = merged
    return _current.model_copy(deep=True)


def reset_settings() -> AllocationSettings:
    """Restore the original defaults."""
    global _current
    _current = DEFAULTS.model_copy(deep=True)
    return _current.model_copy(deep=True)
