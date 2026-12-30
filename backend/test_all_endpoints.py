import sys
import json
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_everything():
    print("==================================================")
    print("RELIEFSYNC FULL BACKEND & API SUITE VALIDATION")
    print("==================================================")
    results = []

    def check(name, method, url, status=200, json_body=None, params=None):
        try:
            if method == "GET":
                r = client.get(url, params=params)
            elif method == "POST":
                r = client.post(url, json=json_body, params=params)
            elif method == "PATCH":
                r = client.patch(url, json=json_body, params=params)
            
            passed = (r.status_code == status)
            details = f"Status: {r.status_code}"
            if not passed:
                details += f" (Expected {status}) - {r.text[:120]}"
            else:
                try:
                    data = r.json()
                    if isinstance(data, list):
                        details += f" | Count: {len(data)}"
                    elif isinstance(data, dict):
                        keys = list(data.keys())[:5]
                        details += f" | Keys: {keys}"
                except Exception:
                    details += f" | Raw size: {len(r.text)} bytes"

            results.append((name, passed, details))
            print(f"[{'PASS' if passed else 'FAIL'}] {name} -> {details}")
            return r
        except Exception as e:
            results.append((name, False, str(e)))
            print(f"[ERROR] {name} -> {e}")
            return None

    # Core Health
    check("Root Service Info", "GET", "/")
    check("Health Check", "GET", "/health")

    # Operational GET
    check("Disasters List", "GET", "/api/disasters")
    check("Shelters List", "GET", "/api/shelters")
    check("Inventory Stock", "GET", "/api/inventory")
    check("Volunteers Roster", "GET", "/api/volunteers")
    check("Citizen Emergency Requests", "GET", "/api/citizen-requests")
    check("Donations Ledger", "GET", "/api/donations")
    check("Distributions Log", "GET", "/api/distributions")
    check("Active Emergency Alerts", "GET", "/api/alerts")
    check("Notifications Feed", "GET", "/api/notifications")
    check("Sitrep Analytics", "GET", "/api/analytics")
    check("SMS Dispatch Logs", "GET", "/api/alerts/sms-logs")
    check("Sitrep CSV Export", "GET", "/api/reports/sitrep/csv")

    # AI Endpoints
    check("AI Multi-Hazard Risk Heatmap", "GET", "/api/ai/risk")
    check("AI Resource Allocation Plan", "GET", "/api/ai/resource-allocation")
    check("AI Demand Prediction", "GET", "/api/ai/demand-prediction")
    check("Regions Catalog", "GET", "/api/regions")

    # Auth Endpoints
    # 1. Super Admin Password Login
    login_res = check("Auth: Admin Credentials Login", "POST", "/api/auth/login", 200, {
        "email": "admin@reliefsync.org",
        "password": "reliefsync123"
    })
    
    # 2. Google OAuth / Mock Google Login
    google_res = check("Auth: Google Sign-In Flow", "POST", "/api/auth/google", 200, {
        "email": "hp0198349@gmail.com",
        "name": "Harshal Patil"
    })

    # Summary
    total = len(results)
    passed_count = sum(1 for _, p, _ in results if p)
    print("\n" + "=" * 50)
    print(f"FINAL RESULT: {passed_count}/{total} endpoints PASSED")
    print("=" * 50)
    return passed_count == total

if __name__ == "__main__":
    success = test_everything()
    sys.exit(0 if success else 1)
