from app.api.allocation import router as allocation_router
from app.api.metrics import router as metrics_router
from app.api.orders import router as orders_router
from app.api.routes import router as routes_router
from app.api.settings import router as settings_router
from app.api.trucks import router as trucks_router

__all__ = [
    "allocation_router",
    "metrics_router",
    "orders_router",
    "routes_router",
    "settings_router",
    "trucks_router",
]
