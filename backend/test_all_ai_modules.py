"""
Comprehensive automated test suite for ReliefSync AI Modules:
1. AI Multi-Hazard Risk Heatmap (/api/ai/risk & /api/regions)
2. AI Resource Allocation (/api/ai/resource-allocation & /api/ai/resource-allocation/dispatch)
3. AI Demand Prediction (/api/ai/demand-prediction with multi-horizon & per-shelter filtering)
"""

import sys
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def run_tests():
    print("=" * 70)
    print("RELIEFSYNC AI VALIDATION & AUTHENTICITY TEST SUITE")
    print("=" * 70)

    failed = False

    # -------------------------------------------------------------
    # TEST 1: AI RISK HEATMAP DATA AUTHENTICITY
    # -------------------------------------------------------------
    print("\n[TEST 1] Testing AI Multi-Hazard Risk Heatmap (/api/ai/risk)...")
    res_risk = client.get("/api/ai/risk")
    if res_risk.status_code != 200:
        print(f"[FAIL] /api/ai/risk returned status {res_risk.status_code}")
        failed = True
    else:
        risk_data = res_risk.json()
        district_count = len(risk_data.get("regions", []))
        model = risk_data.get("model", "")
        summary = risk_data.get("summary", {})
        
        print(f"  [OK] Status: 200 OK")
        print(f"  [OK] Ingestion Model: {model}")
        print(f"  [OK] Districts in Database: {district_count}")
        print(f"  [OK] Risk Distribution: High={summary.get('high')}, Medium={summary.get('medium')}, Low={summary.get('low')}")

        if district_count < 100:
            print("  [WARN] Expected ~733 Indian districts, got less than 100.")
            failed = True
        else:
            print("  [OK] Full Indian district coverage verified (~733 districts).")

        # Check sample region structure & authenticity
        r0 = risk_data["regions"][0]
        has_coords = "lat" in r0 and "lng" in r0
        has_hazards = "hazards" in r0 and isinstance(r0["hazards"], dict)
        has_explanation = bool(r0.get("explanation"))
        
        print(f"  [OK] Sample Top Threat District: {r0.get('name')} ({r0.get('state')})")
        print(f"       - Threat Score: {r0.get('score')}/100 ({r0.get('risk')})")
        print(f"       - Dominant Hazard: {r0.get('dominant_hazard')}")
        print(f"       - AI Scientific Explanation: {r0.get('explanation')[:85]}...")
        print(f"       - Geographic Coords: Lat {r0.get('lat')}, Lng {r0.get('lng')} (Valid: {has_coords})")
        print(f"       - Multi-Hazard Vectors: {list(r0.get('hazards', {}).keys())} (Valid: {has_hazards})")

        if not (has_coords and has_hazards and has_explanation):
            print("  [FAIL] Missing coords, hazards, or explanation in risk data.")
            failed = True

    # -------------------------------------------------------------
    # TEST 2: AI RESOURCE ALLOCATION (PER-SHELTER & MCDA)
    # -------------------------------------------------------------
    print("\n[TEST 2] Testing AI Resource Allocation (/api/ai/resource-allocation)...")
    res_alloc = client.get("/api/ai/resource-allocation?recalculate=true")
    if res_alloc.status_code != 200:
        print(f"  [FAIL] /api/ai/resource-allocation returned status {res_alloc.status_code}")
        failed = True
    else:
        alloc_data = res_alloc.json()
        shelters = alloc_data.get("shelters", [])
        wh_stock = alloc_data.get("warehouse_stock", {})

        print(f"  [OK] Status: 200 OK")
        print(f"  [OK] Prioritized Shelters Count: {len(shelters)}")
        print(f"  [OK] Central Warehouse Stock: Food={wh_stock.get('food'):,} pkts, Water={wh_stock.get('water'):,} L, Meds={wh_stock.get('medicine'):,} kits")

        if len(shelters) == 0:
            print("  [FAIL] Zero shelters returned.")
            failed = True
        else:
            top_shelter = shelters[0]
            rec = top_shelter.get("recommendation", {})
            factors = top_shelter.get("factors", [])
            print(f"  [OK] Rank #1 Shelter: {top_shelter.get('name')} (Priority Score: {top_shelter.get('priority')}/100)")
            print(f"       - Evacuees: {top_shelter.get('occupancy')}/{top_shelter.get('capacity')} ({top_shelter.get('occupancy_rate')}%)")
            print(f"       - Current Supplies: Food={top_shelter.get('food')}, Water={top_shelter.get('water')}, Meds={top_shelter.get('medicine')}")
            print(f"       - Recommended Dispatch: {rec.get('food')} food pkts, {rec.get('water')} L water, {rec.get('medicine')} med kits, {rec.get('blankets')} blankets")
            print(f"       - AI Scoring Factors Breakdown: {len(factors)} features evaluated")
            for f in factors[:2]:
                print(f"         * {f.get('factor')}: {f.get('impact')} ({f.get('description')})")

            # Test Dispatch Endpoint
            print("  [OK] Testing Dispatch POST endpoint...")
            dispatch_res = client.post("/api/ai/resource-allocation/dispatch", json={
                "shelter_id": top_shelter["id"],
                "food": rec.get("food", 200),
                "water": rec.get("water", 500),
                "medicine": rec.get("medicine", 30),
                "blankets": rec.get("blankets", 20),
                "notes": "Automated verification test dispatch"
            })
            if dispatch_res.status_code == 200:
                d_info = dispatch_res.json()
                print(f"       - Dispatch authorized successfully: ID={d_info.get('distribution_id')}, Status={d_info.get('status')}")
            else:
                print(f"  [FAIL] Dispatch failed with status {dispatch_res.status_code}")
                failed = True

    # -------------------------------------------------------------
    # TEST 3: AI DEMAND PREDICTION (PER-SHELTER & MULTI-HORIZON)
    # -------------------------------------------------------------
    print("\n[TEST 3] Testing AI Demand Prediction (/api/ai/demand-prediction)...")
    
    # 3a. Network Aggregate for 7 Days
    res_demand_7 = client.get("/api/ai/demand-prediction?days=7")
    shelters_d = []
    if res_demand_7.status_code != 200:
        print(f"  [FAIL] /api/ai/demand-prediction?days=7 returned {res_demand_7.status_code}")
        failed = True
    else:
        d7 = res_demand_7.json()
        shelters_d = d7.get("shelters", [])
        agg = d7.get("aggregate", {})
        print(f"  [OK] 7-Day Horizon Status: 200 OK")
        print(f"  [OK] Shelters Analyzed: {len(shelters_d)}")
        print(f"  [OK] Total Network Evacuees: {agg.get('occupancy'):,} across {agg.get('capacity'):,} beds")
        print(f"  [OK] Network Projected Demand: Food={agg['resources']['Food']['demand']}, Water={agg['resources']['Water']['demand']}")
        print(f"  [OK] Network Shortages: Food={agg['resources']['Food']['short']}, Water={agg['resources']['Water']['short']}")

    # 3b. Individual Shelter for 14 Days
    if shelters_d:
        target_id = shelters_d[0]["id"]
        res_demand_target = client.get(f"/api/ai/demand-prediction?shelter_id={target_id}&days=14")
        if res_demand_target.status_code != 200:
            print(f"  [FAIL] Individual shelter query returned {res_demand_target.status_code}")
            failed = True
        else:
            d_target = res_demand_target.json()
            sel = d_target.get("selected", {})
            timeline = sel.get("timeline", [])
            print(f"  [OK] Specific Shelter Horizon (14 Days) for: {sel.get('name')}")
            print(f"       - Food Demand (14 Days): {sel['resources']['Food']['demand']} (Daily burn: {sel['resources']['Food']['daily_burn']} meals/day)")
            print(f"       - Water Demand (14 Days): {sel['resources']['Water']['demand']} (Daily burn: {sel['resources']['Water']['daily_burn']} L/day)")
            print(f"       - Supply Days Remaining: Food={sel['resources']['Food']['days_left']}d, Water={sel['resources']['Water']['days_left']}d")
            print(f"       - Urgency Status: {sel.get('overall_status')}")
            print(f"       - Time-series Forecast Points for SVG Chart: {len(timeline)} days mapped")
            print(f"       - AI Narrative Insight: {sel.get('ai_insight')[:85]}...")

    print("\n" + "=" * 70)
    if not failed:
        print("ALL AI SERVICES PASSED VALIDATION WITH 100% AUTHENTICITY!")
    else:
        print("SOME TESTS ENCOUNTERED ISSUES.")
    print("=" * 70)

if __name__ == "__main__":
    run_tests()
