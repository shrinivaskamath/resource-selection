from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import (
    allocation_router,
    metrics_router,
    orders_router,
    routes_router,
    settings_router,
    trucks_router,
)
from app.services.seed import seed_all

app = FastAPI(
    title="Fleet Resource Allocation Engine",
    description="Truck delivery fleet optimization API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(trucks_router)
app.include_router(orders_router)
app.include_router(allocation_router)
app.include_router(metrics_router)
app.include_router(routes_router)
app.include_router(settings_router)


@app.on_event("startup")
def on_startup() -> None:
    seed_all()


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
