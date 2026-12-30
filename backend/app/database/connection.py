import os
from typing import Optional
from pymongo import MongoClient, ASCENDING, GEOSPHERE
from pymongo.database import Database

MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://127.0.0.1:27017")
DB_NAME = os.getenv("MONGODB_DB_NAME", "reliefsync_db")

_client: Optional[MongoClient] = None
_db: Optional[Database] = None


def get_client() -> MongoClient:
    global _client
    if _client is None:
        _client = MongoClient(
            MONGODB_URI,
            serverSelectionTimeoutMS=3000,
            connectTimeoutMS=3000,
        )
    return _client


def get_db() -> Database:
    global _db
    if _db is None:
        client = get_client()
        _db = client[DB_NAME]
    return _db


def setup_indexes():
    """Ensure compound and unique indexes on primary collections."""
    db = get_db()
    try:
        # Users indexes
        db.users.create_index([("email", ASCENDING)], unique=True, sparse=True)
        db.users.create_index([("role", ASCENDING)])

        # Disasters indexes
        db.disasters.create_index([("status", ASCENDING)])
        db.disasters.create_index([("district", ASCENDING)])

        # Shelters indexes
        db.shelters.create_index([("district", ASCENDING)])
        db.shelters.create_index([("status", ASCENDING)])

        # Volunteers indexes
        db.volunteers.create_index([("status", ASCENDING)])
        db.volunteers.create_index([("district", ASCENDING)])

        # Inventory indexes
        db.inventory.create_index([("name", ASCENDING)])
        db.inventory.create_index([("category", ASCENDING)])
        db.inventory.create_index([("status", ASCENDING)])

        # Citizen requests indexes
        db.citizen_requests.create_index([("status", ASCENDING)])
        db.citizen_requests.create_index([("severity", ASCENDING)])
        db.citizen_requests.create_index([("district", ASCENDING)])

        # Donations & Distributions
        db.donations.create_index([("status", ASCENDING)])
        db.distributions.create_index([("status", ASCENDING)])

        # Alerts & Notifications
        db.alerts.create_index([("active", ASCENDING)])
        db.notifications.create_index([("user_id", ASCENDING), ("read", ASCENDING)])
        db.audit_logs.create_index([("timestamp", ASCENDING)])
        print("[OK] ReliefSync database indexes configured successfully.")
    except Exception as e:
        print(f"[WARN] Index setup warning: {e}")
