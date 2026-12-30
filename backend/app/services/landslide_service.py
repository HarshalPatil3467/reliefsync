import json
from pathlib import Path
from typing import Optional


LANDSLIDE_MASTER_FILE = (
    Path(__file__).resolve().parent.parent
    / "data"
    / "district_landslide_master.json"
)


def clamp(
    value: float,
    minimum: float = 0.0,
    maximum: float = 100.0,
) -> float:
    return max(
        minimum,
        min(maximum, value),
    )


def normalize(value) -> str:
    return str(value or "").strip().lower()


def load_landslide_master() -> dict:
    if not LANDSLIDE_MASTER_FILE.exists():
        return {}

    try:
        with open(
            LANDSLIDE_MASTER_FILE,
            "r",
            encoding="utf-8",
        ) as file:
            data = json.load(file)

        if not isinstance(data, list):
            return {}

        master = {}

        for row in data:
            if not isinstance(row, dict):
                continue

            district = normalize(
                row.get("district")
            )
            state = normalize(
                row.get("state")
            )

            if not district:
                continue

            key = (
                district,
                state,
            )

            master[key] = row

        return master

    except (
        OSError,
        json.JSONDecodeError,
    ):
        return {}


LANDSLIDE_MASTER = load_landslide_master()


def get_district_terrain(
    district: str,
    state: str,
) -> Optional[dict]:

    key = (
        normalize(district),
        normalize(state),
    )

    return LANDSLIDE_MASTER.get(key)


def calculate_landslide_risk(
    rainfall_mm: Optional[float],
    rain_probability: Optional[float],
    slope_degrees: Optional[float],
) -> dict:

    # Without terrain information we do not
    # manufacture a landslide risk.
    if slope_degrees is None:
        return {
            "hazard": "LANDSLIDE",
            "score": None,
            "risk": None,
            "status": "NO_DATA",
            "components": {},
            "model": "rainfall + rain probability + DEM-derived slope",
        }

    rainfall_mm = max(
        float(rainfall_mm or 0),
        0,
    )

    rain_probability = clamp(
        float(rain_probability or 0)
    )

    slope_degrees = max(
        float(slope_degrees),
        0,
    )

    # --------------------------------------------------
    # Rainfall contribution
    # --------------------------------------------------
    #
    # These are MODEL thresholds for ReliefSync.
    # They are NOT official IMD/GSI warning thresholds.
    #
    if rainfall_mm >= 150:
        rainfall_score = 100
    elif rainfall_mm >= 100:
        rainfall_score = 85
    elif rainfall_mm >= 50:
        rainfall_score = 65
    elif rainfall_mm >= 25:
        rainfall_score = 40
    elif rainfall_mm >= 10:
        rainfall_score = 20
    else:
        rainfall_score = 0

    # --------------------------------------------------
    # Rain probability contribution
    # --------------------------------------------------

    probability_score = rain_probability

    # --------------------------------------------------
    # Terrain / slope contribution
    # --------------------------------------------------

    if slope_degrees >= 35:
        terrain_score = 100
        slope_category = "VERY_STEEP"

    elif slope_degrees >= 25:
        terrain_score = 80
        slope_category = "STEEP"

    elif slope_degrees >= 15:
        terrain_score = 55
        slope_category = "MODERATE"

    elif slope_degrees >= 5:
        terrain_score = 25
        slope_category = "GENTLE"

    else:
        terrain_score = 5
        slope_category = "FLAT"

    # --------------------------------------------------
    # Final score
    # --------------------------------------------------

    score = (
        rainfall_score * 0.45
        + probability_score * 0.15
        + terrain_score * 0.40
    )

    score = round(
        clamp(score),
        1,
    )

    # --------------------------------------------------
    # Risk category
    # --------------------------------------------------

    if score >= 80:
        risk = "EXTREME"

    elif score >= 60:
        risk = "HIGH"

    elif score >= 35:
        risk = "MEDIUM"

    else:
        risk = "LOW"

    return {
        "hazard": "LANDSLIDE",
        "score": score,
        "risk": risk,
        "status": "ACTIVE",
        "slope_degrees": round(
            slope_degrees,
            2,
        ),
        "slope_category": slope_category,
        "components": {
            "rainfall": rainfall_score,
            "rain_probability": round(
                probability_score,
                1,
            ),
            "terrain": terrain_score,
        },
        "model": (
            "rainfall + rain probability "
            "+ DEM-derived slope"
        ),
        "terrain_source": (
            "Copernicus DEM GLO-30"
        ),
        "terrain_source_type": (
            "DEM-derived slope"
        ),
    }


def calculate_district_landslide_risk(
    district: str,
    state: str,
    rainfall_mm: Optional[float],
    rain_probability: Optional[float],
) -> dict:

    terrain = get_district_terrain(
        district=district,
        state=state,
    )

    if not terrain:
        return {
            "hazard": "LANDSLIDE",
            "score": None,
            "risk": None,
            "status": "NO_DATA",
            "components": {},
            "reason": "Terrain data unavailable",
        }

    slope_degrees = terrain.get(
        "slope_degrees"
    )

    result = calculate_landslide_risk(
        rainfall_mm=rainfall_mm,
        rain_probability=rain_probability,
        slope_degrees=slope_degrees,
    )

    result["district"] = district
    result["state"] = state

    return result