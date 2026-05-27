from pydantic import BaseModel, Field

# Shift fields use 24-hour HH:MM strings (e.g. ``"06:00"``, ``"16:30"``). We
# validate the shape but not the ordering — the UI allows overnight
# shifts like 22:00 -> 06:00 so we don't reject ``end < start``.
SHIFT_TIME_PATTERN = r"^(?:[01]\d|2[0-3]):[0-5]\d$"


class TruckBase(BaseModel):
    name: str
    currentLatitude: float = Field(..., ge=-90, le=90)
    currentLongitude: float = Field(..., ge=-180, le=180)
    capacity: float = Field(..., gt=0)
    available: bool = True
    capabilities: list[str] = Field(default_factory=list)
    # Human-friendly place name (e.g. "Indiranagar") matching the truck's
    # current location. Used purely for display on the Fleet Resources page
    # and on map popups — the algorithm continues to drive off the lat/lon.
    locationName: str = Field(default="", max_length=80)
    shiftStart: str = Field(default="08:00", pattern=SHIFT_TIME_PATTERN)
    shiftEnd: str = Field(default="18:00", pattern=SHIFT_TIME_PATTERN)


class TruckCreate(TruckBase):
    pass


class TruckUpdate(BaseModel):
    name: str | None = None
    currentLatitude: float | None = Field(default=None, ge=-90, le=90)
    currentLongitude: float | None = Field(default=None, ge=-180, le=180)
    capacity: float | None = Field(default=None, gt=0)
    available: bool | None = None
    capabilities: list[str] | None = None
    locationName: str | None = Field(default=None, max_length=80)
    shiftStart: str | None = Field(default=None, pattern=SHIFT_TIME_PATTERN)
    shiftEnd: str | None = Field(default=None, pattern=SHIFT_TIME_PATTERN)


class Truck(TruckBase):
    id: str
