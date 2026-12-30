from typing import Optional


def calculate_river_status(
    water_level: Optional[float],
    warning_level: Optional[float] = None,
    danger_level: Optional[float] = None,
    hfl: Optional[float] = None,
) -> dict:
    """
    Calculate CWC-style river flood status.

    CWC classification:
    - Below warning      -> NORMAL
    - Warning to Danger  -> ABOVE_NORMAL
    - Danger to HFL      -> SEVERE
    - HFL and above      -> EXTREME

    If station thresholds are unavailable, return OBSERVED
    instead of inventing a risk classification.
    """

    if water_level is None:
        return {
            "status": "NO_DATA",
            "risk_score": None,
            "alert_category": None,
            "threshold_available": False,
        }

    thresholds_available = (
        warning_level is not None
        and danger_level is not None
        and hfl is not None
    )

    if not thresholds_available:
        return {
            "status": "OBSERVED",
            "risk_score": None,
            "alert_category": None,
            "threshold_available": False,
        }

    if water_level >= hfl:
        return {
            "status": "EXTREME",
            "risk_score": 100,
            "alert_category": "RED",
            "threshold_available": True,
        }

    if water_level >= danger_level:
        return {
            "status": "SEVERE",
            "risk_score": 85,
            "alert_category": "ORANGE",
            "threshold_available": True,
        }

    if water_level >= warning_level:
        return {
            "status": "ABOVE_NORMAL",
            "risk_score": 60,
            "alert_category": "YELLOW",
            "threshold_available": True,
        }

    return {
        "status": "NORMAL",
        "risk_score": 10,
        "alert_category": "GREEN",
        "threshold_available": True,
    }