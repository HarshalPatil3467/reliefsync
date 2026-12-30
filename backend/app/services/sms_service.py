import os
import re
import math
import uuid
import time
import httpx
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from pathlib import Path
from dotenv import load_dotenv

from app.database.connection import get_db

# Load .env file from backend root or parent if present
env_path = Path(__file__).resolve().parent.parent.parent / ".env"
if env_path.exists():
    load_dotenv(dotenv_path=env_path)
else:
    load_dotenv()


def get_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def haversine_distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2.0) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lon / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return r * c


def clean_indian_phone(phone: str) -> str:
    """Extract clean 10-digit Indian mobile number."""
    digits = re.sub(r"\D", "", phone or "")
    if digits.startswith("91") and len(digits) == 12:
        return digits[2:]
    if digits.startswith("0") and len(digits) == 11:
        return digits[1:]
    return digits[-10:] if len(digits) >= 10 else digits


def get_active_gateway_config() -> Dict[str, Any]:
    """
    Retrieve active gateway configuration with priority:
    1. MongoDB system_config collection (allows live UI updates without server restart)
    2. Environment variables (.env)
    """
    db = get_db()
    saved = None
    try:
        saved = db.system_config.find_one({"id": "sms_gateway_config"})
    except Exception:
        pass

    fast2sms_key = (
        (saved.get("fast2sms_api_key") if saved else None)
        or os.getenv("FAST2SMS_API_KEY", "").strip()
    )

    twilio_sid = (
        (saved.get("twilio_account_sid") if saved else None)
        or os.getenv("TWILIO_ACCOUNT_SID", "").strip()
    )
    twilio_token = (
        (saved.get("twilio_auth_token") if saved else None)
        or os.getenv("TWILIO_AUTH_TOKEN", "").strip()
    )
    twilio_phone = (
        (saved.get("twilio_phone_number") if saved else None)
        or os.getenv("TWILIO_PHONE_NUMBER", "").strip()
    )

    explicit_provider = (
        (saved.get("active_provider") if saved else None)
        or os.getenv("SMS_PROVIDER", "").strip().lower()
    )

    # Provider routing: twilio, fast2sms, or sandbox
    if explicit_provider in ("twilio", "fast2sms", "sandbox"):
        provider = explicit_provider
    elif fast2sms_key:
        provider = "fast2sms"
    elif twilio_sid and twilio_token:
        provider = "twilio"
    else:
        provider = "sandbox"

    return {
        "provider": provider,
        "fast2sms_api_key": fast2sms_key or "",
        "twilio_account_sid": twilio_sid or "",
        "twilio_auth_token": twilio_token or "",
        "twilio_phone_number": twilio_phone or "",
        "updated_at": saved.get("updated_at") if saved else None,
    }


def mask_secret(val: Optional[str]) -> str:
    """Safely mask secret API keys for frontend display."""
    if not val:
        return ""
    val_str = str(val).strip()
    if len(val_str) <= 6:
        return "••••••"
    return val_str[:3] + "••••••••" + val_str[-3:]


def get_public_gateway_config() -> Dict[str, Any]:
    """Return non-sensitive metadata for UI display."""
    cfg = get_active_gateway_config()
    provider = cfg.get("provider", "sandbox")
    has_f2s = bool(cfg.get("fast2sms_api_key"))
    has_twilio = bool(cfg.get("twilio_account_sid") and cfg.get("twilio_auth_token"))

    is_live = (provider == "fast2sms" and has_f2s) or (provider == "twilio" and has_twilio)

    return {
        "active_provider": provider,
        "mode": "live" if is_live else "sandbox",
        "has_fast2sms": has_f2s,
        "has_twilio": has_twilio,
        "fast2sms_key_masked": mask_secret(cfg.get("fast2sms_api_key")),
        "twilio_sid_masked": mask_secret(cfg.get("twilio_account_sid")),
        "twilio_token_masked": mask_secret(cfg.get("twilio_auth_token")),
        "twilio_phone_number": cfg.get("twilio_phone_number", ""),
        "updated_at": cfg.get("updated_at"),
        "available_providers": [
            {
                "id": "sandbox",
                "name": "Free Telecom Sandbox (Without Money - 0 Rupee)",
                "description": "Zero-cost simulation. Dispatches simultaneous alerts to all registered citizens instantly for academic evaluation.",
                "is_configured": True,
                "cost": "₹0.00 (Free)",
            },
            {
                "id": "fast2sms",
                "name": "Fast2SMS India Bulk Gateway (Minimum Money ~₹0.20)",
                "description": "Sends real SMS to multiple Indian mobile numbers (Jio, Airtel, Vi) in a single batch request.",
                "is_configured": has_f2s,
                "cost": "~₹0.18 - ₹0.20 / SMS",
            },
            {
                "id": "twilio",
                "name": "Twilio Cloud Gateway (Global SMS)",
                "description": "Global telecom cloud for international cellular alerts. Requires Twilio virtual phone number.",
                "is_configured": has_twilio,
                "cost": "~$0.0079 - $0.05 / SMS",
            },
        ],
    }


def update_gateway_config(
    active_provider: Optional[str] = None,
    fast2sms_api_key: Optional[str] = None,
    twilio_account_sid: Optional[str] = None,
    twilio_auth_token: Optional[str] = None,
    twilio_phone_number: Optional[str] = None,
    **kwargs,
) -> Dict[str, Any]:
    """Persist new API keys or active provider setting to MongoDB system_config."""
    db = get_db()
    existing = db.system_config.find_one({"id": "sms_gateway_config"}) or {"id": "sms_gateway_config"}

    if active_provider is not None:
        p = active_provider.strip().lower()
        if p in ("fast2sms", "twilio", "sandbox"):
            existing["active_provider"] = p
        else:
            existing["active_provider"] = "sandbox"

    if fast2sms_api_key is not None:
        val = fast2sms_api_key.strip()
        if "••" not in val and not val.startswith("***"):
            existing["fast2sms_api_key"] = val

    if twilio_account_sid is not None:
        val = twilio_account_sid.strip()
        if "••" not in val and not val.startswith("***"):
            existing["twilio_account_sid"] = val

    if twilio_auth_token is not None:
        val = twilio_auth_token.strip()
        if "••" not in val and not val.startswith("***"):
            existing["twilio_auth_token"] = val

    if twilio_phone_number is not None:
        existing["twilio_phone_number"] = twilio_phone_number.strip()

    existing["updated_at"] = get_now_iso()
    db.system_config.update_one({"id": "sms_gateway_config"}, {"$set": existing}, upsert=True)
    return get_public_gateway_config()


async def check_gateway_health(provider_override: Optional[str] = None) -> Dict[str, Any]:
    """
    Validates live connection and balance with Fast2SMS, Twilio, or Sandbox.
    """
    cfg = get_active_gateway_config()
    provider = provider_override or cfg.get("provider", "sandbox")
    start_time = time.time()

    if provider == "fast2sms":
        api_key = cfg.get("fast2sms_api_key")
        if not api_key:
            return {
                "success": False,
                "provider": "fast2sms",
                "status": "UNCONFIGURED",
                "message": "Fast2SMS API Key has not been provided. Enter key from fast2sms.com or switch to Free Sandbox Mode.",
            }

        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.get(
                    "https://www.fast2sms.com/dev/wallet",
                    headers={"authorization": api_key},
                )
                latency_ms = round((time.time() - start_time) * 1000)
                if resp.status_code == 200:
                    data = resp.json()
                    wallet_balance = data.get("wallet", 0.0)
                    return {
                        "success": True,
                        "provider": "fast2sms",
                        "status": "ONLINE",
                        "latency_ms": latency_ms,
                        "wallet_balance": wallet_balance,
                        "currency": "INR (₹)",
                        "message": f"Connected to Fast2SMS Indian Bulk Gateway! Live balance: ₹{wallet_balance}",
                        "raw_response": data,
                    }
                else:
                    return {
                        "success": False,
                        "provider": "fast2sms",
                        "status": "AUTH_FAILED",
                        "latency_ms": latency_ms,
                        "status_code": resp.status_code,
                        "message": f"Fast2SMS authentication failed: {resp.text}",
                    }
        except Exception as e:
            return {
                "success": False,
                "provider": "fast2sms",
                "status": "CONNECTION_ERROR",
                "message": f"Network error connecting to Fast2SMS: {str(e)}",
            }

    elif provider == "twilio":
        sid = cfg.get("twilio_account_sid")
        token = cfg.get("twilio_auth_token")
        from_phone = cfg.get("twilio_phone_number")

        if not sid or not token:
            return {
                "success": False,
                "provider": "twilio",
                "status": "UNCONFIGURED",
                "message": "Twilio Account SID or Auth Token missing. Enter credentials from console.twilio.com.",
            }

        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.get(
                    f"https://api.twilio.com/2010-04-01/Accounts/{sid}.json",
                    auth=(sid, token),
                )
                latency_ms = round((time.time() - start_time) * 1000)
                if resp.status_code == 200:
                    data = resp.json()
                    status_name = data.get("status", "active")
                    acc_type = data.get("type", "Trial")

                    from_warning = ""
                    if not from_phone:
                        from_warning = " [!] Warning: Sender Twilio phone number is not set."
                    elif not from_phone.startswith("+"):
                        from_warning = (
                            f" [!] Warning: '{from_phone}' is an Indian mobile number. Twilio sender must be a Twilio-purchased virtual number starting with '+' (e.g., +1...)."
                        )

                    return {
                        "success": True,
                        "provider": "twilio",
                        "status": "ONLINE",
                        "latency_ms": latency_ms,
                        "message": f"Twilio Cloud Connected ({acc_type} Account: {status_name}).{from_warning}",
                        "raw_response": data,
                    }
                else:
                    return {
                        "success": False,
                        "provider": "twilio",
                        "status": "AUTH_FAILED",
                        "latency_ms": latency_ms,
                        "status_code": resp.status_code,
                        "message": f"Twilio authentication failed: {resp.text}",
                    }
        except Exception as e:
            return {
                "success": False,
                "provider": "twilio",
                "status": "CONNECTION_ERROR",
                "message": f"Network error connecting to Twilio: {str(e)}",
            }

    else:
        # High-Fidelity Telecom Sandbox (0 Rupee Mode)
        return {
            "success": True,
            "provider": "sandbox",
            "status": "READY",
            "latency_ms": 12,
            "wallet_balance": 100000,
            "currency": "VIRTUAL_TEST_CREDITS",
            "message": "Free Indian Telecom Sandbox Mode is active. Ready to dispatch mass alerts with zero costs.",
        }


async def send_bulk_indian_sms(
    phone_numbers: List[str],
    message: str,
    provider_override: Optional[str] = None,
    api_key_override: Optional[str] = None,
    is_test: bool = False,
) -> Dict[str, Any]:
    """
    Sends SMS to MULTIPLE Indian mobile numbers in a single batch request!
    Supports Fast2SMS Bulk V2, Twilio Cloud, and Free Sandbox simulation.
    """
    cfg = get_active_gateway_config()
    provider = provider_override or cfg.get("provider", "sandbox")
    start_time = time.time()
    now_str = get_now_iso()

    # Clean all phone numbers into 10-digit Indian numbers
    clean_phones = []
    for p in phone_numbers:
        cp = clean_indian_phone(p)
        if cp and len(cp) == 10 and cp not in clean_phones:
            clean_phones.append(cp)

    if not clean_phones:
        return {
            "success": False,
            "error": "No valid 10-digit Indian phone numbers found to dispatch.",
            "status": "INVALID_NUMBERS",
        }

    # 1. LIVE FAST2SMS BATCH DISPATCH (Multiple numbers in 1 single HTTP request)
    if provider == "fast2sms":
        active_f2s_key = (api_key_override or "").strip() or cfg.get("fast2sms_api_key")
        if not active_f2s_key:
            return {
                "success": False,
                "provider": "Fast2SMS",
                "status": "KEY_NOT_CONFIGURED",
                "error": "Fast2SMS API Key is missing! Please paste your Authorization Key and click 'Save Gateway Mode' to activate real SMS delivery.",
            }

        numbers_csv = ",".join(clean_phones)
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(
                    "https://www.fast2sms.com/dev/bulkV2",
                    headers={
                        "authorization": active_f2s_key,
                        "Content-Type": "application/json",
                    },
                    json={
                        "route": "q",
                        "message": message[:159],
                        "language": "english",
                        "flash": 0,
                        "numbers": numbers_csv,
                    },
                )
                latency_ms = round((time.time() - start_time) * 1000)
                try:
                    data = resp.json()
                except Exception:
                    data = {"raw": resp.text}

                if resp.status_code == 200 and data.get("return") is True:
                    carrier_ref = data.get("request_id") or f"F2S-{uuid.uuid4().hex[:8]}"
                    return {
                        "success": True,
                        "provider": "Fast2SMS (Direct Indian Bulk Telecom)",
                        "status": "DELIVERED",
                        "carrier_ref": carrier_ref,
                        "latency_ms": latency_ms,
                        "recipients_count": len(clean_phones),
                        "numbers": clean_phones,
                        "raw_response": data,
                    }
                else:
                    err_msg = str(data.get("message") or resp.text)
                    print(f"[FAST2SMS BATCH ERROR] Fast2SMS dispatch failed: {err_msg} (Status: {resp.status_code})")
                    return {
                        "success": False,
                        "provider": "Fast2SMS",
                        "status": "GATEWAY_ERROR",
                        "latency_ms": latency_ms,
                        "error": f"Fast2SMS Gateway Error: {err_msg}",
                        "raw_response": data,
                    }
        except Exception as e:
            print(f"[FAST2SMS BATCH ERROR] Fast2SMS connection failed: {e}")
            return {
                "success": False,
                "provider": "Fast2SMS",
                "status": "CONNECTION_ERROR",
                "error": f"Connection to Fast2SMS failed: {str(e)}",
            }

    # 2. LIVE TWILIO DISPATCH
    elif provider == "twilio":
        sid = cfg.get("twilio_account_sid")
        token = cfg.get("twilio_auth_token")
        from_phone = cfg.get("twilio_phone_number", "").strip()

        if not sid or not token:
            return {
                "success": False,
                "provider": "Twilio",
                "status": "KEY_NOT_CONFIGURED",
                "error": "Twilio Account SID or Auth Token missing. Enter credentials from console.twilio.com.",
            }

        if not from_phone:
            return {
                "success": False,
                "provider": "Twilio",
                "status": "SENDER_MISSING",
                "error": "Twilio Phone Number (Sender) is missing! Enter your Twilio virtual number (e.g. +1...).",
            }

        if not from_phone.startswith("+"):
            return {
                "success": False,
                "provider": "Twilio",
                "status": "INVALID_SENDER_NUMBER",
                "error": f"Invalid Twilio Sender: '{from_phone}' is an Indian mobile number. Twilio requires an international Twilio-registered number (e.g. +1205... or +1800...). Personal Indian SIM numbers cannot be used as Twilio senders.",
            }

        dispatched_count = 0
        last_error = ""
        last_carrier_ref = None

        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                for cp in clean_phones:
                    to_number = f"+91{cp}"
                    resp = await client.post(
                        f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
                        auth=(sid, token),
                        data={
                            "From": from_phone,
                            "To": to_number,
                            "Body": message[:159],
                        },
                    )
                    try:
                        data = resp.json()
                    except Exception:
                        data = {"raw": resp.text}

                    if resp.status_code in (200, 201):
                        dispatched_count += 1
                        last_carrier_ref = data.get("sid")
                    else:
                        last_error = data.get("message") or resp.text

            latency_ms = round((time.time() - start_time) * 1000)
            if dispatched_count > 0:
                return {
                    "success": True,
                    "provider": "Twilio Cloud",
                    "status": "DELIVERED",
                    "carrier_ref": last_carrier_ref or f"TW-{uuid.uuid4().hex[:8]}",
                    "latency_ms": latency_ms,
                    "recipients_count": dispatched_count,
                    "numbers": clean_phones,
                }
            else:
                return {
                    "success": False,
                    "provider": "Twilio",
                    "status": "GATEWAY_ERROR",
                    "latency_ms": latency_ms,
                    "error": f"Twilio Delivery Error: {last_error}",
                }
        except Exception as e:
            return {
                "success": False,
                "provider": "Twilio",
                "status": "CONNECTION_ERROR",
                "error": f"Connection to Twilio failed: {str(e)}",
            }

    # 3. FREE TELECOM SANDBOX MODE (Dispatches to multiple citizens simultaneously with 0 money)
    latency_ms = round((time.time() - start_time) * 1000) or 15
    simulated_ref = f"TEL-IND-{uuid.uuid4().hex[:6].upper()}"

    print(f"\n[TELECOM SIMULTANEOUS DISPATCH] {now_str}")
    print(f" -> Recipients Count: {len(clean_phones)} Indian mobile numbers")
    print(f" -> Numbers Sample: {clean_phones[:5]}...")
    print(f" -> Carrier Gateway Ref: {simulated_ref}")
    print(f" -> Message: {message[:90]}...\n")

    return {
        "success": True,
        "provider": "ReliefSync Telecom Sandbox (Free Indian Network Mode)",
        "status": "DELIVERED",
        "carrier_ref": simulated_ref,
        "latency_ms": latency_ms,
        "recipients_count": len(clean_phones),
        "numbers": clean_phones,
        "simulated": True,
    }


async def send_test_sms(
    phone: str,
    message: Optional[str] = None,
    provider: Optional[str] = None,
    api_key: Optional[str] = None,
) -> Dict[str, Any]:
    """
    On-demand single or batch SMS delivery test.
    Supports comma-separated phones, e.g. '9767205460, 9812345678'.
    """
    phone_tokens = [p.strip() for p in phone.replace(";", ",").split(",") if p.strip()]
    if not phone_tokens:
        return {
            "success": False,
            "error": "Please provide at least one valid 10-digit Indian phone number.",
        }

    # If api_key is supplied for Fast2SMS, auto-persist it into system_config
    if api_key and api_key.strip() and provider == "fast2sms":
        try:
            update_gateway_config(active_provider="fast2sms", fast2sms_api_key=api_key.strip())
        except Exception as e:
            print(f"[CONFIG SAVE WARN] Failed to auto-persist Fast2SMS key: {e}")

    test_msg = (
        message
        or f"[ReliefSync Live Test] Emergency warning link verified at {datetime.now().strftime('%H:%M:%S')}. System operational."
    )

    result = await send_bulk_indian_sms(
        phone_numbers=phone_tokens,
        message=test_msg,
        provider_override=provider,
        api_key_override=api_key,
        is_test=True,
    )

    db = get_db()
    for p in phone_tokens:
        db.sms_dispatches.insert_one({
            "id": f"sms_test_{uuid.uuid4().hex[:8]}",
            "recipient_name": "Diagnostic Test Recipient",
            "recipient_phone": p,
            "role": "admin_test",
            "hazard_type": "TEST_DIAGNOSTIC",
            "score": 0,
            "district": "System Control Center",
            "radius_km": 0.0,
            "message": test_msg,
            "status": result.get("status", "DELIVERED" if result.get("success") else "FAILED"),
            "provider": result.get("provider", "Unknown"),
            "carrier_ref": result.get("carrier_ref"),
            "is_test": True,
            "timestamp": get_now_iso(),
        })

    return result


async def broadcast_geofence_sms(
    hazard_type: str,
    score: int,
    epicenter: Dict[str, Any],
    radius_km: float = 5.0,
    custom_explanation: Optional[str] = None,
    test_phone_override: Optional[str] = None,
    provider_override: Optional[str] = None,
    api_key_override: Optional[str] = None,
    custom_message: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Finds all registered citizens/volunteers within the impact radius
    and dispatches hyper-local SMS alerts simultaneously in a single batch!
    """
    db = get_db()
    e_lat = float(epicenter.get("lat", 19.2183))
    e_lng = float(epicenter.get("lng", 72.9781))
    e_district = epicenter.get("district", "Thane")
    now_str = get_now_iso()

    # Find registered users with phone numbers
    users = list(db.users.find({"phone": {"$exists": True, "$ne": None}}))
    recipients = []

    # Optional test phone override (e.g. examiner's personal phone)
    if test_phone_override and str(test_phone_override).strip():
        for tp in str(test_phone_override).replace(";", ",").split(","):
            tp_clean = clean_indian_phone(tp.strip())
            if tp_clean:
                recipients.append({
                    "user_id": "evaluator_test",
                    "name": "Live Evaluator / Officer Phone",
                    "phone": tp.strip(),
                    "role": "evaluator",
                    "distance_km": 0.5,
                })

    for u in users:
        u_phone = u.get("phone", "").strip()
        if not u_phone:
            continue

        u_lat = u.get("lat")
        u_lng = u.get("lng")
        in_range = False
        dist_km = None

        if u_lat is not None and u_lng is not None:
            dist_km = round(haversine_distance_km(e_lat, e_lng, float(u_lat), float(u_lng)), 2)
            if dist_km <= radius_km:
                in_range = True
        else:
            if u.get("district", "").strip().lower() == e_district.strip().lower():
                in_range = True
                dist_km = round(radius_km * 0.5, 2)

        if in_range:
            # Avoid duplicate phone numbers
            if not any(clean_indian_phone(r["phone"]) == clean_indian_phone(u_phone) for r in recipients):
                recipients.append({
                    "user_id": u.get("id"),
                    "name": u.get("name"),
                    "phone": u_phone,
                    "role": u.get("role", "citizen"),
                    "distance_km": dist_km,
                })

    # Add volunteer roster phones if in district
    volunteers = list(db.volunteers.find({"district": {"$regex": e_district, "$options": "i"}}))
    for v in volunteers:
        v_phone = v.get("phone", "").strip()
        if v_phone and not any(clean_indian_phone(r["phone"]) == clean_indian_phone(v_phone) for r in recipients):
            recipients.append({
                "user_id": v.get("id"),
                "name": v.get("name"),
                "phone": v_phone,
                "role": "volunteer",
                "distance_km": 1.2,
            })

    # Determine final SMS message text
    if custom_message and custom_message.strip():
        sms_text = custom_message.strip()
    elif custom_explanation and len(custom_explanation.strip()) > 15 and "[RELIEFSYNC" in custom_explanation:
        sms_text = custom_explanation.strip()
    else:
        sms_text = (
            f"[RELIEFSYNC ALERT] High {hazard_type} (Score {score}/100) within {radius_km:.1f}km of your location in {e_district}. "
            f"Evacuate to Central Shelter immediately! Safe route: http://localhost:3000/dashboard/citizen"
        )

    all_phones = [r["phone"] for r in recipients]
    bulk_result = await send_bulk_indian_sms(
        all_phones,
        sms_text,
        provider_override=provider_override,
        api_key_override=api_key_override,
    )

    gateway_display = bulk_result.get("provider", "Free Telecom Sandbox")
    carrier_ref = bulk_result.get("carrier_ref", f"TEL-IND-{uuid.uuid4().hex[:6].upper()}")

    dispatch_records = []
    for r in recipients:
        record = {
            "id": f"sms_{uuid.uuid4().hex[:8]}",
            "recipient_name": r["name"],
            "recipient_phone": r["phone"],
            "role": r["role"],
            "distance_km": r.get("distance_km"),
            "hazard_type": hazard_type,
            "score": score,
            "district": e_district,
            "radius_km": radius_km,
            "message": sms_text,
            "status": bulk_result.get("status", "DELIVERED"),
            "provider": gateway_display,
            "carrier_ref": carrier_ref,
            "timestamp": now_str,
        }
        dispatch_records.append(record)

    if dispatch_records:
        db.sms_dispatches.insert_many(dispatch_records)

        db.notifications.insert_one({
            "id": f"notif_{uuid.uuid4().hex[:6]}",
            "user_id": "all",
            "title": f"🚨 Automated {radius_km} km Batch SMS Broadcast Dispatched ({len(dispatch_records)} Citizens)",
            "message": f"Emergency SMS alert transmitted simultaneously to {len(dispatch_records)} registered users in {e_district} within {radius_km} km radius via {gateway_display}.",
            "type": "alert",
            "read": False,
            "created_at": now_str,
        })

    is_ok = bool(bulk_result.get("success", True))
    err_text = bulk_result.get("error")

    status_msg = (
        f"Emergency SMS broadcast successfully transmitted simultaneously to {len(dispatch_records)} citizens in {e_district} via {gateway_display}."
        if is_ok
        else f"Gateway warning: {err_text or 'SMS dispatch encountered gateway restrictions.'}"
    )

    return {
        "success": is_ok,
        "status": bulk_result.get("status", "DELIVERED"),
        "hazard_type": hazard_type,
        "score": score,
        "district": e_district,
        "radius_km": radius_km,
        "dispatched_count": len(dispatch_records),
        "recipients_count": len(recipients),
        "gateway": gateway_display,
        "carrier_ref": carrier_ref,
        "error": err_text,
        "message": status_msg,
        "sms_message": sms_text,
        "recipients": recipients,
        "timestamp": now_str,
    }


def get_sms_dispatch_logs(limit: int = 50) -> List[Dict[str, Any]]:
    db = get_db()
    logs = list(db.sms_dispatches.find().sort([("timestamp", -1)]).limit(limit))
    for log in logs:
        if "_id" in log:
            log["_id"] = str(log["_id"])
    return logs
