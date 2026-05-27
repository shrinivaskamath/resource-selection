"""Curated demo seed: 5 trucks and 12 orders around Bangalore.

The dataset is deliberately small and deterministic so the difference between
the two allocation algorithms is easy to inspect by hand and clearly visible
on the dashboard and comparison page.

Design philosophy
-----------------

We want Greedy and Hungarian to produce *visibly different* assignments on the
same input. To engineer that:

1. **Priority-5 orders are placed in the corridors between two trucks.**
   Greedy processes them first and burns through the inner-city trucks
   (T1 MG-Road, T2 Koramangala, T3 Indiranagar) with mid-range empty-mile
   trips.

2. **Priority-3 orders are placed a few hundred metres from specific trucks.**
   Hungarian, working globally, will park those trucks on these orders
   (very short empty legs of ~0.2–0.4 miles each). Greedy can't see that far
   ahead — it has already committed those trucks to the priority-5 orders, so
   it has to bring trucks in from elsewhere with much longer empty miles.
   The small offset (rather than exact co-location) keeps the empty leg
   visible on the map while preserving Hungarian's global optimum.

3. **One heavy-capacity order (13 t)** can only be fulfilled by T3 (cap 12 t
   → infeasible) or T5 (cap 15 t). Exercises the capacity-penalty logic.

4. **Trucks have varied capacities and capabilities** so the UI shows a
   realistic-looking fleet.

The net effect on the default seed: Hungarian finds an assignment with
roughly an order of magnitude fewer total empty miles than Greedy.
"""

from __future__ import annotations

from app.models.order import OrderCreate
from app.models.truck import TruckCreate
from app.services.storage import store

DEMO_TRUCKS: list[dict] = [
    {
        "name": "MG-Road-01",
        "lat": 12.9740, "lon": 77.6050,
        "capacity": 10.0, "available": True,
        "capabilities": ["express"],
        "location": "MG Road",
        "shift_start": "06:00", "shift_end": "14:00",
    },
    {
        "name": "Koramangala-02",
        "lat": 12.9350, "lon": 77.6210,
        "capacity": 8.0, "available": True,
        "capabilities": [],
        "location": "Koramangala",
        "shift_start": "08:00", "shift_end": "18:00",
    },
    {
        "name": "Indiranagar-03",
        "lat": 12.9710, "lon": 77.6410,
        "capacity": 12.0, "available": True,
        "capabilities": ["refrigerated"],
        "location": "Indiranagar",
        "shift_start": "07:00", "shift_end": "17:00",
    },
    {
        "name": "Hebbal-04",
        "lat": 13.0450, "lon": 77.5950,
        "capacity": 6.0, "available": True,
        "capabilities": [],
        "location": "Hebbal",
        "shift_start": "09:00", "shift_end": "19:00",
    },
    {
        "name": "ElectronicCity-05",
        "lat": 12.8440, "lon": 77.6590,
        "capacity": 15.0, "available": True,
        "capabilities": ["oversized"],
        "location": "Electronic City",
        "shift_start": "06:00", "shift_end": "18:00",
    },
]


DEMO_ORDERS: list[dict] = [
    # ---- Priority 5: contested corridors (greedy processes first) -----------
    {
        "pickup": (12.9550, 77.6100), "source": "Domlur",
        "dest":   (12.9450, 77.5850), "destination": "Wilson Garden",
        "capacity": 3.0, "priority": 5, "time": "09:00",
        "note": "O1 — between T1 (MG-Road) and T2 (Koramangala)",
    },
    {
        "pickup": (12.9650, 77.6350), "source": "Indiranagar",
        "dest":   (12.9850, 77.6600), "destination": "Marathahalli",
        "capacity": 4.0, "priority": 5, "time": "10:00",
        "note": "O2 — between T1 and T3 (Indiranagar)",
    },
    {
        "pickup": (12.9780, 77.5980), "source": "MG Road",
        "dest":   (12.9500, 77.5800), "destination": "Jayanagar",
        "capacity": 2.0, "priority": 5, "time": "11:00",
        "note": "O3 — near T1, also reachable by T4",
    },

    # ---- Priority 4: mid-priority corridor ----------------------------------
    {
        "pickup": (12.9000, 77.6100), "source": "BTM Layout",
        "dest":   (12.8700, 77.6400), "destination": "HSR Layout",
        "capacity": 5.0, "priority": 4, "time": "12:00",
        "note": "O4 — between T2 and T5 (Electronic City)",
    },

    # ---- Priority 3: pickups parked near specific trucks --------------------
    # Each pickup is offset by ~0.003-0.005 degrees (~300-500 m) from its
    # target truck — close enough that Hungarian still picks the obvious
    # pairing, far enough that the empty leg is visible on the map.
    {
        "pickup": (12.9770, 77.6080), "source": "MG Road",
        "dest":   (12.9200, 77.6000), "destination": "JP Nagar",
        "capacity": 2.0, "priority": 3, "time": "09:30",
        "note": "O5 — pickup ~450 m from T1",
    },
    {
        "pickup": (12.9320, 77.6240), "source": "Koramangala",
        "dest":   (12.9100, 77.6400), "destination": "HSR Layout",
        "capacity": 3.0, "priority": 3, "time": "10:30",
        "note": "O6 — pickup ~450 m from T2",
    },
    {
        "pickup": (12.9740, 77.6380), "source": "Indiranagar",
        "dest":   (12.9800, 77.6800), "destination": "Marathahalli",
        "capacity": 4.0, "priority": 3, "time": "11:30",
        "note": "O7 — pickup ~440 m from T3",
    },
    {
        "pickup": (13.0420, 77.5915), "source": "Hebbal",
        "dest":   (13.0000, 77.5800), "destination": "Yelahanka",
        "capacity": 3.0, "priority": 3, "time": "14:00",
        "note": "O8 — pickup ~470 m from T4 (afternoon, after T1 clocks out)",
    },

    # ---- Priority 2: capacity-constrained heavy load ------------------------
    {
        "pickup": (12.8600, 77.6500), "source": "Electronic City",
        "dest":   (12.8300, 77.7000), "destination": "Sarjapur",
        "capacity": 13.0, "priority": 2, "time": "10:00",
        "note": "O9 — heavy, only T5 (cap 15) feasible",
    },

    # ---- Priority 1: outliers nobody is close to ----------------------------
    {
        "pickup": (12.9900, 77.7000), "source": "Whitefield",
        "dest":   (13.0000, 77.7300), "destination": "Hoodi",
        "capacity": 4.0, "priority": 1, "time": "16:30",
        "note": "O10 — far east; late afternoon, T1 already off shift",
    },
    {
        "pickup": (12.8600, 77.5800), "source": "Banashankari",
        "dest":   (12.8800, 77.5600), "destination": "Kanakapura Road",
        "capacity": 2.0, "priority": 1, "time": "11:00",
        "note": "O11 — south-west outskirts",
    },
    {
        "pickup": (12.9400, 77.6600), "source": "Marathahalli",
        "dest":   (12.9200, 77.6900), "destination": "HSR Layout",
        "capacity": 3.0, "priority": 1, "time": "13:00",
        "note": "O12 — between T2 and T3",
    },
]


def seed_all() -> None:
    """Populate the in-memory store with the demo dataset.

    Idempotent: if the store already contains data, this is a no-op so a
    process restart doesn't pile duplicates on top of any user-created entities.
    """
    if store.trucks or store.orders:
        return

    for spec in DEMO_TRUCKS:
        store.create_truck(
            TruckCreate(
                name=spec["name"],
                currentLatitude=spec["lat"],
                currentLongitude=spec["lon"],
                capacity=spec["capacity"],
                available=spec["available"],
                capabilities=spec["capabilities"],
                locationName=spec["location"],
                shiftStart=spec["shift_start"],
                shiftEnd=spec["shift_end"],
            )
        )

    for spec in DEMO_ORDERS:
        store.create_order(
            OrderCreate(
                pickupLatitude=spec["pickup"][0],
                pickupLongitude=spec["pickup"][1],
                destinationLatitude=spec["dest"][0],
                destinationLongitude=spec["dest"][1],
                requiredCapacity=spec["capacity"],
                priority=spec["priority"],
                requestedTime=spec["time"],
                sourceLocationName=spec["source"],
                destinationLocationName=spec["destination"],
            )
        )
