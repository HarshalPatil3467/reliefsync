from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional, Dict, Any, List
import json
import math
import asyncio

from app.services.weather_service import get_weather

from app.services.district_service import get_all_india_weather

from app.services.risk_engine import (

    calculate_risk,

    calculate_multi_hazard_risk,

)

from app.services.river_service import get_latest_river_data

from app.services.landslide_service import (

    calculate_district_landslide_risk,

)

from app.services.tsunami_service import (

    fetch_incois_status,

)



router = APIRouter()



# ==========================================================

# POPULATION DATA



# ==========================================================

POPULATION_FILE = (

    Path(__file__).resolve().parent.parent

    / "data"

    / "district_population_2025.json"

)

with open(

    POPULATION_FILE,

    "r",

    encoding="utf-8",

) as file:

    DISTRICT_POPULATION = json.load(file)

POPULATION_BY_ID = {

    item["id"]: item["population_2025"]

    for item in DISTRICT_POPULATION

}



def _risk_label_for_score(score: float) -> str:

    """Map a validated aggregate score to the app's standard risk labels."""

    if score >= 70:

        return "HIGH"

    if score >= 40:

        return "MEDIUM"

    return "LOW"



def _finalize_overall_risk(hazards: dict) -> tuple[Optional[int], str, str]:
    """Aggregate only finite, scoreable hazard assessments.

    A numeric zero is a valid score. NO_DATA/UNKNOWN/UNAVAILABLE statuses
    are not scoreable even if a stale or inconsistent score is present.
    LIMITED_DATA scores contribute to the estimate but mark the aggregate
    as incomplete.
    """
    valid_scores: list[float] = []
    has_incomplete_inputs = False
    unavailable_statuses = {"NO_DATA", "UNKNOWN", "UNAVAILABLE"}

    for hazard in hazards.values():
        if not isinstance(hazard, dict):
            has_incomplete_inputs = True
            continue

        status = str(hazard.get("status") or "UNKNOWN").strip().upper()
        score = hazard.get("score")
        if score is None or status in unavailable_statuses:
            has_incomplete_inputs = True
            continue

        try:
            score_value = float(score)
        except (TypeError, ValueError, OverflowError):
            has_incomplete_inputs = True
            continue

        if not math.isfinite(score_value) or not 0 <= score_value <= 100:
            has_incomplete_inputs = True
            continue

        valid_scores.append(score_value)
        if status == "LIMITED_DATA":
            has_incomplete_inputs = True

    if not valid_scores:
        return None, "NO_DATA", "NO_DATA"

    score = int(round(max(valid_scores)))
    data_status = "LIMITED_DATA" if has_incomplete_inputs else "AVAILABLE"
    return score, _risk_label_for_score(score), data_status


def _summarize_hazards(regions: list[dict], hazard_names: list[str]) -> dict:
    """Count valid complete, limited-input, and unavailable assessments."""
    summary = {}
    unavailable_statuses = {"NO_DATA", "UNKNOWN", "UNAVAILABLE"}

    for hazard_name in hazard_names:
        available = limited_data = no_data = 0
        for region in regions:
            region_hazards = region.get("hazards") or {}
            hazard = region_hazards.get(hazard_name) or {}
            if not isinstance(hazard, dict):
                no_data += 1
                continue

            status = str(hazard.get("status") or "UNKNOWN").strip().upper()
            score = hazard.get("score")
            try:
                score_value = float(score) if score is not None else None
            except (TypeError, ValueError, OverflowError):
                score_value = None

            score_is_valid = (
                score_value is not None
                and math.isfinite(score_value)
                and 0 <= score_value <= 100
            )
            if not score_is_valid or status in unavailable_statuses:
                no_data += 1
            elif status == "LIMITED_DATA":
                limited_data += 1
            else:
                available += 1

        summary[hazard_name] = {
            "available": available,
            "limited_data": limited_data,
            "no_data": no_data,
        }
    return summary
# ==========================================================

# BASIC APIS



# ==========================================================



# Disasters, shelters, inventory, and emergency-requests are handled by operational_routes.py




@router.get("/regions")

def regions():

    return {

        "items": [

            {

                "id": "r1",

                "name": "Mumbai Suburban",

                "state": "Maharashtra",

                "risk": "HIGH",

                "score": 87,

                "rainfall": 214,

                "river": "Critical",

                "population": 185000,

                "elevation": "Low",

                "weather_severity": "Severe",

                "assistance": "Very High",

            },

            {

                "id": "r2",

                "name": "Thane",

                "state": "Maharashtra",

                "risk": "HIGH",

                "score": 82,

                "rainfall": 198,

                "river": "High",

                "population": 150000,

                "elevation": "Low",

                "weather_severity": "Severe",

                "assistance": "High",

            },

            {

                "id": "r3",

                "name": "Pune",

                "state": "Maharashtra",

                "risk": "MEDIUM",

                "score": 61,

                "rainfall": 132,

                "river": "Moderate",

                "population": 95000,

                "elevation": "Medium",

                "weather_severity": "Moderate",

                "assistance": "Medium",

            },

            {

                "id": "r4",

                "name": "Nashik",

                "state": "Maharashtra",

                "risk": "LOW",

                "score": 34,

                "rainfall": 82,

                "river": "Normal",

                "population": 52000,

                "elevation": "Medium",

                "weather_severity": "Low",

                "assistance": "Low",

            },

        ]

    }



# Shelters, inventory, and requests are handled by operational_routes.py




# AI Risk Heatmap is handled by operational_routes.py

# ==========================================================

# AI RESOURCE ALLOCATION



# ==========================================================



class DispatchAllocationRequest(BaseModel):
    shelter_id: str
    food: Optional[int] = 0
    water: Optional[int] = 0
    medicine: Optional[int] = 0
    blankets: Optional[int] = 0
    notes: Optional[str] = None


@router.get("/ai/resource-allocation")
def allocation(
    shelter_id: Optional[str] = None,
    recalculate: bool = False,
):
    from app.services.ai_coordination_service import calculate_shelter_resource_allocations
    return calculate_shelter_resource_allocations(
        shelter_id=shelter_id,
        recalculate=recalculate,
    )


@router.post("/ai/resource-allocation/dispatch")
def dispatch_resource_allocation(payload: DispatchAllocationRequest):
    from app.services.ai_coordination_service import dispatch_shelter_allocation
    return dispatch_shelter_allocation(
        shelter_id=payload.shelter_id,
        food=payload.food or 0,
        water=payload.water or 0,
        medicine=payload.medicine or 0,
        blankets=payload.blankets or 0,
        notes=payload.notes,
    )


# ==========================================================
# AI DEMAND PREDICTION
# ==========================================================

@router.get("/ai/demand-prediction")
def demand(
    shelter_id: Optional[str] = None,
    days: int = 7,
):
    from app.services.ai_coordination_service import get_shelter_demand_predictions
    return get_shelter_demand_predictions(
        shelter_id=shelter_id,
        days=days,
    )



# ==========================================================

# ANALYTICS



# ==========================================================



# Analytics is handled by operational_routes.py




# ==========================================================

# TEST: WEATHER



# ==========================================================



@router.get("/test/weather")



async def test_weather():

    weather = await get_weather(

        19.2183,

        72.9781,

    )

    return {

        "success": True,

        "location": "Thane",

        "weather": weather,

    }



# ==========================================================

# TEST: INDIA WEATHER



# ==========================================================



@router.get("/test/india-weather")



async def test_india_weather():

    data = await get_all_india_weather()

    return {

        "success": True,

        "district_count": len(data),

        "sample": data[:5],

    }



# ==========================================================

# TEST: RIVER



# ==========================================================



@router.get("/test/river")



async def test_river():

    return await get_latest_river_data()



@router.get("/debug/river-coverage")



async def debug_river_coverage():

    river_data = await get_latest_river_data()

    stations = river_data.get(

        "stations",

        {}

    )

    items = []

    for station in stations.values():

        items.append({

            "station": station.get("station"),

            "river": station.get("river"),

            "state": station.get("state"),

            "district": station.get("district"),

            "district_lgd_code": station.get(

                "district_lgd_code"

            ),

            "water_level_m": station.get(

                "water_level_m"

            ),

            "acquisition_time": station.get(

                "acquisition_time"

            ),

            "river_status": station.get(

                "river_status"

            ),

            "river_risk_score": station.get(

                "river_risk_score"

            ),

            "threshold_available": station.get(

                "river_threshold_available"

            ),

        })

    items.sort(

        key=lambda x: (

            str(x.get("state") or ""),

            str(x.get("district") or ""),

            str(x.get("station") or ""),

        )

    )

    return {

        "success": True,

        "station_count": len(items),

        "source": river_data.get("source"),

        "fetched_at": river_data.get("fetched_at"),

        "threshold_station_count": river_data.get(

            "threshold_station_count",

            0

        ),

        "stations": items,

    }
