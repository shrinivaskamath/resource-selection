from pydantic import BaseModel, Field

# Orders are scheduled within a single (implicit) day, so we keep only the
# time of day. 24-hour HH:MM strings keep the schema obvious and sort
# correctly as strings ("08:00" < "12:30" < "18:45").
REQUESTED_TIME_PATTERN = r"^(?:[01]\d|2[0-3]):[0-5]\d$"


class OrderBase(BaseModel):
    pickupLatitude: float = Field(..., ge=-90, le=90)
    pickupLongitude: float = Field(..., ge=-180, le=180)
    destinationLatitude: float = Field(..., ge=-90, le=90)
    destinationLongitude: float = Field(..., ge=-180, le=180)
    requiredCapacity: float = Field(..., gt=0)
    priority: int = Field(default=1, ge=1, le=5)
    requestedTime: str = Field(..., pattern=REQUESTED_TIME_PATTERN)
    # Human-friendly place names corresponding to the pickup / destination
    # coordinates. Used for display only; the algorithm still drives off
    # the four numeric lat/lon fields above.
    sourceLocationName: str = Field(default="", max_length=80)
    destinationLocationName: str = Field(default="", max_length=80)


class OrderCreate(OrderBase):
    pass


class OrderUpdate(BaseModel):
    pickupLatitude: float | None = Field(default=None, ge=-90, le=90)
    pickupLongitude: float | None = Field(default=None, ge=-180, le=180)
    destinationLatitude: float | None = Field(default=None, ge=-90, le=90)
    destinationLongitude: float | None = Field(default=None, ge=-180, le=180)
    requiredCapacity: float | None = Field(default=None, gt=0)
    priority: int | None = Field(default=None, ge=1, le=5)
    requestedTime: str | None = Field(default=None, pattern=REQUESTED_TIME_PATTERN)
    sourceLocationName: str | None = Field(default=None, max_length=80)
    destinationLocationName: str | None = Field(default=None, max_length=80)


class Order(OrderBase):
    id: str
