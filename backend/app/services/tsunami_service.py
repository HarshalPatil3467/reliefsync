from __future__ import annotations

from datetime import datetime, timezone

from typing import Any, Optional

import re

import httpx

INCOIS_SOURCE = (

    "INCOIS / Indian Tsunami Early Warning Centre"

)

INCOIS_HOME_URL = (

    "https://tsunami.incois.gov.in/"

)

INCOIS_FEED_URL = (

    "https://tsunami.incois.gov.in/"

    "itews/DSSProducts/OPR/past90days.json"

)

# ---------------------------------------------------------

# Helpers

# ---------------------------------------------------------



def safe_float(value: Any) -> Optional[float]:

    try:

        if value is None:

            return None

        if isinstance(value, str):

            value = value.strip()

            if not value:

                return None

            value = value.replace(",", "")

        return float(value)

    except (TypeError, ValueError):

        return None



def normalize_status(

    value: Any,

) -> Optional[str]:

    if value is None:

        return None

    text = str(value).strip().upper()

    if not text:

        return None

    text = re.sub(

        r"\s+",

        " ",

        text,

    )

    return text

# ---------------------------------------------------------

# ReliefSync tsunami risk mapping

# ---------------------------------------------------------



def calculate_tsunami_risk(

    threat_status: Optional[str] = None,

    wave_amplitude_m: Optional[float] = None,

    eta_minutes: Optional[float] = None,

) -> dict:

    status = normalize_status(threat_status)

    if status is None:

        return {

            "hazard": "TSUNAMI",

            "score": None,

            "risk": None,

            "status": "NO_DATA",

            "threat_status": None,

            "estimated_wave_amplitude_m": (

                wave_amplitude_m

            ),

            "eta_minutes": eta_minutes,

            "components": {},

        }

    # Official INCOIS threat categories.

    if status == "WARNING":

        return {

            "hazard": "TSUNAMI",

            "score": 100,

            "risk": "EXTREME",

            "status": "ACTIVE",

            "threat_status": "WARNING",

            "estimated_wave_amplitude_m": (

                wave_amplitude_m

            ),

            "eta_minutes": eta_minutes,

            "components": {},

        }

    if status == "ALERT":

        return {

            "hazard": "TSUNAMI",

            "score": 75,

            "risk": "HIGH",

            "status": "ACTIVE",

            "threat_status": "ALERT",

            "estimated_wave_amplitude_m": (

                wave_amplitude_m

            ),

            "eta_minutes": eta_minutes,

            "components": {},

        }

    if status == "WATCH":

        return {

            "hazard": "TSUNAMI",

            "score": 45,

            "risk": "MEDIUM",

            "status": "ACTIVE",

            "threat_status": "WATCH",

            "estimated_wave_amplitude_m": (

                wave_amplitude_m

            ),

            "eta_minutes": eta_minutes,

            "components": {},

        }

    if status in {

        "THREAT PASSED",

        "THREAT_PASSED",

        "PASSED",

        "ALL CLEAR",

        "ALL_CLEAR",

        "NO THREAT",

        "NO_THREAT",

        "NO THREAT DETECTED",

        "NO_THREAT_DETECTED",

        "NO TSUNAMI",

        "NO_TSUNAMI",

    }:

        return {

            "hazard": "TSUNAMI",

            "score": 0,

            "risk": "LOW",

            "status": "THREAT_PASSED",

            "threat_status": status,

            "estimated_wave_amplitude_m": (

                wave_amplitude_m

            ),

            "eta_minutes": eta_minutes,

            "components": {},

        }

    return {

        "hazard": "TSUNAMI",

        "score": None,

        "risk": None,

        "status": "NO_DATA",

        "threat_status": status,

        "estimated_wave_amplitude_m": (

            wave_amplitude_m

        ),

        "eta_minutes": eta_minutes,

        "components": {},

    }

# ---------------------------------------------------------

# JSON extraction helpers

# ---------------------------------------------------------



def _find_value(

    obj: Any,

    keys: set[str],

) -> Any:

    if isinstance(obj, dict):

        for key, value in obj.items():

            normalized_key = (

                str(key)

                .strip()

                .lower()

                .replace("-", "_")

                .replace(" ", "_")

            )

            if normalized_key in keys:

                return value

        for value in obj.values():

            result = _find_value(

                value,

                keys,

            )

            if result is not None:

                return result

    elif isinstance(obj, list):

        for item in obj:

            result = _find_value(

                item,

                keys,

            )

            if result is not None:

                return result

    return None



def _find_status(obj: Any) -> Optional[str]:

    """

    Extract tsunami threat category from INCOIS event-detail

    bulletin text.

    INCOIS may provide the threat information as prose inside

    bulletinAdvice / evaluation / bulletinContext instead of

    a dedicated status field.

    """

    text_parts: list[str] = []

    def collect(value: Any) -> None:

        if isinstance(value, dict):

            for key, item in value.items():

                key_normalized = (

                    str(key)

                    .strip()

                    .lower()

                    .replace("-", "_")

                    .replace(" ", "_")

                )

                if key_normalized in {

                    "evaluation",

                    "bulletin_advice",

                    "bulletinadvice",

                    "bulletin_context",

                    "bulletincontext",

                    "bulletin_title",

                    "bulletintitle",

                    "message",

                    "advisory",

                    "status",

                    "threat_status",

                    "threatstatus",

                    "warning_status",

                    "warningstatus",

                    "alert_status",

                    "alertstatus",

                    "category",

                    "threat_category",

                    "threatcategory",

                }:

                    if item is not None:

                        text_parts.append(

                            str(item)

                        )

                collect(item)

        elif isinstance(value, list):

            for item in value:

                collect(item)

    collect(obj)

    if not text_parts:

        return None

    text = " ".join(text_parts).upper()

    text = re.sub(

        r"\s+",

        " ",

        text,

    ).strip()

    # -----------------------------------------------------

    # 1. Explicit NO-THREAT statements.

    # Check these FIRST because bulletin text may also contain

    # words like "warning system".

    # -----------------------------------------------------

    no_threat_patterns = [

        "DOES NOT POSE ANY TSUNAMI THREAT",

        "DOES NOT POSE A TSUNAMI THREAT",

        "DOES NOT POSE TSUNAMI THREAT",

        "NO TSUNAMI THREAT",

        "NO TSUNAMI THREAT EXISTS",

        "NO TSUNAMI THREAT IS EXPECTED",

        "NO TSUNAMI THREAT FOR INDIA",

        "NO TSUNAMI THREAT EXISTS FOR INDIA",

        "TSUNAMI THREAT DOES NOT EXIST",

        "TSUNAMI THREAT DOES NOT EXIST FOR INDIA",

        "THERE IS NO TSUNAMI THREAT",

        "THERE IS NO THREAT OF TSUNAMI",

        "NO THREAT OF TSUNAMI",

        "NO THREAT FOR INDIA",

        "THREAT DOES NOT EXIST FOR INDIA",

    ]

    for pattern in no_threat_patterns:

        if pattern in text:

            return "NO THREAT"

    # -----------------------------------------------------

    # 2. Explicit THREAT PASSED

    # -----------------------------------------------------

    threat_passed_patterns = [

        "THREAT PASSED",

        "THREAT HAS PASSED",

        "TSUNAMI THREAT HAS PASSED",

        "TSUNAMI THREAT PASSED",

    ]

    for pattern in threat_passed_patterns:

        if pattern in text:

            return "THREAT PASSED"

    # -----------------------------------------------------

    # 3. Active official threat categories

    # -----------------------------------------------------

    if re.search(

        r"\bWARNING\b",

        text,

    ):

        return "WARNING"

    if re.search(

        r"\bALERT\b",

        text,

    ):

        return "ALERT"

    if re.search(

        r"\bWATCH\b",

        text,

    ):

        return "WATCH"

    return None



def _find_wave_amplitude(

    obj: Any,

) -> Optional[float]:

    keys = {

        "estimated_wave_amplitude_m",

        "wave_amplitude_m",

        "wave_amplitude",

        "amplitude",

        "ewa",

        "estimated_wave_amplitude",

    }

    value = _find_value(

        obj,

        keys,

    )

    return safe_float(value)



def _find_eta(

    obj: Any,

) -> Optional[float]:

    keys = {

        "eta_minutes",

        "eta",

        "arrival_time_minutes",

        "arrival_minutes",

        "estimated_time_of_arrival",

    }

    value = _find_value(

        obj,

        keys,

    )

    return safe_float(value)



def _find_event_name(

    obj: Any,

) -> Optional[str]:

    keys = {

        "event",

        "event_name",

        "eventname",

        "event_id",

        "eventid",

        "bulletin",

        "bulletin_id",

        "bulletinid",

        "title",

    }

    value = _find_value(

        obj,

        keys,

    )

    if value is None:

        return None

    return str(value)

# ---------------------------------------------------------

# INCOIS JSON feed

# ---------------------------------------------------------



async def fetch_incois_status() -> dict:

    fetched_at = datetime.now(

        timezone.utc

    ).isoformat()

    headers = {

        "User-Agent": (

            "Mozilla/5.0 "

            "(Windows NT 10.0; Win64; x64) "

            "AppleWebKit/537.36 "

            "(KHTML, like Gecko) "

            "Chrome/140 Safari/537.36"

        ),

        "Accept": (

            "application/json,"

            "text/json,"

            "text/plain,"

            "*/*"

        ),

    }

    # ---------------------------------------------------------

    # Fetch the 90-day INCOIS event catalogue.

    # ---------------------------------------------------------

    response = None

    tls_verification = True

    try:

        # Keep certificate verification enabled. Do not retry with verify=False:

        # an unavailable certificate chain must fail closed rather than silently

        # disabling TLS protection for official warning data.

        async with httpx.AsyncClient(

            timeout=30.0,

            follow_redirects=True,

            verify=True,

        ) as client:

            response = await client.get(

                INCOIS_FEED_URL,

                headers=headers,

            )

    except Exception as exc:

        return {

            "hazard": "TSUNAMI",

            "score": None,

            "risk": None,

            "status": "NO_DATA",

            "threat_status": None,

            "estimated_wave_amplitude_m": None,

            "eta_minutes": None,

            "components": {},

            "source": INCOIS_SOURCE,

            "source_url": INCOIS_FEED_URL,

            "fetched_at": fetched_at,

            "http_status": None,

            "tls_verification": True,

            "reason": (

                "TLS-verified INCOIS request failed; certificate verification "

                f"was not disabled. Details: {exc}"

            ),

        }



    if response is None or response.status_code != 200:

        status_code = (

            response.status_code

            if response is not None

            else None

        )

        return {

            "hazard": "TSUNAMI",

            "score": None,

            "risk": None,

            "status": "NO_DATA",

            "threat_status": None,

            "estimated_wave_amplitude_m": None,

            "eta_minutes": None,

            "components": {},

            "source": INCOIS_SOURCE,

            "source_url": INCOIS_FEED_URL,

            "fetched_at": fetched_at,

            "http_status": status_code,

            "tls_verification": tls_verification,

            "reason": (

                "INCOIS JSON feed returned "

                f"HTTP {status_code}."

            ),

        }

    try:

        payload = response.json()

    except Exception as exc:

        return {

            "hazard": "TSUNAMI",

            "score": None,

            "risk": None,

            "status": "NO_DATA",

            "threat_status": None,

            "estimated_wave_amplitude_m": None,

            "eta_minutes": None,

            "components": {},

            "source": INCOIS_SOURCE,

            "source_url": INCOIS_FEED_URL,

            "fetched_at": fetched_at,

            "http_status": response.status_code,

            "tls_verification": tls_verification,

            "reason": (

                "INCOIS feed was reachable but "

                f"JSON parsing failed: {exc}"

            ),

        }

    # ---------------------------------------------------------

    # The 90-day feed is an event catalogue.

    # Fetch the newest event's detail JSON because the actual

    # tsunami threat statement is contained in event_info.

    # ---------------------------------------------------------

    datasets = []

    if isinstance(payload, dict):

        datasets = payload.get(

            "datasets",

            [],

        )

    latest_event = None

    detail_payload = None

    detail_url = None

    detail_http_status = None

    if isinstance(datasets, list) and datasets:

        # Feed is currently returned newest-first.

        latest_event = datasets[0]

        if isinstance(latest_event, dict):

            detail_url = latest_event.get("detail")

            if detail_url:

                try:

                    # IMPORTANT:

                    # The original code tried to reuse the first

                    # AsyncClient after its context had already closed.

                    # Use a fresh client for the detail request.

                    async with httpx.AsyncClient(

                        timeout=30.0,

                        follow_redirects=True,

                        verify=tls_verification,

                    ) as detail_client:

                        detail_response = await detail_client.get(

                            detail_url,

                            headers=headers,

                        )

                    detail_http_status = (

                        detail_response.status_code

                    )

                    if detail_response.status_code == 200:

                        detail_payload = (

                            detail_response.json()

                        )

                except Exception as exc:
                    detail_payload = None
                    detail_error = str(exc)

    # ---------------------------------------------------------

    # Prefer the detailed event bulletin.

    # ---------------------------------------------------------

    status_source = detail_payload if detail_payload is not None else payload
    # If the catalogue advertises a detail URL but its bulletin could not be
    # retrieved/parsed, fail closed. Do not infer an official threat status
    # from catalogue metadata or generic words in an unrelated field.
    detail_required_but_unavailable = bool(detail_url) and detail_payload is None
    if detail_payload is not None:
        threat_status = _extract_incois_bulletin_status(detail_payload)
    elif detail_required_but_unavailable:
        threat_status = None
    else:
        threat_status = _find_status(payload)

    wave_amplitude_m = _find_wave_amplitude(

        status_source

    )

    eta_minutes = _find_eta(

        status_source

    )

    # ---------------------------------------------------------

    # Extract event metadata safely.

    # ---------------------------------------------------------

    event_name = None

    event_magnitude = None

    event_depth = None

    event_latitude = None

    event_longitude = None

    bulletin_issue_time = None

    bulletin_number = None

    event_info = None

    if isinstance(detail_payload, dict):

        event_info = detail_payload.get(

            "event_info"

        )

    if (

        isinstance(event_info, list)

        and event_info

        and isinstance(event_info[0], dict)

    ):

        first_event = event_info[0]

        event_name = (

            first_event.get("eventid")

            or first_event.get("eventName")

            or first_event.get("regionName")

            or first_event.get("region")

        )

        event_magnitude = first_event.get(

            "eventMagnitude"

        )

        event_depth = first_event.get(

            "eventDepth"

        )

        event_latitude = first_event.get(

            "eventLat"

        )

        event_longitude = first_event.get(

            "eventLong"

        )

        bulletin_issue_time = first_event.get(

            "bulletinIssueTime"

        )

        bulletin_number = first_event.get(

            "bulletinNumber"

        )

    if event_name is None:

        event_name = _find_event_name(

            status_source

        )

    # If detail payload does not contain a useful event name,

    # use the catalogue event.

    if (

        event_name is None

        and isinstance(latest_event, dict)

    ):

        event_name = (

            latest_event.get("EVTID")

            or latest_event.get("BULNO")

            or latest_event.get("REGIONNAME")

        )

    result = calculate_tsunami_risk(

        threat_status=threat_status,

        wave_amplitude_m=wave_amplitude_m,

        eta_minutes=eta_minutes,

    )

    result.update(

        {

            "source": INCOIS_SOURCE,

            "source_url": INCOIS_FEED_URL,

            "event_detail_url": detail_url,

            "detail_http_status": detail_http_status,

            "fetched_at": fetched_at,

            "http_status": response.status_code,

            "tls_verification": tls_verification,

            "event": event_name,

            "event_magnitude": event_magnitude,

            "event_depth": event_depth,

            "event_latitude": event_latitude,

            "event_longitude": event_longitude,

            "bulletin_issue_time": bulletin_issue_time,

            "bulletin_number": bulletin_number,

        }

    )

    if detail_required_but_unavailable:
        result["reason"] = (
            "The INCOIS event catalogue was reachable, but its latest event "
            "detail could not be retrieved and parsed; threat status is unknown."
            + (f" Detail request error: {detail_error}" if detail_error else "")
        )
    elif threat_status is None:
        result["reason"] = (
            "The INCOIS response was reachable, but no recognized tsunami "
            "threat category was found. The district-level risk remains unknown."
        )

    return result



def _extract_incois_bulletin_status(

    detail_payload: Any,

) -> Optional[str]:

    """

    Extract the tsunami threat category from the INCOIS event-detail JSON.

    INCOIS bulletins can place the interpretation in different text fields,

    so this parser scans the complete JSON text while checking explicit

    no-threat statements before generic WARNING/ALERT/WATCH words.

    """

    text_parts: list[str] = []

    def collect_text(value: Any) -> None:

        if isinstance(value, dict):

            for key, item in value.items():

                # Keep both keys and values because some INCOIS products

                # can expose status/category as a key.

                text_parts.append(str(key))

                collect_text(item)

        elif isinstance(value, list):

            for item in value:

                collect_text(item)

        elif value is not None:

            text_parts.append(str(value))

    collect_text(detail_payload)

    if not text_parts:

        return None

    combined = " ".join(text_parts).upper()

    combined = re.sub(

        r"[\r\n\t]+",

        " ",

        combined,

    )

    combined = re.sub(

        r"\s+",

        " ",

        combined,

    ).strip()

    # ---------------------------------------------------------

    # 1. Explicit NO-THREAT statements

    # ---------------------------------------------------------

    no_threat_patterns = [

        "DOES NOT POSE ANY TSUNAMI THREAT",

        "DOES NOT POSE A TSUNAMI THREAT",

        "DOES NOT POSE TSUNAMI THREAT",

        "DOES NOT POSE ANY THREAT OF TSUNAMI",

        "DOES NOT POSE A THREAT OF TSUNAMI",

        "NO TSUNAMI THREAT",

        "NO TSUNAMI THREAT EXISTS",

        "NO TSUNAMI THREAT IS EXPECTED",

        "NO TSUNAMI THREAT FOR INDIA",

        "NO TSUNAMI THREAT TO INDIA",

        "NO TSUNAMI THREAT FOR THE INDIAN COAST",

        "NO TSUNAMI THREAT TO THE INDIAN COAST",

        "TSUNAMI THREAT DOES NOT EXIST",

        "THERE IS NO TSUNAMI THREAT",

        "THERE IS NO THREAT OF TSUNAMI",

        "NO THREAT OF TSUNAMI",

        "NO THREAT FOR INDIA",

        "NO THREAT TO INDIA",

        "NO THREAT FOR THE INDIAN COAST",

        "NO THREAT TO THE INDIAN COAST",

    ]

    for pattern in no_threat_patterns:

        if pattern in combined:

            return "NO THREAT"

    # ---------------------------------------------------------

    # 2. Explicit THREAT PASSED

    # ---------------------------------------------------------

    if (

        "THREAT PASSED" in combined

        or "THREAT HAS PASSED" in combined

        or "TSUNAMI THREAT HAS PASSED" in combined

        or "TSUNAMI THREAT PASSED" in combined

    ):

        return "THREAT PASSED"

    # ---------------------------------------------------------

    # 3. Explicit active categories

    #

    # Prefer the actual bulletin advice if available.

    # ---------------------------------------------------------

    advice_parts: list[str] = []

    def collect_advice(value: Any) -> None:

        if isinstance(value, dict):

            for key, item in value.items():

                normalized_key = (

                    str(key)

                    .strip()

                    .lower()

                    .replace("-", "_")

                    .replace(" ", "_")

                )

                if normalized_key in {

                    "bulletinadvice",

                    "bulletin_advice",

                    "advice",

                    "warning_status",

                    "warningstatus",

                    "alert_status",

                    "alertstatus",

                    "threat_status",

                    "threatstatus",

                    "threat_category",

                    "threatcategory",

                    "category",

                }:

                    if item is not None:

                        advice_parts.append(str(item))

                collect_advice(item)

        elif isinstance(value, list):

            for item in value:

                collect_advice(item)

    collect_advice(detail_payload)

    advice_text = " ".join(advice_parts).upper()

    advice_text = re.sub(r"\s+", " ", advice_text).strip()

    if re.search(r"\bWARNING\b", advice_text):

        return "WARNING"

    if re.search(r"\bALERT\b", advice_text):

        return "ALERT"

    if re.search(r"\bWATCH\b", advice_text):

        return "WATCH"

    # Fallback: only if no explicit no-threat/passed statement exists,

    # inspect the complete bulletin text.

    if re.search(r"\bWARNING\b", combined):

        return "WARNING"

    if re.search(r"\bALERT\b", combined):

        return "ALERT"

    if re.search(r"\bWATCH\b", combined):

        return "WATCH"

    return None
