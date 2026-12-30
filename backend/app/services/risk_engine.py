from typing import Optional


# ============================================================
# COMMON HELPERS
# ============================================================

def clamp(
    value: float,
    minimum: float = 0,
    maximum: float = 100,
) -> float:
    return max(
        minimum,
        min(maximum, value),
    )


def risk_level_from_score(
    score: float,
) -> str:

    score = clamp(score)

    if score >= 70:
        return "HIGH"

    if score >= 40:
        return "MEDIUM"

    return "LOW"


# ============================================================
# 1. FLOOD RISK
# ============================================================

def calculate_flood_risk(
    rainfall_mm: float,
    rain_probability: float,
    wind_speed: float,
    weather_code: int,
    river_level: Optional[float] = None,
    river_risk_score: Optional[float] = None,
) -> dict:
    """
    Calculate district flood risk.

    Main factors:
    - rainfall intensity
    - rain probability
    - river condition
    - severe weather

    Normal/light rainfall should not automatically
    create medium/high disaster risk.

    River risk is included only when a station-specific
    CWC/NWIC river assessment is available.
    """

    # --------------------------------------------------------
    # Rainfall intensity
    # --------------------------------------------------------

    if rainfall_mm >= 150:
        rainfall_score = 100

    elif rainfall_mm >= 100:
        rainfall_score = 85

    elif rainfall_mm >= 50:
        rainfall_score = 65

    elif rainfall_mm >= 25:
        rainfall_score = 30

    elif rainfall_mm >= 10:
        rainfall_score = 10

    else:
        rainfall_score = 0


    # --------------------------------------------------------
    # Rain probability
    #
    # Probability alone should not create major disaster risk.
    # Therefore its weight is intentionally lower.
    # --------------------------------------------------------

    probability_score = clamp(
        rain_probability
    )


    # --------------------------------------------------------
    # Severe weather condition
    # Open-Meteo / WMO codes
    # --------------------------------------------------------

    severe_codes = {
        95,
        96,
        99,
    }

    heavy_rain_codes = {
        65,
        67,
        80,
        81,
        82,
    }

    moderate_rain_codes = {
        61,
        63,
        66,
        71,
        73,
        75,
        77,
    }


    if weather_code in severe_codes:

        weather_score = 100

    elif weather_code in heavy_rain_codes:

        weather_score = 85

    elif weather_code in moderate_rain_codes:

        weather_score = 50

    else:

        weather_score = 0


    # --------------------------------------------------------
    # Wind
    #
    # Wind is a secondary flood factor.
    # It should not dominate flood risk.
    # --------------------------------------------------------

    if wind_speed >= 60:

        wind_score = 100

    elif wind_speed >= 40:

        wind_score = 70

    elif wind_speed >= 25:

        wind_score = 40

    elif wind_speed >= 15:

        wind_score = 20

    else:

        wind_score = 0


    # --------------------------------------------------------
    # River component
    #
    # Only use river score if CWC/NWIC station thresholds
    # are actually available.
    # --------------------------------------------------------

    river_score = None

    if river_risk_score is not None:

        river_score = clamp(
            river_risk_score
        )


    # --------------------------------------------------------
    # Base flood score
    # --------------------------------------------------------

    score = (
        rainfall_score * 0.45
        + probability_score * 0.15
        + weather_score * 0.20
        + wind_score * 0.10
    )


    # --------------------------------------------------------
    # River adjustment
    #
    # If reliable station-specific river risk exists,
    # use it as an additional major flood signal.
    #
    # The score is redistributed so river data matters
    # without allowing it to completely dominate.
    # --------------------------------------------------------

    if river_score is not None:

        score = (
            rainfall_score * 0.35
            + probability_score * 0.10
            + weather_score * 0.15
            + wind_score * 0.05
            + river_score * 0.35
        )


    score = int(
        round(
            clamp(score)
        )
    )


    return {
        "hazard": "FLOOD",
        "score": score,
        "risk": risk_level_from_score(score),
        "status": "ACTIVE",
        "components": {
            "rainfall": rainfall_score,
            "rain_probability": probability_score,
            "weather": weather_score,
            "wind": wind_score,
            "river": river_score,
        },
    }


# ============================================================
# 2. LANDSLIDE RISK
# ============================================================

def calculate_landslide_risk(
    rainfall_mm: Optional[float] = None,
    rain_probability: Optional[float] = None,
    slope_degrees: Optional[float] = None,
    elevation_m: Optional[float] = None,
    soil_risk_score: Optional[float] = None,
) -> dict:
    """
    Calculate landslide risk.

    Required real-world inputs will eventually include:
    - rainfall
    - slope
    - terrain
    - soil/geology

    Until sufficient terrain/soil data is connected,
    return NO_DATA rather than inventing a risk score.
    """

    if (
        rainfall_mm is None
        or slope_degrees is None
    ):

        return {
            "hazard": "LANDSLIDE",
            "score": None,
            "risk": None,
            "status": "NO_DATA",
            "components": {},
        }


    # --------------------------------------------------------
    # Rainfall contribution
    # --------------------------------------------------------

    if rainfall_mm >= 150:
        rainfall_score = 100

    elif rainfall_mm >= 100:
        rainfall_score = 85

    elif rainfall_mm >= 50:
        rainfall_score = 60

    elif rainfall_mm >= 25:
        rainfall_score = 30

    elif rainfall_mm >= 10:
        rainfall_score = 10

    else:
        rainfall_score = 0


    # --------------------------------------------------------
    # Slope contribution
    # --------------------------------------------------------

    if slope_degrees >= 35:
        slope_score = 100

    elif slope_degrees >= 25:
        slope_score = 80

    elif slope_degrees >= 15:
        slope_score = 50

    elif slope_degrees >= 5:
        slope_score = 20

    else:
        slope_score = 0


    # --------------------------------------------------------
    # Optional soil/geology score
    # --------------------------------------------------------

    if soil_risk_score is not None:

        soil_score = clamp(
            soil_risk_score
        )

    else:

        soil_score = None


    # --------------------------------------------------------
    # Without soil data, calculate using known factors.
    # --------------------------------------------------------

    if soil_score is None:

        score = (
            rainfall_score * 0.55
            + slope_score * 0.45
        )

    else:

        score = (
            rainfall_score * 0.45
            + slope_score * 0.35
            + soil_score * 0.20
        )


    score = int(
        round(
            clamp(score)
        )
    )


    return {
        "hazard": "LANDSLIDE",
        "score": score,
        "risk": risk_level_from_score(score),
        "status": "ACTIVE",
        "components": {
            "rainfall": rainfall_score,
            "slope": slope_score,
            "soil": soil_score,
        },
    }


# ============================================================
# 3. CYCLONE RISK
# ============================================================

def calculate_cyclone_risk(
    wind_speed: Optional[float] = None,
    rainfall_mm: Optional[float] = None,
    coastal_exposure_score: Optional[float] = None,
    cyclone_signal_score: Optional[float] = None,
) -> dict:
    """
    Cyclone risk.

    Cyclone risk should NOT be inferred simply from rain.

    Actual cyclone warning/forecast data should eventually
    provide the primary signal.
    """

    if (
        wind_speed is None
        and cyclone_signal_score is None
    ):

        return {
            "hazard": "CYCLONE",
            "score": None,
            "risk": None,
            "status": "NO_DATA",
            "components": {},
        }


    # --------------------------------------------------------
    # Wind
    # --------------------------------------------------------

    if wind_speed is None:

        wind_score = None

    elif wind_speed >= 120:

        wind_score = 100

    elif wind_speed >= 90:

        wind_score = 85

    elif wind_speed >= 60:

        wind_score = 65

    elif wind_speed >= 40:

        wind_score = 35

    else:

        wind_score = 0


    # --------------------------------------------------------
    # Optional rainfall
    # --------------------------------------------------------

    if rainfall_mm is None:

        rainfall_score = None

    elif rainfall_mm >= 150:

        rainfall_score = 100

    elif rainfall_mm >= 100:

        rainfall_score = 80

    elif rainfall_mm >= 50:

        rainfall_score = 50

    elif rainfall_mm >= 25:

        rainfall_score = 20

    else:

        rainfall_score = 0


    # --------------------------------------------------------
    # Cyclone warning signal
    # --------------------------------------------------------

    signal_score = None

    if cyclone_signal_score is not None:

        signal_score = clamp(
            cyclone_signal_score
        )


    # --------------------------------------------------------
    # Coastal exposure
    # --------------------------------------------------------

    exposure_score = None

    if coastal_exposure_score is not None:

        exposure_score = clamp(
            coastal_exposure_score
        )


    components = {
        "wind": wind_score,
        "rainfall": rainfall_score,
        "cyclone_signal": signal_score,
        "coastal_exposure": exposure_score,
    }


    # Prefer actual cyclone signal when available.
    if signal_score is not None:

        score = signal_score

        if wind_score is not None:
            score = (
                signal_score * 0.60
                + wind_score * 0.25
                + (
                    exposure_score
                    if exposure_score is not None
                    else 0
                ) * 0.15
            )

    elif wind_score is not None:

        score = wind_score

        if exposure_score is not None:

            score = (
                wind_score * 0.70
                + exposure_score * 0.30
            )

    else:

        return {
            "hazard": "CYCLONE",
            "score": None,
            "risk": None,
            "status": "NO_DATA",
            "components": components,
        }


    score = int(
        round(
            clamp(score)
        )
    )


    return {
        "hazard": "CYCLONE",
        "score": score,
        "risk": risk_level_from_score(score),
        "status": "ACTIVE",
        "components": components,
    }


# ============================================================
# 4. TSUNAMI RISK
# ============================================================

def calculate_tsunami_risk(
    warning_active: Optional[bool] = None,
    tsunami_signal_score: Optional[float] = None,
    coastal_exposure_score: Optional[float] = None,
) -> dict:
    """
    Tsunami risk.

    Do NOT infer tsunami risk from rainfall, wind or normal
    weather data.

    Actual tsunami/seismic warning data is required.
    """

    if (
        warning_active is None
        and tsunami_signal_score is None
    ):

        return {
            "hazard": "TSUNAMI",
            "score": None,
            "risk": None,
            "status": "NO_DATA",
            "components": {},
        }


    if tsunami_signal_score is not None:

        signal_score = clamp(
            tsunami_signal_score
        )

    elif warning_active:

        signal_score = 100

    else:

        signal_score = 0


    if coastal_exposure_score is not None:

        exposure_score = clamp(
            coastal_exposure_score
        )

    else:

        exposure_score = 100


    score = (
        signal_score * 0.80
        + exposure_score * 0.20
    )


    score = int(
        round(
            clamp(score)
        )
    )


    return {
        "hazard": "TSUNAMI",
        "score": score,
        "risk": risk_level_from_score(score),
        "status": "ACTIVE",
        "components": {
            "tsunami_signal": signal_score,
            "coastal_exposure": exposure_score,
        },
    }


# ============================================================
# 5. WILDFIRE RISK
# ============================================================

def calculate_wildfire_risk(
    temperature_c: Optional[float] = None,
    wind_speed: Optional[float] = None,
    rainfall_mm: Optional[float] = None,
    dryness_score: Optional[float] = None,
    vegetation_fuel_score: Optional[float] = None,
) -> dict:
    """
    Wildfire risk.

    Main factors:
    - temperature
    - wind
    - dryness
    - vegetation/fuel
    - rainfall deficit
    """

    if (
        temperature_c is None
        and dryness_score is None
    ):

        return {
            "hazard": "WILDFIRE",
            "score": None,
            "risk": None,
            "status": "NO_DATA",
            "components": {},
        }


    # --------------------------------------------------------
    # Temperature
    # --------------------------------------------------------

    if temperature_c is None:

        temperature_score = None

    elif temperature_c >= 40:

        temperature_score = 100

    elif temperature_c >= 35:

        temperature_score = 80

    elif temperature_c >= 30:

        temperature_score = 50

    elif temperature_c >= 25:

        temperature_score = 20

    else:

        temperature_score = 0


    # --------------------------------------------------------
    # Wind
    # --------------------------------------------------------

    if wind_speed is None:

        wind_score = None

    elif wind_speed >= 50:

        wind_score = 100

    elif wind_speed >= 35:

        wind_score = 75

    elif wind_speed >= 20:

        wind_score = 45

    elif wind_speed >= 10:

        wind_score = 20

    else:

        wind_score = 0


    # --------------------------------------------------------
    # Rainfall
    #
    # For wildfire, rainfall reduces risk rather than
    # increasing it.
    # --------------------------------------------------------

    if rainfall_mm is None:

        rainfall_mitigation = None

    elif rainfall_mm >= 20:

        rainfall_mitigation = 100

    elif rainfall_mm >= 10:

        rainfall_mitigation = 60

    elif rainfall_mm >= 5:

        rainfall_mitigation = 30

    else:

        rainfall_mitigation = 0


    # --------------------------------------------------------
    # Dryness
    # --------------------------------------------------------

    if dryness_score is not None:

        dryness = clamp(
            dryness_score
        )

    else:

        dryness = None


    # --------------------------------------------------------
    # Vegetation / fuel
    # --------------------------------------------------------

    if vegetation_fuel_score is not None:

        fuel = clamp(
            vegetation_fuel_score
        )

    else:

        fuel = None


    components = {
        "temperature": temperature_score,
        "wind": wind_score,
        "dryness": dryness,
        "vegetation_fuel": fuel,
        "rainfall_mitigation": rainfall_mitigation,
    }


    # --------------------------------------------------------
    # Build score from available inputs
    # --------------------------------------------------------

    scores = []

    if temperature_score is not None:
        scores.append(
            ("temperature", temperature_score, 0.25)
        )

    if wind_score is not None:
        scores.append(
            ("wind", wind_score, 0.20)
        )

    if dryness is not None:
        scores.append(
            ("dryness", dryness, 0.35)
        )

    if fuel is not None:
        scores.append(
            ("fuel", fuel, 0.20)
        )


    if not scores:

        return {
            "hazard": "WILDFIRE",
            "score": None,
            "risk": None,
            "status": "NO_DATA",
            "components": components,
        }


    weighted_total = sum(
        score * weight
        for _, score, weight in scores
    )

    weight_total = sum(
        weight
        for _, _, weight in scores
    )


    score = (
        weighted_total
        / weight_total
    )


    # Rainfall acts as mitigation.
    if rainfall_mitigation is not None:

        score -= (
            rainfall_mitigation * 0.15
        )


    score = int(
        round(
            clamp(score)
        )
    )


    return {
        "hazard": "WILDFIRE",
        "score": score,
        "risk": risk_level_from_score(score),
        "status": "ACTIVE",
        "components": components,
    }


# ============================================================
# 6. MULTI-HAZARD CALCULATION
# ============================================================

def calculate_multi_hazard_risk(
    rainfall_mm: float,
    rain_probability: float,
    wind_speed: float,
    weather_code: int,
    river_level: Optional[float] = None,
    river_risk_score: Optional[float] = None,
    slope_degrees: Optional[float] = None,
    elevation_m: Optional[float] = None,
    soil_risk_score: Optional[float] = None,
    temperature_c: Optional[float] = None,
    dryness_score: Optional[float] = None,
    vegetation_fuel_score: Optional[float] = None,
    cyclone_signal_score: Optional[float] = None,
    tsunami_signal_score: Optional[float] = None,
    tsunami_warning_active: Optional[bool] = None,
    coastal_exposure_score: Optional[float] = None,
) -> dict:
    """
    Calculate all ReliefSync hazard engines.

    Every hazard is independent.

    Missing data returns NO_DATA instead of an invented
    LOW risk.
    """

    flood = calculate_flood_risk(
        rainfall_mm=rainfall_mm,
        rain_probability=rain_probability,
        wind_speed=wind_speed,
        weather_code=weather_code,
        river_level=river_level,
        river_risk_score=river_risk_score,
    )


    landslide = calculate_landslide_risk(
        rainfall_mm=rainfall_mm,
        rain_probability=rain_probability,
        slope_degrees=slope_degrees,
        elevation_m=elevation_m,
        soil_risk_score=soil_risk_score,
    )


    cyclone = calculate_cyclone_risk(
        wind_speed=wind_speed,
        rainfall_mm=rainfall_mm,
        coastal_exposure_score=coastal_exposure_score,
        cyclone_signal_score=cyclone_signal_score,
    )


    tsunami = calculate_tsunami_risk(
        warning_active=tsunami_warning_active,
        tsunami_signal_score=tsunami_signal_score,
        coastal_exposure_score=coastal_exposure_score,
    )


    wildfire = calculate_wildfire_risk(
        temperature_c=temperature_c,
        wind_speed=wind_speed,
        rainfall_mm=rainfall_mm,
        dryness_score=dryness_score,
        vegetation_fuel_score=vegetation_fuel_score,
    )


    hazards = {
        "flood": flood,
        "landslide": landslide,
        "cyclone": cyclone,
        "tsunami": tsunami,
        "wildfire": wildfire,
    }


    # --------------------------------------------------------
    # Overall risk
    #
    # Only active hazards with actual scores are considered.
    # --------------------------------------------------------

    active_scores = [
        hazard["score"]
        for hazard in hazards.values()
        if hazard["score"] is not None
    ]


    if active_scores:

        overall_score = max(
            active_scores
        )

        overall_risk = (
            risk_level_from_score(
                overall_score
            )
        )

    else:

        overall_score = None
        overall_risk = None


    return {
        "score": overall_score,
        "risk": overall_risk,
        "hazards": hazards,
    }


# ============================================================
# 7. BACKWARD COMPATIBILITY
# ============================================================

def calculate_risk(
    rainfall_mm: float,
    rain_probability: float,
    wind_speed: float,
    weather_code: int,
) -> dict:
    """
    Backward-compatible wrapper.

    Existing routes can continue calling calculate_risk()
    while the backend is migrated to calculate_multi_hazard_risk().
    """

    flood = calculate_flood_risk(
        rainfall_mm=rainfall_mm,
        rain_probability=rain_probability,
        wind_speed=wind_speed,
        weather_code=weather_code,
    )


    return {
        "score": flood["score"],
        "risk": flood["risk"],
        "components": {
            "rainfall":
                flood["components"]["rainfall"],

            "rain_probability":
                flood["components"]["rain_probability"],

            "wind":
                flood["components"]["wind"],

            "weather":
                flood["components"]["weather"],
        },
    }