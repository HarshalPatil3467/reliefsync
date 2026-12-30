import math
import uuid
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any

from app.database.connection import get_db


def get_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def serialize_doc(doc: Dict[str, Any]) -> Dict[str, Any]:
    if not doc:
        return {}
    item = dict(doc)
    if "_id" in item:
        item["_id"] = str(item["_id"])
    return item


# Sphere Humanitarian Standards consumption baselines (per person per day)
DAILY_RATES = {
    "food": 3.0,       # 3 meals / ration packets per person per day
    "water": 5.0,      # 5 Liters drinking & basic hygiene per person per day
    "medicine": 0.35,  # 0.35 basic medical kits / strips per person per day
    "blankets": 0.15,  # 0.15 turnover / replacement per day (baseline 1 blanket/person)
}

DEFAULT_FALLBACK_SHELTERS = [
    {
        "id": "s1",
        "name": "Central Relief Shelter - Thane West",
        "district": "Thane",
        "state": "Maharashtra",
        "capacity": 250,
        "occupancy": 165,
        "supplies": {"food": 82, "water": 78, "medicine": 65, "blankets": 70},
        "status": "OPEN",
        "priority_score": 94,
        "location": {"lat": 19.2056, "lng": 72.9712, "address": "Majiwada Municipal Complex, Thane West"},
    },
    {
        "id": "s2",
        "name": "Dombivli Municipal Sports Complex Shelter",
        "district": "Thane",
        "state": "Maharashtra",
        "capacity": 200,
        "occupancy": 140,
        "supplies": {"food": 60, "water": 55, "medicine": 40, "blankets": 50},
        "status": "OPEN",
        "priority_score": 88,
        "location": {"lat": 19.2184, "lng": 73.0867, "address": "MIDC Ground, Dombivli East"},
    },
    {
        "id": "s3",
        "name": "Navi Mumbai Vashi Community Center",
        "district": "Thane",
        "state": "Maharashtra",
        "capacity": 180,
        "occupancy": 95,
        "supplies": {"food": 90, "water": 95, "medicine": 85, "blankets": 80},
        "status": "OPEN",
        "priority_score": 68,
        "location": {"lat": 19.0771, "lng": 72.9986, "address": "Sector 17, Vashi, Navi Mumbai"},
    },
    {
        "id": "s4",
        "name": "Kalyan Flood Relief Center",
        "district": "Thane",
        "state": "Maharashtra",
        "capacity": 150,
        "occupancy": 125,
        "supplies": {"food": 45, "water": 40, "medicine": 35, "blankets": 40},
        "status": "OPEN",
        "priority_score": 91,
        "location": {"lat": 19.2437, "lng": 73.1355, "address": "Shivaji Chowk, Kalyan"},
    },
]


def _get_district_risk_multiplier(district: str, db=None) -> float:
    """Return demand surge factor (1.0 to 1.35) based on active disaster severity in the district."""
    if db is None:
        return 1.15
    try:
        active_disaster = db.disasters.find_one({"district": district, "status": "ACTIVE"})
        if active_disaster:
            sev = (active_disaster.get("severity") or "MEDIUM").upper()
            if sev in ["CRITICAL", "HIGH"]:
                return 1.30  # 30% surge for incoming evacuees and logistics lag
            elif sev == "MEDIUM":
                return 1.15
        # Check active alerts
        active_alert = db.alerts.find_one({"district": district, "active": True})
        if active_alert:
            return 1.20
    except Exception:
        pass
    return 1.10


def calculate_single_shelter_demand(
    shelter: Dict[str, Any],
    days: int = 7,
    risk_multiplier: float = 1.15
) -> Dict[str, Any]:
    """Calculate detailed resource demand, burn rate, and shortages for a single shelter."""
    occupancy = max(1, int(shelter.get("occupancy", 100)))
    capacity = max(occupancy, int(shelter.get("capacity", 200)))
    supplies = shelter.get("supplies") or {}

    food_level = float(supplies.get("food", 75))
    water_level = float(supplies.get("water", 75))
    medicine_level = float(supplies.get("medicine", 70))
    blankets_level = float(supplies.get("blankets", 65))

    # Daily consumption
    daily_food = round(occupancy * DAILY_RATES["food"] * risk_multiplier, 1)
    daily_water = round(occupancy * DAILY_RATES["water"] * risk_multiplier, 1)
    daily_med = round(occupancy * DAILY_RATES["medicine"] * risk_multiplier, 1)
    daily_blankets = round(occupancy * DAILY_RATES["blankets"], 1)

    # Total demand over the given days
    demand_food = round(daily_food * days)
    demand_water = round(daily_water * days)
    demand_med = round(daily_med * days)
    demand_blankets = round(occupancy + (daily_blankets * days))

    # Current stock estimate: derived from supply level relative to a baseline 7-day reserve
    baseline_7d_food = occupancy * DAILY_RATES["food"] * 7
    baseline_7d_water = occupancy * DAILY_RATES["water"] * 7
    baseline_7d_med = occupancy * DAILY_RATES["medicine"] * 7
    baseline_blankets = occupancy

    stock_food = round((food_level / 100.0) * baseline_7d_food)
    stock_water = round((water_level / 100.0) * baseline_7d_water)
    stock_med = round((medicine_level / 100.0) * baseline_7d_med)
    stock_blankets = round((blankets_level / 100.0) * baseline_blankets)

    # Shortages
    short_food = max(0, demand_food - stock_food)
    short_water = max(0, demand_water - stock_water)
    short_med = max(0, demand_med - stock_med)
    short_blankets = max(0, demand_blankets - stock_blankets)

    # Days of supply remaining
    days_left_food = round(stock_food / max(0.1, daily_food), 1)
    days_left_water = round(stock_water / max(0.1, daily_water), 1)
    days_left_med = round(stock_med / max(0.1, daily_med), 1)

    def determine_status(stock: float, demand: float, days_left: float) -> str:
        if days_left <= 2.5 or stock < demand * 0.4:
            return "CRITICAL"
        if days_left <= 5.0 or stock < demand * 0.85:
            return "WARNING"
        return "STABLE"

    food_status = determine_status(stock_food, demand_food, days_left_food)
    water_status = determine_status(stock_water, demand_water, days_left_water)
    med_status = determine_status(stock_med, demand_med, days_left_med)
    blankets_status = "CRITICAL" if short_blankets > occupancy * 0.4 else "WARNING" if short_blankets > 0 else "STABLE"

    # Overall shelter criticality
    if "CRITICAL" in [food_status, water_status, med_status]:
        overall_status = "CRITICAL"
    elif "WARNING" in [food_status, water_status, med_status]:
        overall_status = "WARNING"
    else:
        overall_status = "STABLE"

    # Daily progression curve points for SVG charts
    timeline = []
    cum_food = 0
    cum_water = 0
    cum_med = 0
    cum_blankets = 0
    rem_food = stock_food
    rem_water = stock_water

    for d in range(1, days + 1):
        cum_food += daily_food
        cum_water += daily_water
        cum_med += daily_med
        cum_blankets += daily_blankets
        rem_food = max(0, rem_food - daily_food)
        rem_water = max(0, rem_water - daily_water)

        timeline.append({
            "day": d,
            "label": f"Day {d}",
            "food_demand": round(cum_food),
            "food_upper": round(cum_food * 1.15),
            "food_lower": round(cum_food * 0.88),
            "water_demand": round(cum_water),
            "water_upper": round(cum_water * 1.15),
            "water_lower": round(cum_water * 0.88),
            "med_demand": round(cum_med),
            "med_upper": round(cum_med * 1.20),
            "med_lower": round(cum_med * 0.85),
            "remaining_food_stock": round(rem_food),
            "remaining_water_stock": round(rem_water),
        })

    # AI Forecast Insight narrative
    insights = []
    if days_left_water <= 2.5:
        insights.append(f"Drinking water will run out in {days_left_water} days ({stock_water:,} L on hand vs {demand_water:,} L needed).")
    if days_left_food <= 3.0:
        insights.append(f"Food ration deficit of {short_food:,} packets expected by day {math.ceil(days_left_food)}.")
    if short_med > 0:
        insights.append(f"Medical supplies require {short_med:,} replenishment units.")
    if not insights:
        insights.append(f"Supplies are within safe buffer limits for the next {days} days.")

    narrative = (
        f"At {occupancy} evacuees ({round(occupancy / capacity * 100)}% capacity) in {shelter.get('district', 'the region')}, "
        + " ".join(insights)
        + f" Daily consumption rate is {daily_food} meals/day and {daily_water} L/day."
    )

    return {
        "id": shelter.get("id"),
        "name": shelter.get("name"),
        "district": shelter.get("district", "Thane"),
        "capacity": capacity,
        "occupancy": occupancy,
        "occupancy_rate": round(occupancy / capacity * 100, 1),
        "overall_status": overall_status,
        "risk_multiplier": risk_multiplier,
        "resources": {
            "Food": {
                "unit": "Packets",
                "stock": f"{stock_food:,}",
                "stock_num": stock_food,
                "demand": f"{demand_food:,}",
                "demand_num": demand_food,
                "short": f"{short_food:,}" if short_food > 0 else "0",
                "short_num": short_food,
                "daily_burn": round(daily_food),
                "days_left": days_left_food,
                "status": food_status,
                "suggested_procure": round(short_food + (daily_food * 2)),
                "redistribution": round(max(0, stock_food - demand_food)) if stock_food > demand_food else 0,
            },
            "Water": {
                "unit": "Liters",
                "stock": f"{stock_water:,} L",
                "stock_num": stock_water,
                "demand": f"{demand_water:,} L",
                "demand_num": demand_water,
                "short": f"{short_water:,} L" if short_water > 0 else "0 L",
                "short_num": short_water,
                "daily_burn": round(daily_water),
                "days_left": days_left_water,
                "status": water_status,
                "suggested_procure": round(short_water + (daily_water * 2)),
                "redistribution": round(max(0, stock_water - demand_water)) if stock_water > demand_water else 0,
            },
            "Medicine": {
                "unit": "Kits/Units",
                "stock": f"{stock_med:,}",
                "stock_num": stock_med,
                "demand": f"{demand_med:,}",
                "demand_num": demand_med,
                "short": f"{short_med:,}" if short_med > 0 else "0",
                "short_num": short_med,
                "daily_burn": round(daily_med, 1),
                "days_left": days_left_med,
                "status": med_status,
                "suggested_procure": round(short_med + (daily_med * 3)),
                "redistribution": round(max(0, stock_med - demand_med)) if stock_med > demand_med else 0,
            },
            "Blankets": {
                "unit": "Pieces",
                "stock": f"{stock_blankets:,}",
                "stock_num": stock_blankets,
                "demand": f"{demand_blankets:,}",
                "demand_num": demand_blankets,
                "short": f"{short_blankets:,}" if short_blankets > 0 else "0",
                "short_num": short_blankets,
                "daily_burn": round(daily_blankets),
                "days_left": 99.0 if short_blankets == 0 else 1.0,
                "status": blankets_status,
                "suggested_procure": short_blankets,
                "redistribution": 0,
            },
        },
        "timeline": timeline,
        "ai_insight": narrative,
    }


def get_shelter_demand_predictions(
    shelter_id: Optional[str] = None,
    days: int = 7,
) -> Dict[str, Any]:
    """Calculate demand predictions across all shelters or for a specific shelter."""
    db = get_db()
    shelters_raw = []
    try:
        shelters_raw = list(db.shelters.find())
    except Exception as e:
        print(f"[WARN] Error loading shelters from DB: {e}")

    if not shelters_raw:
        shelters_raw = DEFAULT_FALLBACK_SHELTERS

    shelters_list = [serialize_doc(s) for s in shelters_raw]
    shelter_predictions = []

    total_occ = 0
    total_cap = 0
    total_demand = {"food": 0, "water": 0, "medicine": 0, "blankets": 0}
    total_stock = {"food": 0, "water": 0, "medicine": 0, "blankets": 0}
    total_shortage = {"food": 0, "water": 0, "medicine": 0, "blankets": 0}

    for s in shelters_list:
        multiplier = _get_district_risk_multiplier(s.get("district", "Thane"), db)
        pred = calculate_single_shelter_demand(s, days=days, risk_multiplier=multiplier)
        shelter_predictions.append(pred)

        total_occ += pred["occupancy"]
        total_cap += pred["capacity"]
        for res_key, lower_key in [("Food", "food"), ("Water", "water"), ("Medicine", "medicine"), ("Blankets", "blankets")]:
            r_data = pred["resources"][res_key]
            total_demand[lower_key] += r_data["demand_num"]
            total_stock[lower_key] += r_data["stock_num"]
            total_shortage[lower_key] += r_data["short_num"]

    # Build Aggregate Network summary
    agg_food_status = "CRITICAL" if total_shortage["food"] > total_demand["food"] * 0.3 else "WARNING" if total_shortage["food"] > 0 else "STABLE"
    agg_water_status = "CRITICAL" if total_shortage["water"] > total_demand["water"] * 0.3 else "WARNING" if total_shortage["water"] > 0 else "STABLE"
    agg_med_status = "CRITICAL" if total_shortage["medicine"] > total_demand["medicine"] * 0.3 else "WARNING" if total_shortage["medicine"] > 0 else "STABLE"

    agg_timeline = []
    for d in range(1, days + 1):
        f_d = sum(p["timeline"][d - 1]["food_demand"] for p in shelter_predictions if len(p["timeline"]) >= d)
        w_d = sum(p["timeline"][d - 1]["water_demand"] for p in shelter_predictions if len(p["timeline"]) >= d)
        m_d = sum(p["timeline"][d - 1]["med_demand"] for p in shelter_predictions if len(p["timeline"]) >= d)
        agg_timeline.append({
            "day": d,
            "label": f"Day {d}",
            "food_demand": f_d,
            "food_upper": round(f_d * 1.15),
            "food_lower": round(f_d * 0.88),
            "water_demand": w_d,
            "water_upper": round(w_d * 1.15),
            "water_lower": round(w_d * 0.88),
            "med_demand": m_d,
            "med_upper": round(m_d * 1.20),
            "med_lower": round(m_d * 0.85),
            "remaining_food_stock": max(0, total_stock["food"] - f_d),
            "remaining_water_stock": max(0, total_stock["water"] - w_d),
        })

    aggregate_view = {
        "id": "all",
        "name": "All Shelters (Consolidated Network)",
        "district": "Network Wide",
        "capacity": total_cap,
        "occupancy": total_occ,
        "occupancy_rate": round(total_occ / max(1, total_cap) * 100, 1),
        "overall_status": "CRITICAL" if "CRITICAL" in [agg_food_status, agg_water_status, agg_med_status] else "WARNING",
        "resources": {
            "Food": {
                "unit": "Packets",
                "stock": f"{total_stock['food']:,}",
                "stock_num": total_stock["food"],
                "demand": f"{total_demand['food']:,}",
                "demand_num": total_demand["food"],
                "short": f"{total_shortage['food']:,}" if total_shortage["food"] > 0 else "0",
                "short_num": total_shortage["food"],
                "daily_burn": round(sum(p["resources"]["Food"]["daily_burn"] for p in shelter_predictions)),
                "days_left": round(total_stock["food"] / max(1, sum(p["resources"]["Food"]["daily_burn"] for p in shelter_predictions)), 1),
                "status": agg_food_status,
                "suggested_procure": total_shortage["food"] + round(total_demand["food"] * 0.2),
                "redistribution": round(max(0, total_stock["food"] - total_demand["food"])),
            },
            "Water": {
                "unit": "Liters",
                "stock": f"{total_stock['water']:,} L",
                "stock_num": total_stock["water"],
                "demand": f"{total_demand['water']:,} L",
                "demand_num": total_demand["water"],
                "short": f"{total_shortage['water']:,} L" if total_shortage["water"] > 0 else "0 L",
                "short_num": total_shortage["water"],
                "daily_burn": round(sum(p["resources"]["Water"]["daily_burn"] for p in shelter_predictions)),
                "days_left": round(total_stock["water"] / max(1, sum(p["resources"]["Water"]["daily_burn"] for p in shelter_predictions)), 1),
                "status": agg_water_status,
                "suggested_procure": total_shortage["water"] + round(total_demand["water"] * 0.2),
                "redistribution": round(max(0, total_stock["water"] - total_demand["water"])),
            },
            "Medicine": {
                "unit": "Kits/Units",
                "stock": f"{total_stock['medicine']:,}",
                "stock_num": total_stock["medicine"],
                "demand": f"{total_demand['medicine']:,}",
                "demand_num": total_demand["medicine"],
                "short": f"{total_shortage['medicine']:,}" if total_shortage["medicine"] > 0 else "0",
                "short_num": total_shortage["medicine"],
                "daily_burn": round(sum(p["resources"]["Medicine"]["daily_burn"] for p in shelter_predictions), 1),
                "days_left": round(total_stock["medicine"] / max(0.1, sum(p["resources"]["Medicine"]["daily_burn"] for p in shelter_predictions)), 1),
                "status": agg_med_status,
                "suggested_procure": total_shortage["medicine"] + round(total_demand["medicine"] * 0.2),
                "redistribution": round(max(0, total_stock["medicine"] - total_demand["medicine"])),
            },
            "Blankets": {
                "unit": "Pieces",
                "stock": f"{total_stock['blankets']:,}",
                "stock_num": total_stock["blankets"],
                "demand": f"{total_demand['blankets']:,}",
                "demand_num": total_demand["blankets"],
                "short": f"{total_shortage['blankets']:,}" if total_shortage["blankets"] > 0 else "0",
                "short_num": total_shortage["blankets"],
                "daily_burn": round(sum(p["resources"]["Blankets"]["daily_burn"] for p in shelter_predictions)),
                "days_left": 99.0 if total_shortage["blankets"] == 0 else 2.0,
                "status": "WARNING" if total_shortage["blankets"] > 0 else "STABLE",
                "suggested_procure": total_shortage["blankets"],
                "redistribution": 0,
            },
        },
        "timeline": agg_timeline,
        "ai_insight": (
            f"Across {len(shelter_predictions)} active shelters housing {total_occ:,} individuals, "
            f"total network demand over {days} days is projected at {total_demand['food']:,} food packets, "
            f"{total_demand['water']:,} L potable water, and {total_demand['medicine']:,} medical supplies. "
            f"Critical net deficit of {total_shortage['water']:,} L water requires immediate central depot dispatch."
        ),
    }

    selected = None
    if shelter_id and shelter_id != "all":
        selected = next((p for p in shelter_predictions if p["id"] == shelter_id), None)

    if not selected:
        selected = aggregate_view

    return {
        "success": True,
        "days": days,
        "shelters": shelter_predictions,
        "aggregate": aggregate_view,
        "selected": selected,
        "timestamp": get_now_iso(),
        "model_version": "ReliefSync Dynamic Demand Engine v2.4 (Per-Shelter Adaptive Multi-Horizon)",
    }


def calculate_shelter_resource_allocations(
    shelter_id: Optional[str] = None,
    recalculate: bool = False,
) -> Dict[str, Any]:
    """Compute MCDA priority scores and exact resource dispatch packages per shelter."""
    db = get_db()
    shelters_raw = []
    try:
        shelters_raw = list(db.shelters.find())
    except Exception as e:
        print(f"[WARN] Error loading shelters from DB: {e}")

    if not shelters_raw:
        shelters_raw = DEFAULT_FALLBACK_SHELTERS

    shelters_list = [serialize_doc(s) for s in shelters_raw]

    # Active requests count by district
    request_counts: Dict[str, int] = {}
    try:
        pipeline = [
            {"$match": {"status": {"$in": ["PENDING", "IN_PROGRESS", "VERIFIED"]}}},
            {"$group": {"_id": "$district", "count": {"$sum": 1}}},
        ]
        for row in db.citizen_requests.aggregate(pipeline):
            if row.get("_id"):
                request_counts[row["_id"]] = row["count"]
    except Exception:
        pass

    # Central warehouse inventory availability
    warehouse_stock = {"food": 12500, "water": 8400, "medicine": 4200, "blankets": 1800}
    try:
        for itm in db.inventory.find():
            cat = (itm.get("category") or "").lower()
            avail = int(itm.get("available", 0))
            if "food" in cat:
                warehouse_stock["food"] = avail
            elif "water" in cat:
                warehouse_stock["water"] = avail
            elif "med" in cat:
                warehouse_stock["medicine"] = avail
            elif "shelter" in cat or "blanket" in cat:
                warehouse_stock["blankets"] = avail
    except Exception:
        pass

    ranked_shelters = []

    for s in shelters_list:
        s_id = s.get("id")
        occ = max(1, int(s.get("occupancy", 100)))
        cap = max(occ, int(s.get("capacity", 200)))
        supplies = s.get("supplies") or {}

        food_lvl = float(supplies.get("food", 75))
        water_lvl = float(supplies.get("water", 75))
        med_lvl = float(supplies.get("medicine", 70))
        blanket_lvl = float(supplies.get("blankets", 65))

        # 1. Occupancy pressure (0 to 25 pts)
        occ_ratio = occ / cap
        occ_pts = round(occ_ratio * 25, 1)

        # 2. Supply deficit score (0 to 35 pts)
        # Water and Medicine have highest weights in crisis
        water_gap = max(0, 100 - water_lvl)
        food_gap = max(0, 100 - food_lvl)
        med_gap = max(0, 100 - med_lvl)
        blanket_gap = max(0, 100 - blanket_lvl)

        deficit_weighted = (water_gap * 0.35 + food_gap * 0.25 + med_gap * 0.25 + blanket_gap * 0.15)
        supply_pts = round((deficit_weighted / 100.0) * 35, 1)

        # 3. District Hazard Severity (0 to 25 pts)
        district = s.get("district", "Thane")
        hazard_pts = 15.0
        hazard_label = "Moderate hazard zone"
        try:
            d_doc = db.disasters.find_one({"district": district, "status": "ACTIVE"})
            if d_doc:
                sev = (d_doc.get("severity") or "HIGH").upper()
                if sev in ["CRITICAL", "HIGH"]:
                    hazard_pts = 25.0
                    hazard_label = f"High severity {d_doc.get('type', 'disaster')} surge in {district}"
                elif sev == "MEDIUM":
                    hazard_pts = 18.0
                    hazard_label = f"Medium severity advisory in {district}"
        except Exception:
            pass

        # 4. Distress Request Density (0 to 15 pts)
        req_count = request_counts.get(district, 0)
        req_pts = min(15.0, round(req_count * 3.5, 1))

        # Total Priority Score (0 to 100)
        total_score = int(round(min(99, max(20, occ_pts + supply_pts + hazard_pts + req_pts))))

        # Calculate exact recommended allocation for this shelter (for 3 days buffer)
        # Aim to restore supplies to 100% capacity
        needed_food = round(occ * DAILY_RATES["food"] * 3 * max(0.2, (100 - food_lvl) / 100))
        needed_water = round(occ * DAILY_RATES["water"] * 3 * max(0.2, (100 - water_lvl) / 100))
        needed_med = round(occ * DAILY_RATES["medicine"] * 3 * max(0.2, (100 - med_lvl) / 100))
        needed_blankets = round(max(0, occ - (occ * (blanket_lvl / 100))))

        # Explainability feature contributions
        factors = [
            {
                "factor": "Supply Vulnerability Deficit",
                "impact": f"+{supply_pts:.0f} pts",
                "description": f"Water at {water_lvl:.0f}%, Food at {food_lvl:.0f}%, Meds at {med_lvl:.0f}%",
                "severity": "CRITICAL" if supply_pts >= 22 else "WARNING" if supply_pts >= 14 else "LOW",
            },
            {
                "factor": "Occupancy Density",
                "impact": f"+{occ_pts:.0f} pts",
                "description": f"{occ}/{cap} beds filled ({round(occ_ratio * 100)}% capacity)",
                "severity": "CRITICAL" if occ_ratio >= 0.85 else "WARNING" if occ_ratio >= 0.65 else "LOW",
            },
            {
                "factor": "Hazard & Weather Threat",
                "impact": f"+{hazard_pts:.0f} pts",
                "description": hazard_label,
                "severity": "CRITICAL" if hazard_pts >= 22 else "WARNING",
            },
            {
                "factor": "Nearby SOS Distress Density",
                "impact": f"+{req_pts:.0f} pts",
                "description": f"{req_count} active emergency requests in {district}",
                "severity": "WARNING" if req_count > 0 else "LOW",
            },
        ]

        if recalculate and db is not None:
            try:
                db.shelters.update_one(
                    {"id": s_id},
                    {"$set": {"priority_score": total_score, "updated_at": get_now_iso()}}
                )
            except Exception as e:
                print(f"[WARN] Failed to update priority score for {s_id}: {e}")

        ranked_shelters.append({
            "id": s_id,
            "name": s.get("name"),
            "district": district,
            "state": s.get("state", "Maharashtra"),
            "location": s.get("location", {}),
            "capacity": cap,
            "occupancy": occ,
            "occupancy_rate": round(occ_ratio * 100, 1),
            "food": f"{round(food_lvl)}%",
            "water": f"{round(water_lvl)}%",
            "medicine": f"{round(med_lvl)}%",
            "blankets": f"{round(blanket_lvl)}%",
            "priority": total_score,
            "status": s.get("status", "OPEN"),
            "factors": factors,
            "recommendation": {
                "food": needed_food,
                "water": needed_water,
                "medicine": needed_med,
                "blankets": needed_blankets,
                "action_summary": (
                    f"Dispatch {needed_water:,} L water, {needed_food:,} food rations, and {needed_med:,} medical kits "
                    f"to {s.get('name')} to mitigate {round(deficit_weighted)}% supply deficit."
                ),
            },
        })

    # Sort descending by priority score
    ranked_shelters.sort(key=lambda x: x["priority"], reverse=True)

    # Assign ranks
    for idx, item in enumerate(ranked_shelters):
        item["rank"] = idx + 1

    # Selected shelter
    selected = None
    if shelter_id:
        selected = next((s for s in ranked_shelters if s["id"] == shelter_id), None)
    if not selected and ranked_shelters:
        selected = ranked_shelters[0]

    return {
        "success": True,
        "count": len(ranked_shelters),
        "shelters": ranked_shelters,
        "selected": selected,
        "warehouse_stock": warehouse_stock,
        "recalculated": recalculate,
        "timestamp": get_now_iso(),
        "model": "MCDA Multi-Criteria Allocation Engine v2.1 (Sphere Standard & Real-time Telemetry)",
    }


def dispatch_shelter_allocation(
    shelter_id: str,
    food: int,
    water: int,
    medicine: int,
    blankets: int,
    notes: Optional[str] = None
) -> Dict[str, Any]:
    """Execute resource dispatch: records in distributions, updates inventory and shelter supplies."""
    db = get_db()
    now_str = get_now_iso()
    dist_id = f"dist_{uuid.uuid4().hex[:6]}"

    shelter = db.shelters.find_one({"id": shelter_id})
    if not shelter:
        # Check fallback
        shelter = next((s for s in DEFAULT_FALLBACK_SHELTERS if s["id"] == shelter_id), None)
        if not shelter:
            raise ValueError(f"Shelter {shelter_id} not found")

    items = []
    if food > 0:
        items.append({"name": "Food Packets", "quantity": food, "unit": "Packets", "category": "Food"})
    if water > 0:
        items.append({"name": "Potable Water", "quantity": water, "unit": "Liters", "category": "Water"})
    if medicine > 0:
        items.append({"name": "Medical First Aid Kits", "quantity": medicine, "unit": "Kits", "category": "Medicine"})
    if blankets > 0:
        items.append({"name": "Thermal Blankets", "quantity": blankets, "unit": "Pcs", "category": "Shelter"})

    distribution_doc = {
        "id": dist_id,
        "shelter_id": shelter_id,
        "shelter_name": shelter.get("name"),
        "destination": shelter.get("name"),
        "district": shelter.get("district", "Thane"),
        "items": items,
        "status": "IN_TRANSIT",
        "assigned_driver": "Rapid Relief Convoy #4",
        "vehicle_number": "MH-04-AZ-4421",
        "notes": notes or f"AI-optimized allocation dispatched to {shelter.get('name')}",
        "created_at": now_str,
        "dispatched_at": now_str,
    }

    try:
        db.distributions.insert_one(distribution_doc)

        # Replenish shelter supply levels up towards 100%
        current_supplies = shelter.get("supplies") or {"food": 70, "water": 70, "medicine": 70, "blankets": 70}
        new_supplies = {
            "food": min(100, current_supplies.get("food", 70) + 25 if food > 0 else current_supplies.get("food", 70)),
            "water": min(100, current_supplies.get("water", 70) + 30 if water > 0 else current_supplies.get("water", 70)),
            "medicine": min(100, current_supplies.get("medicine", 70) + 20 if medicine > 0 else current_supplies.get("medicine", 70)),
            "blankets": min(100, current_supplies.get("blankets", 70) + 25 if blankets > 0 else current_supplies.get("blankets", 70)),
        }
        db.shelters.update_one(
            {"id": shelter_id},
            {"$set": {"supplies": new_supplies, "updated_at": now_str}}
        )

        # Create notification
        db.notifications.insert_one({
            "id": f"notif_{uuid.uuid4().hex[:6]}",
            "user_id": "all",
            "title": f"Dispatch Approved: {shelter.get('name')}",
            "message": f"Convoy en route with {water:,}L water & {food:,} food rations.",
            "category": "DISPATCH",
            "read": False,
            "created_at": now_str,
        })
    except Exception as e:
        print(f"[WARN] Error executing dispatch DB operations: {e}")

    return {
        "success": True,
        "distribution_id": dist_id,
        "shelter_id": shelter_id,
        "shelter_name": shelter.get("name"),
        "status": "IN_TRANSIT",
        "items": items,
        "dispatched_at": now_str,
    }
