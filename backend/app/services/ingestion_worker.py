import asyncio
import math
import time
from datetime import datetime, timezone
from typing import Optional, Dict, List, Any

from app.services.weather_service import get_weather
from app.services.district_service import get_all_india_weather
from app.services.risk_engine import calculate_multi_hazard_risk
from app.services.river_service import get_latest_river_data
from app.services.landslide_service import calculate_district_landslide_risk
from app.services.tsunami_service import fetch_incois_status
from app.database.connection import get_db

# In-memory fast cache
_cached_risk_payload: Optional[Dict[str, Any]] = None
_last_ingestion_time: Optional[float] = None
_is_refreshing: bool = False

INGESTION_INTERVAL_SECONDS = 1200  # 20 minutes


def get_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def synthesize_explanation(
    dominant_key: str,
    dominant_title: str,
    dominant_score: int,
    rainfall_mm: float,
    river_level: Optional[float],
    danger_level: Optional[float],
    warning_level: Optional[float],
    river_name: Optional[str],
    wind_speed: float,
    slope_degrees: Optional[float],
    tsunami_data: Optional[Dict[str, Any]] = None,
) -> str:
    """Generates detailed, scientifically-grounded natural language explanation."""
    reasons = []

    try:
        r_lvl = float(river_level) if river_level is not None else None
    except (ValueError, TypeError):
        r_lvl = None
    try:
        d_lvl = float(danger_level) if danger_level is not None else None
    except (ValueError, TypeError):
        d_lvl = None
    try:
        w_lvl = float(warning_level) if warning_level is not None else None
    except (ValueError, TypeError):
        w_lvl = None

    if dominant_key == "flood":
        if r_lvl is not None and d_lvl is not None and r_lvl >= d_lvl:
            reasons.append(
                f"{river_name or 'River'} telemetry reached {r_lvl:.2f}m (breached critical danger mark of {d_lvl:.2f}m)"
            )
        elif r_lvl is not None and w_lvl is not None and r_lvl >= w_lvl:
            reasons.append(
                f"{river_name or 'River'} telemetry observed at {r_lvl:.2f}m (exceeding warning mark of {w_lvl:.2f}m)"
            )
        elif r_lvl is not None:
            reasons.append(f"{river_name or 'River'} stage observed at {r_lvl:.2f}m")

        if rainfall_mm >= 100:
            reasons.append(f"torrential 24h precipitation ({rainfall_mm:.1f} mm) causing rapid low-lying waterlogging")
        elif rainfall_mm >= 40:
            reasons.append(f"heavy precipitation ({rainfall_mm:.1f} mm) stressing catchment drainage")
        elif rainfall_mm > 15:
            reasons.append(f"continuous rainfall ({rainfall_mm:.1f} mm) with saturated soil profile")
        else:
            reasons.append("surface runoff concentration in low-elevation coastal river basin")

    elif dominant_key == "landslide":
        if slope_degrees and slope_degrees >= 25:
            reasons.append(f"steep terrain gradient ({slope_degrees:.1f}°) along mountain ghat belt")
        elif slope_degrees:
            reasons.append(f"undulating slope gradient ({slope_degrees:.1f}°)")

        if rainfall_mm >= 30:
            reasons.append(f"high pore-water pressure from {rainfall_mm:.1f} mm precipitation destabilizing topsoil shear strength")
        else:
            reasons.append("geological slope shear stress vulnerability")

    elif dominant_key == "cyclone":
        if wind_speed >= 60:
            reasons.append(f"destructive gale-force coastal wind gusts measured at {wind_speed:.1f} km/h")
        else:
            reasons.append(f"high sustained coastal wind speeds ({wind_speed:.1f} km/h)")
        if rainfall_mm >= 40:
            reasons.append(f"heavy squally rainfall ({rainfall_mm:.1f} mm)")

    elif dominant_key == "tsunami":
        threat = tsunami_data.get("threat_status") if tsunami_data else "Coastal Watch"
        reasons.append(f"INCOIS seismic bulletin: {threat} with potential coastal wave propagation")

    elif dominant_key == "wildfire":
        reasons.append("elevated ambient temperature and dry vegetative fuel index")

    if not reasons:
        reasons.append("Atmospheric and hydrological indicators within baseline ranges")

    return f"Primary Imminent Hazard: {dominant_title} (Threat Score: {dominant_score}/100). " + "; ".join(reasons) + "."


async def perform_full_ingestion() -> Dict[str, Any]:
    """Runs all multi-hazard APIs, calculates unified threat scores, and builds explanations."""
    global _cached_risk_payload, _last_ingestion_time, _is_refreshing
    _is_refreshing = True
    start_time = time.time()
    print(f"\n[INGESTION] Starting automated multi-hazard data sync at {get_now_iso()}...")

    try:
        weather_task = asyncio.create_task(get_all_india_weather())
        river_task = asyncio.create_task(get_latest_river_data())
        tsunami_task = asyncio.create_task(fetch_incois_status())

        weather_data, river_data, tsunami_data = await asyncio.gather(
            weather_task, river_task, tsunami_task, return_exceptions=True
        )

        if isinstance(weather_data, Exception) or not isinstance(weather_data, list):
            print(f"[INGESTION] Weather fetch error: {weather_data}")
            weather_data = []

        if isinstance(river_data, Exception) or not isinstance(river_data, dict):
            river_data = {"stations": {}, "station_count": 0, "source_status": "NO_DATA"}

        if isinstance(tsunami_data, Exception) or not isinstance(tsunami_data, dict):
            tsunami_data = {"status": "NO_DATA", "threat_status": None, "score": None}

        river_stations = river_data.get("stations") or {}
        river_by_district_code = {}
        river_by_name = {}

        for station in river_stations.values():
            if not isinstance(station, dict):
                continue
            d_code = str(station.get("district_lgd_code", "")).strip()
            d_name = str(station.get("district", "")).strip().lower()
            s_name = str(station.get("state", "")).strip().lower()

            if d_code:
                river_by_district_code[d_code] = station
            if d_name:
                river_by_name[f"{s_name}|{d_name}"] = station

        # Build population lookup
        from pathlib import Path
        import json
        pop_file = Path(__file__).resolve().parent.parent / "data" / "district_population_2025.json"
        pop_map = {}
        if pop_file.exists():
            with open(pop_file, "r", encoding="utf-8") as f:
                for item in json.load(f):
                    pop_map[item["id"]] = item.get("population_2025", 100000)

        regions = []
        high_threat_districts = []

        for idx, district in enumerate(weather_data):
            if idx % 25 == 0:
                await asyncio.sleep(0)
            w = district.get("weather") or {}
            next_24h = w.get("next_24h") or {}

            raw_rain = next_24h.get("precipitation_mm")
            raw_prob = next_24h.get("rain_probability")
            raw_wind = w.get("wind_speed")
            raw_code = w.get("weather_code")
            raw_temp = w.get("temperature")

            rainfall_mm = float(raw_rain or 0)
            rain_prob = float(raw_prob or 0)
            wind_speed = float(raw_wind or 0)
            weather_code = int(raw_code or 0)
            temp = float(raw_temp) if raw_temp is not None else None

            d_id = district.get("id")
            d_name = str(district.get("district", "")).strip()
            s_name = str(district.get("state", "")).strip()
            d_code = str(district.get("district_code", "")).strip()

            # Match river station
            river_station = river_by_district_code.get(d_code) or river_by_name.get(f"{s_name.lower()}|{d_name.lower()}")
            river_level = river_station.get("water_level_m") if river_station else None
            river_risk_score = river_station.get("river_risk_score") if river_station else None
            danger_level = river_station.get("danger_level_m") if river_station else None
            warning_level = river_station.get("warning_level_m") if river_station else None
            river_name = river_station.get("river") if river_station else None

            # Calculate Landslide Risk
            try:
                landslide_assessment = calculate_district_landslide_risk(
                    district=d_name,
                    state=s_name,
                    rainfall_mm=rainfall_mm,
                    rain_probability=rain_prob,
                )
            except Exception:
                landslide_assessment = {
                    "hazard": "LANDSLIDE",
                    "score": None,
                    "risk": None,
                    "status": "NO_DATA",
                    "slope_degrees": None,
                    "components": {},
                }
            slope_degrees = landslide_assessment.get("slope_degrees")

            # Calculate all 5 hazards simultaneously
            multi_hazard = calculate_multi_hazard_risk(
                rainfall_mm=rainfall_mm,
                rain_probability=rain_prob,
                wind_speed=wind_speed,
                weather_code=weather_code,
                river_level=river_level,
                river_risk_score=river_risk_score,
                slope_degrees=slope_degrees,
                elevation_m=landslide_assessment.get("elevation_m"),
                temperature_c=temp,
            )

            hazards = multi_hazard.get("hazards", {})
            hazards["landslide"] = landslide_assessment
            if tsunami_data:
                hazards["tsunami"] = tsunami_data

            # Determine Dominant Threat
            valid_scores = []
            for h_key, h_data in hazards.items():
                if isinstance(h_data, dict) and h_data.get("score") is not None:
                    try:
                        s_val = float(h_data["score"])
                        if math.isfinite(s_val):
                            valid_scores.append((h_key, s_val))
                    except (ValueError, TypeError):
                        pass

            if valid_scores:
                valid_scores.sort(key=lambda x: x[1], reverse=True)
                dominant_key, dominant_score_raw = valid_scores[0]
                dominant_score = int(round(dominant_score_raw))
            else:
                dominant_key = "none"
                dominant_score = 0

            titles_map = {
                "flood": "Flash Flood & River Inundation",
                "landslide": "Debris Flow & Slope Landslide",
                "cyclone": "Coastal Storm & Cyclone",
                "tsunami": "Undersea Coastal Tsunami",
                "wildfire": "Vegetative Wildfire Surge",
                "none": "Normal / Baseline",
            }
            dominant_title = titles_map.get(dominant_key, dominant_key.capitalize())

            # Synthesize natural language explanation
            explanation = synthesize_explanation(
                dominant_key=dominant_key,
                dominant_title=dominant_title,
                dominant_score=dominant_score,
                rainfall_mm=rainfall_mm,
                river_level=river_level,
                danger_level=danger_level,
                warning_level=warning_level,
                river_name=river_name,
                wind_speed=wind_speed,
                slope_degrees=slope_degrees,
                tsunami_data=tsunami_data,
            )

            risk_label = "HIGH" if dominant_score >= 70 else "MEDIUM" if dominant_score >= 40 else "LOW"

            try:
                lat_val = float(district.get("latitude")) if district.get("latitude") is not None else 19.2183
            except (ValueError, TypeError):
                lat_val = 19.2183
            try:
                lng_val = float(district.get("longitude")) if district.get("longitude") is not None else 72.9781
            except (ValueError, TypeError):
                lng_val = 72.9781

            reg = {
                "id": str(d_id),
                "name": d_name,
                "state": s_name,
                "risk": risk_label,
                "score": dominant_score,
                "dominant_hazard": dominant_title,
                "dominant_hazard_key": dominant_key,
                "dominant_score": dominant_score,
                "explanation": explanation,
                "rainfall": rainfall_mm,
                "river": river_level,
                "river_station": river_station.get("station") if river_station else None,
                "river_name": river_name,
                "river_status": river_station.get("river_status") if river_station else None,
                "river_danger_level": danger_level,
                "population": pop_map.get(d_id, 150000),
                "lat": lat_val,
                "lng": lng_val,
                "factors": {
                    "rainfall_score": rainfall_mm,
                    "rain_probability": rain_prob,
                    "wind_score": wind_speed,
                    "weather_score": weather_code,
                },
                "hazards": hazards,
                "weather": w,
            }
            regions.append(reg)

            if dominant_score >= 70:
                high_threat_districts.append(reg)

        regions.sort(key=lambda r: r.get("score", 0), reverse=True)

        payload = {
            "success": True,
            "demo_ai_data": False,
            "model": "Multi-Hazard Hybrid Ensemble (CWC / INCOIS / Open-Meteo / Copernicus DEM)",
            "prediction_type": "Unified Multi-Hazard Operational Assessment",
            "forecast_period": "Real-time Sub-Hourly Sync",
            "last_updated": get_now_iso(),
            "ingestion_duration_seconds": round(time.time() - start_time, 2),
            "district_count": len(regions),
            "high_threat_count": len(high_threat_districts),
            "summary": {
                "high": sum(1 for r in regions if r["risk"] in ("HIGH", "EXTREME")),
                "medium": sum(1 for r in regions if r["risk"] == "MEDIUM"),
                "low": sum(1 for r in regions if r["risk"] == "LOW"),
            },
            "regions": regions,
        }

        _cached_risk_payload = payload
        _last_ingestion_time = time.time()
        print(f"[INGESTION] Completed sync for {len(regions)} districts in {payload['ingestion_duration_seconds']}s. High threat zones: {len(high_threat_districts)}")

        # Persist to MongoDB risk_cache without blocking event loop
        try:
            def _save_cache():
                db = get_db()
                db.risk_cache.replace_one({"id": "latest_india_risk"}, {"id": "latest_india_risk", **payload}, upsert=True)
            await asyncio.to_thread(_save_cache)
        except Exception as e:
            print(f"[INGESTION] Warning caching to Mongo: {e}")

        return payload

    except Exception as exc:
        print(f"[INGESTION] Fatal error during sync: {exc}")
        if _cached_risk_payload is not None:
            return _cached_risk_payload
        return generate_instant_baseline_payload()

    finally:
        _is_refreshing = False


def generate_instant_baseline_payload() -> Dict[str, Any]:
    """Generates an instantaneous multi-hazard matrix for all 733 districts on cold boot in <30ms."""
    from pathlib import Path
    import json
    data_dir = Path(__file__).resolve().parent.parent / "data"
    districts_file = data_dir / "districts_master.json"
    pop_file = data_dir / "district_population_2025.json"

    pop_map = {}
    if pop_file.exists():
        try:
            with open(pop_file, "r", encoding="utf-8") as f:
                for item in json.load(f):
                    pop_map[item["id"]] = item.get("population_2025", 150000)
        except Exception:
            pass

    districts = []
    if districts_file.exists():
        try:
            with open(districts_file, "r", encoding="utf-8") as f:
                districts = json.load(f)
        except Exception:
            districts = []

    regions = []
    for d in districts:
        d_id = str(d.get("id"))
        d_name = str(d.get("district", "")).strip()
        s_name = str(d.get("state", "")).strip()
        try:
            lat = float(d.get("latitude")) if d.get("latitude") is not None else 19.2183
        except (ValueError, TypeError):
            lat = 19.2183
        try:
            lng = float(d.get("longitude")) if d.get("longitude") is not None else 72.9781
        except (ValueError, TypeError):
            lng = 72.9781
        pop = pop_map.get(d.get("id"), 150000)

        # Baseline terrain landslide check
        try:
            ls = calculate_district_landslide_risk(d_name, s_name, 0.0, 0.0)
            slope = ls.get("slope_degrees", 0.0) or 0.0
            ls_score = ls.get("score") or 0
        except Exception:
            slope = 0.0
            ls_score = 0
            ls = {"hazard": "LANDSLIDE", "score": 0, "risk": "LOW", "status": "ACTIVE"}

        dominant_key = "landslide" if ls_score >= 10 else "none"
        dominant_score = int(round(ls_score)) if dominant_key == "landslide" else 0
        dominant_title = "Debris Flow & Slope Landslide" if dominant_key == "landslide" else "Normal / Baseline"
        risk_label = "HIGH" if dominant_score >= 70 else "MEDIUM" if dominant_score >= 40 else "LOW"

        explanation = (
            f"Primary Imminent Hazard: {dominant_title} (Threat Score: {dominant_score}/100). Undulating slope gradient ({slope:.1f}°); baseline terrain stability."
            if dominant_key == "landslide"
            else "Primary Imminent Hazard: Normal / Baseline (Threat Score: 0/100). Atmospheric and hydrological indicators within baseline ranges."
        )

        regions.append({
            "id": d_id,
            "name": d_name,
            "state": s_name,
            "risk": risk_label,
            "score": dominant_score,
            "dominant_hazard": dominant_title,
            "dominant_hazard_key": dominant_key,
            "dominant_score": dominant_score,
            "explanation": explanation,
            "rainfall": 0.0,
            "river": None,
            "river_station": None,
            "river_name": None,
            "river_status": None,
            "river_danger_level": None,
            "population": pop,
            "lat": lat,
            "lng": lng,
            "factors": {
                "rainfall_score": 0.0,
                "rain_probability": 0.0,
                "wind_score": 0.0,
                "weather_score": 0,
            },
            "hazards": {
                "flood": {"hazard": "FLOOD", "score": 0, "risk": "LOW", "status": "ACTIVE"},
                "landslide": ls,
                "cyclone": {"hazard": "CYCLONE", "score": 0, "risk": "LOW", "status": "ACTIVE"},
                "tsunami": {"hazard": "TSUNAMI", "score": None, "risk": None, "status": "NO_DATA"},
                "wildfire": {"hazard": "WILDFIRE", "score": 0, "risk": "LOW", "status": "ACTIVE"},
            },
            "weather": {
                "temperature": 25.0,
                "humidity": 60,
                "precipitation": 0.0,
                "wind_speed": 5.0,
                "weather_code": 1,
                "next_24h": {"precipitation_mm": 0.0, "rain_probability": 0.0},
            },
        })

    regions.sort(key=lambda r: r.get("score", 0), reverse=True)
    return {
        "success": True,
        "demo_ai_data": True,
        "model": "ReliefSync Multi-Hazard Instant Baseline Engine",
        "prediction_type": "Unified Multi-Hazard Operational Assessment",
        "forecast_period": "Initial Sensor Bootstrap (Updating in background)",
        "last_updated": get_now_iso(),
        "ingestion_duration_seconds": 0.02,
        "district_count": len(regions),
        "high_threat_count": sum(1 for r in regions if r["risk"] in ("HIGH", "EXTREME")),
        "summary": {
            "high": sum(1 for r in regions if r["risk"] in ("HIGH", "EXTREME")),
            "medium": sum(1 for r in regions if r["risk"] == "MEDIUM"),
            "low": sum(1 for r in regions if r["risk"] == "LOW"),
        },
        "regions": regions,
    }


async def get_cached_or_fresh_risk_data() -> Dict[str, Any]:
    """Returns in-memory or database cached data in <5ms. Never blocks incoming requests."""
    global _cached_risk_payload, _last_ingestion_time

    if _cached_risk_payload:
        age_seconds = (time.time() - _last_ingestion_time) if _last_ingestion_time else 0
        if age_seconds >= INGESTION_INTERVAL_SECONDS and not _is_refreshing:
            asyncio.create_task(perform_full_ingestion())
        return _cached_risk_payload

    # Check MongoDB cache off the event loop so slow DB never stalls API requests
    try:
        def _read_db_cache():
            db = get_db()
            return db.risk_cache.find_one({"id": "latest_india_risk"})

        saved = await asyncio.to_thread(_read_db_cache)
        if saved:
            if "_id" in saved:
                del saved["_id"]
            _cached_risk_payload = saved
            _last_ingestion_time = time.time()
            return saved
    except Exception as e:
        print(f"[CACHE] Error checking DB cache: {e}")

    # Cold start bootstrap: return instant baseline in <30ms and sync in background
    baseline = generate_instant_baseline_payload()
    _cached_risk_payload = baseline
    _last_ingestion_time = time.time()
    if not _is_refreshing:
        asyncio.create_task(perform_full_ingestion())
    return baseline


async def start_periodic_ingestion_worker():
    """Background worker that continuously keeps sensor feeds fresh every 20 minutes."""
    print("[WORKER] Starting ReliefSync Autonomous Sensor Ingestion Daemon...")
    # Delay initial heavy sync slightly so cold-boot UI API calls stay instant
    await asyncio.sleep(5)
    while True:
        try:
            await perform_full_ingestion()
        except Exception as e:
            print(f"[WORKER] Ingestion iteration error: {e}")
        await asyncio.sleep(INGESTION_INTERVAL_SECONDS)


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2.0) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lng / 2.0) ** 2
    )
    return r * 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


async def assess_point_risk(
    lat: float,
    lng: float,
    district: str = "",
    state: str = "",
) -> Dict[str, Any]:
    """On-demand hyper-local multi-hazard risk assessment for any arbitrary lat/lng."""
    cached = await get_cached_or_fresh_risk_data()
    regions = cached.get("regions") or []

    nearest_region = None
    nearest_dist_km = None
    for reg in regions:
        r_lat = reg.get("lat")
        r_lng = reg.get("lng")
        if r_lat is None or r_lng is None:
            continue
        try:
            dist = _haversine_km(lat, lng, float(r_lat), float(r_lng))
        except (TypeError, ValueError):
            continue
        if nearest_dist_km is None or dist < nearest_dist_km:
            nearest_dist_km = dist
            nearest_region = reg

    resolved_district = district.strip() or (nearest_region.get("name") if nearest_region else "Custom Location")
    resolved_state = state.strip() or (nearest_region.get("state") if nearest_region else "India")
    is_offshore = nearest_dist_km is not None and nearest_dist_km > 85.0
    if is_offshore and not district.strip():
        resolved_district = "Offshore Marine Zone"
        resolved_state = "Maritime"

    weather_error = None
    try:
        w = await get_weather(lat, lng)
    except Exception as exc:
        weather_error = str(exc)[:200]
        w = {}

    next_24h = w.get("next_24h") or {}
    rainfall_mm = float(next_24h.get("precipitation_mm") or 0.0)
    rain_prob = float(next_24h.get("rain_probability") or 0.0)
    wind_speed = float(w.get("wind_speed") or 0.0)
    weather_code = int(w.get("weather_code") or 0)
    temp = float(w["temperature"]) if w.get("temperature") is not None else None

    # Use nearest river station only if within 50 km
    river_level = None
    river_risk_score = None
    danger_level = None
    warning_level = None
    river_name = None
    river_station_name = None
    if nearest_region and nearest_dist_km is not None and nearest_dist_km <= 50.0:
        river_level = nearest_region.get("river")
        danger_level = nearest_region.get("river_danger_level")
        river_name = nearest_region.get("river_name")
        river_station_name = nearest_region.get("river_station")
        flood_h = (nearest_region.get("hazards") or {}).get("flood") or {}
        river_risk_score = (flood_h.get("components") or {}).get("river_risk_score")

    try:
        landslide_assessment = calculate_district_landslide_risk(
            district=resolved_district,
            state=resolved_state,
            rainfall_mm=rainfall_mm,
            rain_probability=rain_prob,
        )
    except Exception:
        landslide_assessment = {
            "hazard": "LANDSLIDE",
            "score": None,
            "risk": None,
            "status": "NO_DATA",
            "slope_degrees": None,
            "components": {},
        }
    slope_degrees = landslide_assessment.get("slope_degrees")

    multi_hazard = calculate_multi_hazard_risk(
        rainfall_mm=rainfall_mm,
        rain_probability=rain_prob,
        wind_speed=wind_speed,
        weather_code=weather_code,
        river_level=river_level,
        river_risk_score=river_risk_score,
        slope_degrees=slope_degrees,
        elevation_m=landslide_assessment.get("elevation_m"),
        temperature_c=temp,
    )

    hazards = multi_hazard.get("hazards", {})
    if landslide_assessment.get("score") is not None:
        hazards["landslide"] = landslide_assessment

    # Suppress land-only hazards (Wildfire, Landslide, River Flood) in open sea / offshore locations
    if is_offshore:
        hazards["wildfire"] = {
            "hazard": "WILDFIRE",
            "score": 0,
            "risk": "LOW",
            "status": "NOT_APPLICABLE_OFFSHORE",
            "reason": "Offshore / open-sea coordinates; vegetative wildfire not applicable.",
        }
        hazards["landslide"] = {
            "hazard": "LANDSLIDE",
            "score": 0,
            "risk": "LOW",
            "status": "NOT_APPLICABLE_OFFSHORE",
            "reason": "Offshore / open-sea coordinates; terrain landslide not applicable.",
        }
        hazards["flood"] = {
            "hazard": "FLOOD",
            "score": 0,
            "risk": "LOW",
            "status": "NOT_APPLICABLE_OFFSHORE",
            "reason": "Offshore / open-sea coordinates; inland river flood not applicable.",
        }

    valid_scores = []
    for h_key, h_data in hazards.items():
        if isinstance(h_data, dict) and h_data.get("score") is not None:
            try:
                s_val = float(h_data["score"])
                if math.isfinite(s_val):
                    valid_scores.append((h_key, s_val))
            except (ValueError, TypeError):
                pass

    if valid_scores:
        valid_scores.sort(key=lambda x: x[1], reverse=True)
        dominant_key, dominant_score_raw = valid_scores[0]
        dominant_score = int(round(dominant_score_raw))
        if dominant_score == 0:
            dominant_key = "none"
    else:
        dominant_key = "none"
        dominant_score = 0

    titles_map = {
        "flood": "Flash Flood & River Inundation",
        "landslide": "Debris Flow & Slope Landslide",
        "cyclone": "Coastal Storm & Cyclone",
        "tsunami": "Undersea Coastal Tsunami",
        "wildfire": "Vegetative Wildfire Surge",
        "none": "Normal / Baseline",
    }
    dominant_title = titles_map.get(dominant_key, dominant_key.capitalize())

    if is_offshore:
        explanation = (
            f"Offshore Marine Zone ({round(nearest_dist_km or 0, 1)} km from nearest land district "
            f"{nearest_region.get('name') if nearest_region else ''}). Land hazards (Wildfire, Landslide, Inland Flood) "
            f"suppressed; monitoring marine wind ({wind_speed:.1f} km/h) and cyclone squall conditions."
        )
    else:
        explanation = synthesize_explanation(
            dominant_key=dominant_key,
            dominant_title=dominant_title,
            dominant_score=dominant_score,
            rainfall_mm=rainfall_mm,
            river_level=river_level,
            danger_level=danger_level,
            warning_level=warning_level,
            river_name=river_name,
            wind_speed=wind_speed,
            slope_degrees=slope_degrees,
            tsunami_data=None,
        )

    risk_label = "HIGH" if dominant_score >= 70 else "MEDIUM" if dominant_score >= 40 else "LOW"

    return {
        "success": True,
        "mode": "on_demand_point",
        "lat": round(lat, 6),
        "lng": round(lng, 6),
        "district": resolved_district,
        "state": resolved_state,
        "nearest_master_district": nearest_region.get("name") if nearest_region else None,
        "nearest_master_state": nearest_region.get("state") if nearest_region else None,
        "distance_to_master_km": round(nearest_dist_km, 2) if nearest_dist_km is not None else None,
        "risk": risk_label,
        "score": dominant_score,
        "dominant_hazard": dominant_title,
        "dominant_hazard_key": dominant_key,
        "explanation": explanation,
        "rainfall_mm": rainfall_mm,
        "rain_probability": rain_prob,
        "wind_speed": wind_speed,
        "temperature": temp,
        "humidity": w.get("humidity"),
        "river_station": river_station_name,
        "river_name": river_name,
        "river_level": river_level,
        "hazards": hazards,
        "weather": w,
        "weather_error": weather_error,
        "fetched_at": get_now_iso(),
    }
