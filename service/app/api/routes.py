from fastapi import APIRouter

from app.models.routing import RouteBatchRequest, RouteBatchResponse
from app.services.routing import fetch_route

router = APIRouter(prefix="/routes", tags=["routes"])


@router.post("/batch", response_model=RouteBatchResponse)
def batch(request: RouteBatchRequest) -> RouteBatchResponse:
    """Resolve a batch of road routes via OSRM (cached).

    Each segment is keyed by a caller-supplied ``id`` so the UI can
    join the response back to its specific polyline.
    """
    routes = {
        seg.id: fetch_route(
            seg.fromLatitude,
            seg.fromLongitude,
            seg.toLatitude,
            seg.toLongitude,
        )
        for seg in request.segments
    }
    return RouteBatchResponse(routes=routes)
