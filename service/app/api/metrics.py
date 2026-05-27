from fastapi import APIRouter

from app.models.metrics import FleetMetrics
from app.services.metrics import build_metrics
from app.services.storage import store

router = APIRouter(tags=["metrics"])


@router.get("/metrics", response_model=FleetMetrics)
def get_metrics() -> FleetMetrics:
    return build_metrics(store)
