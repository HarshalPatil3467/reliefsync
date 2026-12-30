from datetime import datetime, timezone
from app.database.connection import get_db, setup_indexes


def seed_database():
    """Seeds realistic Maharashtra / Thane flood & coastal disaster data."""
    setup_indexes()
    db = get_db()
    now_str = datetime.now(timezone.utc).isoformat()

    print("[SEED] Seeding ReliefSync MongoDB database with Maharashtra/Thane disaster scenario...")

    # 1. USERS
    db.users.delete_many({})
    users = [
        {
            "id": "u_admin",
            "name": "Super Admin - Relief Commander",
            "email": "admin@reliefsync.org",
            "password": "reliefsync123",
            "role": "admin",
            "status": "ACTIVE",
            "phone": "+91 87673 69835",
            "district": "Thane",
            "state": "Maharashtra",
            "created_at": now_str,
        },
        {
            "id": "u_verifier",
            "name": "Volunteer Verification Authority",
            "email": "verifier@reliefsync.org",
            "password": "reliefsync123",
            "role": "verification_authority",
            "status": "ACTIVE",
            "phone": "+91 98200 11223",
            "district": "Thane",
            "state": "Maharashtra",
            "created_at": now_str,
        },
        {
            "id": "u_inventory",
            "name": "Central Relief Inventory Manager",
            "email": "inventory@reliefsync.org",
            "password": "reliefsync123",
            "role": "inventory_manager",
            "status": "ACTIVE",
            "phone": "+91 98200 44556",
            "district": "Thane",
            "state": "Maharashtra",
            "created_at": now_str,
        },
        {
            "id": "u_citizen",
            "name": "Rahul Patil",
            "email": "rahul.patil@example.com",
            "password": "reliefsync123",
            "role": "citizen",
            "status": "ACTIVE",
            "phone": "+91 90821 23581",
            "district": "Thane",
            "state": "Maharashtra",
            "created_at": now_str,
        },
        {
            "id": "u_volunteer",
            "name": "Priya Shinde",
            "email": "priya.shinde@example.com",
            "password": "reliefsync123",
            "role": "volunteer",
            "status": "ACTIVE",
            "phone": "+91 85913 35369",
            "district": "Thane",
            "state": "Maharashtra",
            "skills": ["First Aid", "Swift Boat Rescue", "Paramedic"],
            "created_at": now_str,
        },
        {
            "id": "u_shelter",
            "name": "Anand Kadam",
            "email": "anand.kadam@example.com",
            "password": "reliefsync123",
            "role": "shelter_manager",
            "status": "ACTIVE",
            "phone": "+91 93200 05645",
            "shelter_id": "s1",
            "district": "Thane",
            "state": "Maharashtra",
            "created_at": now_str,
        },
        {
            "id": "u_donor",
            "name": "Tata Relief Trust",
            "email": "tata.relief@example.com",
            "password": "reliefsync123",
            "role": "donor",
            "status": "ACTIVE",
            "phone": "+91 91373 69097",
            "district": "Mumbai City",
            "state": "Maharashtra",
            "created_at": now_str,
        },
        {
            "id": "u_ngo",
            "name": "Rotary Club Disaster Wing",
            "email": "rotary.thane@example.com",
            "password": "reliefsync123",
            "role": "ngo",
            "status": "ACTIVE",
            "phone": "+91 76668 24525",
            "darpan_id": "MH/2021/0284711",
            "district": "Thane",
            "state": "Maharashtra",
            "created_at": now_str,
        },
        # PENDING VERIFICATION USERS (For Admin Approval Queue Demo)
        {
            "id": "u_vol_pending",
            "name": "Kunal Verma (Paramedic)",
            "email": "kunal.verma@example.com",
            "password": "reliefsync123",
            "role": "volunteer",
            "status": "PENDING_VERIFICATION",
            "phone": "+91 70581 03467",
            "district": "Thane",
            "state": "Maharashtra",
            "skills": ["Advanced Triage", "Emergency Medicine", "HAM Radio"],
            "availability": "IMMEDIATE",
            "created_at": now_str,
        },
        {
            "id": "u_ngo_pending",
            "name": "Goonj Relief Response Foundation",
            "email": "relief@goonj-sample.org",
            "password": "reliefsync123",
            "role": "ngo",
            "status": "PENDING_VERIFICATION",
            "phone": "+91 87673 69835",
            "darpan_id": "DL/2023/0419208",
            "organization_name": "Goonj Disaster Relief",
            "specialization": "Clothing & Shelter Material Logistics",
            "district": "Thane",
            "state": "Maharashtra",
            "created_at": now_str,
        },
    ]
    db.users.insert_many(users)

    # 2. DISASTERS
    db.disasters.delete_many({})
    disasters = [
        {
            "id": "d1",
            "name": "Maharashtra Coastal & Thane Monsoon Surge 2026",
            "type": "Flood",
            "severity": "HIGH",
            "status": "ACTIVE",
            "district": "Thane",
            "state": "Maharashtra",
            "location": {"lat": 19.2183, "lng": 72.9781},
            "description": "High tide confluence with torrential Ulhas river discharge causing waterlogging in low-lying residential sectors of Thane, Diva and Dombivli.",
            "affected_population": 185000,
            "created_at": now_str,
            "updated_at": now_str,
        },
        {
            "id": "d2",
            "name": "Raigad Ghats Landslide Threat Warning",
            "type": "Landslide",
            "severity": "MEDIUM",
            "status": "ACTIVE",
            "district": "Raigad",
            "state": "Maharashtra",
            "location": {"lat": 18.5158, "lng": 73.1822},
            "description": "High slope precipitation triggering loose soil movements along ghat roadways.",
            "affected_population": 42000,
            "created_at": now_str,
            "updated_at": now_str,
        },
    ]
    db.disasters.insert_many(disasters)

    # 3. SHELTERS
    db.shelters.delete_many({})
    shelters = [
        {
            "id": "s1",
            "name": "Central Relief Shelter - Thane West",
            "district": "Thane",
            "state": "Maharashtra",
            "location": {"lat": 19.2056, "lng": 72.9712, "address": "Majiwada Municipal Complex, Thane West"},
            "capacity": 250,
            "occupancy": 165,
            "available_beds": 85,
            "supplies": {"food": 82, "water": 78, "medicine": 65, "blankets": 70},
            "status": "OPEN",
            "priority_score": 94,
            "contact_person": "Anand Kadam",
            "contact_phone": "+91 93200 05645",
            "created_at": now_str,
            "updated_at": now_str,
        },
        {
            "id": "s2",
            "name": "Dombivli Municipal Sports Complex Shelter",
            "district": "Thane",
            "state": "Maharashtra",
            "location": {"lat": 19.2184, "lng": 73.0867, "address": "MIDC Ground, Dombivli East"},
            "capacity": 200,
            "occupancy": 140,
            "available_beds": 60,
            "supplies": {"food": 60, "water": 55, "medicine": 40, "blankets": 50},
            "status": "OPEN",
            "priority_score": 88,
            "contact_person": "Dr. Sneha More",
            "contact_phone": "+91 91373 69097",
            "created_at": now_str,
            "updated_at": now_str,
        },
        {
            "id": "s3",
            "name": "Navi Mumbai Vashi Community Center",
            "district": "Thane",
            "state": "Maharashtra",
            "location": {"lat": 19.0771, "lng": 72.9986, "address": "Sector 17, Vashi, Navi Mumbai"},
            "capacity": 180,
            "occupancy": 95,
            "available_beds": 85,
            "supplies": {"food": 90, "water": 95, "medicine": 85, "blankets": 80},
            "status": "OPEN",
            "priority_score": 68,
            "contact_person": "Ramesh Chavan",
            "contact_phone": "+91 76668 24525",
            "created_at": now_str,
            "updated_at": now_str,
        },
    ]
    db.shelters.insert_many(shelters)

    # 4. VOLUNTEERS (10 field volunteers)
    db.volunteers.delete_many({})
    volunteers = [
        {
            "id": "v1",
            "user_id": "u_volunteer",
            "name": "Priya Shinde",
            "phone": "+91 85913 35369",
            "email": "priya.shinde@example.com",
            "district": "Thane",
            "state": "Maharashtra",
            "status": "ON_DUTY",
            "skills": ["First Aid", "Swift Boat Rescue", "Paramedic"],
            "assigned_tasks": ["REQ-001"],
            "location": {"lat": 19.2120, "lng": 72.9750},
            "created_at": now_str,
        },
        {
            "id": "v2",
            "name": "Vikram Deshmukh",
            "phone": "+91 87673 69835",
            "email": "vikram.d@example.com",
            "district": "Thane",
            "state": "Maharashtra",
            "status": "AVAILABLE",
            "skills": ["Logistics", "Heavy Vehicle Driving", "Crowd Management"],
            "assigned_tasks": [],
            "location": {"lat": 19.2080, "lng": 72.9700},
            "created_at": now_str,
        },
        {
            "id": "v3",
            "name": "Amit Salunkhe",
            "phone": "+91 90821 23581",
            "email": "amit.s@example.com",
            "district": "Thane",
            "state": "Maharashtra",
            "status": "AVAILABLE",
            "skills": ["Medical Assistance", "Triage"],
            "assigned_tasks": [],
            "location": {"lat": 19.2190, "lng": 72.9820},
            "created_at": now_str,
        },
        {
            "id": "v4",
            "name": "Neha Joshi",
            "phone": "+91 93200 05645",
            "email": "neha.j@example.com",
            "district": "Thane",
            "state": "Maharashtra",
            "status": "ON_DUTY",
            "skills": ["Shelter Ingestion", "Food Distribution"],
            "assigned_tasks": ["REQ-002"],
            "location": {"lat": 19.2010, "lng": 72.9690},
            "created_at": now_str,
        },
        {
            "id": "v5",
            "name": "Rajesh Gokhale",
            "phone": "+91 91373 69097",
            "email": "rajesh.g@example.com",
            "district": "Thane",
            "state": "Maharashtra",
            "status": "AVAILABLE",
            "skills": ["Emergency Comms", "HAM Radio"],
            "assigned_tasks": [],
            "location": {"lat": 19.2240, "lng": 72.9790},
            "created_at": now_str,
        },
        {
            "id": "v6",
            "name": "Kavita Rane",
            "phone": "+91 76668 24525",
            "email": "kavita.r@example.com",
            "district": "Thane",
            "state": "Maharashtra",
            "status": "AVAILABLE",
            "skills": ["Child Care", "Counseling"],
            "assigned_tasks": [],
            "location": {"lat": 19.2150, "lng": 73.0850},
            "created_at": now_str,
        },
        {
            "id": "v7",
            "name": "Siddharth Naik",
            "phone": "+91 70581 03467",
            "email": "sid.naik@example.com",
            "district": "Thane",
            "state": "Maharashtra",
            "status": "AVAILABLE",
            "skills": ["Rescue Swimmer", "Rope Rescue"],
            "assigned_tasks": [],
            "location": {"lat": 19.2030, "lng": 72.9720},
            "created_at": now_str,
        },
        {
            "id": "v8",
            "name": "Pooja Bhosale",
            "phone": "+91 87673 69835",
            "email": "pooja.b@example.com",
            "district": "Thane",
            "state": "Maharashtra",
            "status": "AVAILABLE",
            "skills": ["Inventory Audit", "Distribution Tracking"],
            "assigned_tasks": [],
            "location": {"lat": 19.0760, "lng": 72.9990},
            "created_at": now_str,
        },
        {
            "id": "v9",
            "name": "Mahesh Jagtap",
            "phone": "+91 90821 23581",
            "email": "mahesh.j@example.com",
            "district": "Thane",
            "state": "Maharashtra",
            "status": "INACTIVE",
            "skills": ["General Relief", "Sanitation"],
            "assigned_tasks": [],
            "location": {"lat": 19.2170, "lng": 72.9740},
            "created_at": now_str,
        },
        {
            "id": "v10",
            "name": "Sunita Jadhav",
            "phone": "+91 85913 35369",
            "email": "sunita.j@example.com",
            "district": "Thane",
            "state": "Maharashtra",
            "status": "AVAILABLE",
            "skills": ["First Aid", "Community Mobilization"],
            "assigned_tasks": [],
            "location": {"lat": 19.2130, "lng": 72.9770},
            "created_at": now_str,
        },
    ]
    db.volunteers.insert_many(volunteers)

    # 5. INVENTORY & WAREHOUSE
    db.inventory.delete_many({})
    inventory = [
        {
            "id": "inv_1",
            "name": "Food Packets (Ready-to-Eat)",
            "category": "Food",
            "available": 12500,
            "reserved": 1500,
            "total": 14000,
            "unit": "Packets",
            "status": "In Stock",
            "min_threshold": 3000,
            "warehouse_location": "Thane Central Warehouse",
            "updated_at": now_str,
        },
        {
            "id": "inv_2",
            "name": "Potable Drinking Water (1L)",
            "category": "Water",
            "available": 8400,
            "reserved": 2000,
            "total": 10400,
            "unit": "Bottles",
            "status": "Low Stock",
            "min_threshold": 10000,
            "warehouse_location": "Thane Central Warehouse",
            "updated_at": now_str,
        },
        {
            "id": "inv_3",
            "name": "Medical First Aid & Paracetamol Kits",
            "category": "Medical",
            "available": 4200,
            "reserved": 500,
            "total": 4700,
            "unit": "Kits",
            "status": "In Stock",
            "min_threshold": 1500,
            "warehouse_location": "Thane Central Warehouse",
            "updated_at": now_str,
        },
        {
            "id": "inv_4",
            "name": "Thermal Blankets",
            "category": "Shelter",
            "available": 1800,
            "reserved": 300,
            "total": 2100,
            "unit": "Pcs",
            "status": "In Stock",
            "min_threshold": 1000,
            "warehouse_location": "Bhiwandi Regional Depot",
            "updated_at": now_str,
        },
        {
            "id": "inv_5",
            "name": "Water Purification Tablets",
            "category": "Sanitation",
            "available": 950,
            "reserved": 400,
            "total": 1350,
            "unit": "Boxes (100 tabs)",
            "status": "Critical",
            "min_threshold": 2500,
            "warehouse_location": "Thane Central Warehouse",
            "updated_at": now_str,
        },
        {
            "id": "inv_6",
            "name": "Emergency Hygiene & Sanitation Kits",
            "category": "Sanitation",
            "available": 3100,
            "reserved": 400,
            "total": 3500,
            "unit": "Kits",
            "status": "In Stock",
            "min_threshold": 1000,
            "warehouse_location": "Navi Mumbai Hub",
            "updated_at": now_str,
        },
    ]
    db.inventory.insert_many(inventory)

    # 6. CITIZEN EMERGENCY REQUESTS (SOS)
    db.citizen_requests.delete_many({})
    requests = [
        {
            "id": "REQ-001",
            "citizen_name": "Rahul Patil",
            "phone": "+91 90821 23581",
            "category": "Rescue",
            "severity": "CRITICAL",
            "status": "IN_PROGRESS",
            "people_affected": 4,
            "location": {"lat": 19.2120, "lng": 72.9750, "address": "Wagle Estate, Sector 16, Ground Floor submerged"},
            "district": "Thane",
            "assigned_volunteer_id": "v1",
            "assigned_volunteer_name": "Priya Shinde",
            "notes": "Elderly grandmother and 4yo child present. Water level rising fast.",
            "created_at": now_str,
            "updated_at": now_str,
        },
        {
            "id": "REQ-002",
            "citizen_name": "Sunil Gavaskar",
            "phone": "+91 85913 35369",
            "category": "Medical",
            "severity": "HIGH",
            "status": "VERIFIED",
            "people_affected": 2,
            "location": {"lat": 19.2010, "lng": 72.9690, "address": "Kopri Colony, Near Railway Line, Thane East"},
            "district": "Thane",
            "assigned_volunteer_id": "v4",
            "assigned_volunteer_name": "Neha Joshi",
            "notes": "Insulin medication required urgently.",
            "created_at": now_str,
            "updated_at": now_str,
        },
        {
            "id": "REQ-003",
            "citizen_name": "Amina Sheikh",
            "phone": "+91 93200 05645",
            "category": "Food & Water",
            "severity": "HIGH",
            "status": "PENDING",
            "people_affected": 6,
            "location": {"lat": 19.2250, "lng": 72.9810, "address": "Ghodbunder Road, Anand Nagar Chawl"},
            "district": "Thane",
            "assigned_volunteer_id": None,
            "assigned_volunteer_name": None,
            "notes": "No drinking water for past 18 hours. Potable bottles needed.",
            "created_at": now_str,
            "updated_at": now_str,
        },
        {
            "id": "REQ-004",
            "citizen_name": "Vinod Kamble",
            "phone": "+91 91373 69097",
            "category": "Shelter",
            "severity": "MEDIUM",
            "status": "RESOLVED",
            "people_affected": 5,
            "location": {"lat": 19.2100, "lng": 72.9620, "address": "Naupada, Thane West"},
            "district": "Thane",
            "assigned_volunteer_id": "v2",
            "assigned_volunteer_name": "Vikram Deshmukh",
            "notes": "Safely evacuated family to Central Relief Shelter.",
            "created_at": now_str,
            "updated_at": now_str,
        },
    ]
    db.citizen_requests.insert_many(requests)

    # 7. DONATIONS
    db.donations.delete_many({})
    donations = [
        {
            "id": "don_1",
            "donor_name": "Tata Relief Trust",
            "donor_email": "tata.relief@example.com",
            "donor_phone": "+91 91373 69097",
            "disaster_id": "d1",
            "disaster_name": "Maharashtra Coastal & Thane Monsoon Surge 2026",
            "donation_type": "material",
            "amount_inr": 0,
            "items": [
                {"name": "Potable Drinking Water (1L)", "quantity": 5000, "unit": "Bottles", "category": "Water"},
                {"name": "Food Packets", "quantity": 3000, "unit": "Packets", "category": "Food"}
            ],
            "status": "received",
            "receipt_number": "TRT-2026-9081",
            "created_at": now_str,
        },
        {
            "id": "don_2",
            "donor_name": "Reliance Foundation",
            "donor_email": "rf.csr@example.com",
            "donor_phone": "+91 76668 24525",
            "disaster_id": "d1",
            "disaster_name": "Maharashtra Coastal & Thane Monsoon Surge 2026",
            "donation_type": "monetary",
            "amount_inr": 500000.0,
            "items": [],
            "status": "received",
            "receipt_number": "RF-2026-4412",
            "created_at": now_str,
        },
    ]
    db.donations.insert_many(donations)

    # 8. DISTRIBUTIONS
    db.distributions.delete_many({})
    distributions = [
        {
            "id": "dist_1",
            "requisition_id": "REQ-DIST-101",
            "origin_warehouse": "Thane Central Warehouse",
            "destination_type": "Shelter",
            "destination_id": "s1",
            "destination_name": "Central Relief Shelter - Thane West",
            "items": [
                {"item_id": "inv_1", "name": "Food Packets (Ready-to-Eat)", "quantity": 1000, "unit": "Packets"},
                {"item_id": "inv_2", "name": "Potable Drinking Water (1L)", "quantity": 1200, "unit": "Bottles"}
            ],
            "status": "DELIVERED",
            "transporter_name": "Quick Response Logistics Unit #4",
            "tracking_code": "TRK-THN-8812",
            "created_at": now_str,
            "updated_at": now_str,
        },
        {
            "id": "dist_2",
            "requisition_id": "REQ-DIST-102",
            "origin_warehouse": "Thane Central Warehouse",
            "destination_type": "Shelter",
            "destination_id": "s2",
            "destination_name": "Dombivli Municipal Sports Complex Shelter",
            "items": [
                {"item_id": "inv_3", "name": "Medical First Aid & Paracetamol Kits", "quantity": 300, "unit": "Kits"},
                {"item_id": "inv_5", "name": "Water Purification Tablets", "quantity": 200, "unit": "Boxes"}
            ],
            "status": "IN_TRANSIT",
            "transporter_name": "Rotary Disaster Fleet Unit #2",
            "tracking_code": "TRK-DMB-9931",
            "created_at": now_str,
            "updated_at": now_str,
        },
    ]
    db.distributions.insert_many(distributions)

    # 9. 5 KM HAZARD ALERTS
    db.alerts.delete_many({})
    alerts = [
        {
            "id": "alt_1",
            "hazard_type": "Flood",
            "severity": "CRITICAL",
            "score": 88,
            "epicenter": {
                "lat": 19.2183,
                "lng": 72.9781,
                "district": "Thane",
                "state": "Maharashtra",
                "location_name": "Ulhas River Confluence / Majiwada"
            },
            "radius_km": 5.0,
            "title": "5 km Critical Flash Flood Perimeter Warning",
            "message": "Ulhas river water level has breached 18.2 m danger threshold combined with high rainfall (198 mm). All citizens within 5 km advised to move to higher ground or nearest verified shelter.",
            "active": True,
            "created_at": now_str,
        }
    ]
    db.alerts.insert_many(alerts)

    # 10. NOTIFICATIONS
    db.notifications.delete_many({})
    notifications = [
        {
            "id": "notif_1",
            "user_id": "all",
            "title": "🚨 5 km Hazard Alert Active in Thane",
            "message": "High flood alert triggered near Majiwada / Ulhas river basin.",
            "type": "alert",
            "read": False,
            "created_at": now_str,
        },
        {
            "id": "notif_2",
            "user_id": "u_volunteer",
            "title": "Task Assigned: Emergency SOS #REQ-001",
            "message": "You have been assigned to rescue family at Wagle Estate.",
            "type": "task",
            "read": False,
            "created_at": now_str,
        },
        {
            "id": "notif_3",
            "user_id": "u_shelter",
            "title": "Low Stock Warning: Potable Water",
            "message": "Shelter water supplies approaching critical threshold (55%).",
            "type": "inventory",
            "read": False,
            "created_at": now_str,
        },
    ]
    db.notifications.insert_many(notifications)

    # 11. AUDIT LOGS
    db.audit_logs.delete_many({})
    audit_logs = [
        {
            "id": "aud_1",
            "user_id": "u_admin",
            "action": "SYSTEM_SEED_INITIALIZED",
            "entity_type": "database",
            "entity_id": "reliefsync_db",
            "details": "Maharashtra / Thane flood relief scenario seeded.",
            "timestamp": now_str,
        }
    ]
    db.audit_logs.insert_many(audit_logs)

    print("[SUCCESS] Successfully seeded ReliefSync database with realistic disaster data!")
    return True


if __name__ == "__main__":
    seed_database()
