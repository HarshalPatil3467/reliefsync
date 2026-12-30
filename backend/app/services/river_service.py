import asyncio
import csv
import io
import json
import math
from datetime import datetime, timezone, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import httpx

from app.services.river_risk import (
    calculate_river_status,
)


# ==========================================================
# NWIC / CWC DATA SOURCES
# ==========================================================
#
# Official NWIC / CWC 2026-2030 telemetry resources.
# The dataset page lists these basin / river-group resources
# under "River Water Level (Telemetry - Hourly), CWC".
#
# Source:
# https://nwdp.nwic.gov.in/dataset/
# river-water-level-telemetry-hourly-central-water-commission-cwc
#
# Keep these URLs explicit so a source failure can be reported
# per dataset instead of silently replacing data with estimates.
# ==========================================================

NWIC_DATASETS = [
    {
        "key": "bihar",
        "name": "Bihar Water Department (2026-2030)",
        "source_agency": "Bihar Water Department",
        "source_priority": 10,
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "a9f05d4d-aa2e-4671-baff-b461760ec89e/"
            "resource/"
            "a169bbc1-0b1b-4c90-beaa-18948460407c/"
            "download/"
            "rwl_tel_hr_bihar_999_2026_2030.csv"
        ),
    },
    {
        "key": "subernarekha",
        "name": "Subernarekha",
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "68600163-c5a0-4327-aa1a-fa7157b86cce/"
            "resource/"
            "1e23cbb8-c1ce-4434-a635-8231535305f3/"
            "download/"
            "rwl_tel_hr_cwc_003_2026_2030.csv"
        ),
    },
    {
        "key": "brahmani_baitarni",
        "name": "Brahmani and Baitarni",
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "68600163-c5a0-4327-aa1a-fa7157b86cce/"
            "resource/"
            "178082a5-2a2b-445e-b059-97337f325cd7/"
            "download/"
            "rwl_tel_hr_cwc_004_2026_2030.csv"
        ),
    },
    {
        "key": "mahanadi",
        "name": "Mahanadi",
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "68600163-c5a0-4327-aa1a-fa7157b86cce/"
            "resource/"
            "0ab89c38-558f-47b5-818e-eda9f17cffc4/"
            "download/"
            "rwl_tel_hr_cwc_005_2026_2030.csv"
        ),
    },
    {
        "key": "godavari",
        "name": "Godavari",
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "68600163-c5a0-4327-aa1a-fa7157b86cce/"
            "resource/"
            "c6f31452-b416-4599-a6ae-07ad4217cdf4/"
            "download/"
            "rwl_tel_hr_cwc_006_2026_2030.csv"
        ),
    },
    {
        "key": "krishna",
        "name": "Krishna",
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "68600163-c5a0-4327-aa1a-fa7157b86cce/"
            "resource/"
            "d80798b9-4b11-4626-8b63-964202ba7216/"
            "download/"
            "rwl_tel_hr_cwc_007_2026_2030.csv"
        ),
    },
    {
        "key": "pennar",
        "name": "Pennar",
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "68600163-c5a0-4327-aa1a-fa7157b86cce/"
            "resource/"
            "2ef9e34a-4a1b-4fe9-a542-9f7623289f47/"
            "download/"
            "rwl_tel_hr_cwc_008_2026_2030.csv"
        ),
    },
    {
        "key": "cauvery",
        "name": "Cauvery",
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "68600163-c5a0-4327-aa1a-fa7157b86cce/"
            "resource/"
            "d027c5ac-379d-4ac2-8ced-97b02b6edbc0/"
            "download/"
            "rwl_tel_hr_cwc_009_2026_2030.csv"
        ),
    },
    {
        "key": "tapi",
        "name": "Tapi",
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "68600163-c5a0-4327-aa1a-fa7157b86cce/"
            "resource/"
            "6c99c7f3-f8f2-4381-98aa-611d27921fde/"
            "download/"
            "rwl_tel_hr_cwc_010_2026_2030.csv"
        ),
    },
    {
        "key": "narmada",
        "name": "Narmada",
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "68600163-c5a0-4327-aa1a-fa7157b86cce/"
            "resource/"
            "a2e056f6-ed8a-45bf-9142-01dc1904405a/"
            "download/"
            "rwl_tel_hr_cwc_011_2026_2030.csv"
        ),
    },
    {
        "key": "mahi",
        "name": "Mahi",
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "68600163-c5a0-4327-aa1a-fa7157b86cce/"
            "resource/"
            "0b7cab7a-9ab7-4343-9316-fdbf17dde48b/"
            "download/"
            "rwl_tel_hr_cwc_012_2026_2030.csv"
        ),
    },
    {
        "key": "sabarmati",
        "name": "Sabarmati",
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "68600163-c5a0-4327-aa1a-fa7157b86cce/"
            "resource/"
            "7d180b02-f572-4d75-b8bd-18667e7c52ec/"
            "download/"
            "rwl_tel_hr_cwc_013_2026_2030.csv"
        ),
    },
    {
        "key": "west_kutch_saurashtra_luni",
        "name": "West flowing rivers of Kutch and Saurashtra including Luni",
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "68600163-c5a0-4327-aa1a-fa7157b86cce/"
            "resource/"
            "6c357b24-d7cb-4725-afaa-36b0a08f5f06/"
            "download/"
            "rwl_tel_hr_cwc_014_2026_2030.csv"
        ),
    },
    {
        "key": "west_tapi_tadri",
        "name": "West flowing rivers from Tapi to Tadri",
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "68600163-c5a0-4327-aa1a-fa7157b86cce/"
            "resource/"
            "88d6f0d7-52a9-46cd-a030-a7b39076083e/"
            "download/"
            "rwl_tel_hr_cwc_015_2026_2030.csv"
        ),
    },
    {
        "key": "east_pennar_kanyakumari",
        "name": "East flowing rivers between Pennar and Kanyakumari",
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "68600163-c5a0-4327-aa1a-fa7157b86cce/"
            "resource/"
            "dc45c606-eaed-4e9e-a4f0-84152ff13e10/"
            "download/"
            "rwl_tel_hr_cwc_27_2026_2030.csv"
        ),
    },
]


# ==========================================================
# ADDITIONAL STATE TELEMETRY DATA SOURCES
# ==========================================================
#
# NWIC also publishes 2026-2030 hourly river-water-level telemetry
# from the Maharashtra Surface Water Department. These datasets
# supplement CWC observations for Maharashtra and can provide a
# newer observation for the same district/station.
#
# Source:
# https://www.nwdp.nwic.gov.in/en/dataset/
# river-water-level-telemetry-hourly-maharashtra-surface-water-department
#
# Source priority is only used when two sources have the exact same
# observation timestamp. Newer timestamps always win regardless of
# source.
# ==========================================================

MAHARASHTRA_DATASETS = [
    {
        "key": "maharashtra_all",
        "name": "Maharashtra SW - All Rivers (2026-2030)",
        "source_agency": "Maharashtra Surface Water Department",
        "source_priority": 10,
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "928a52b4-609e-494d-9b8b-adea2ee56e29/"
            "resource/"
            "19d1e9ca-fdb4-495f-81b3-4cfa329ea5aa/"
            "download/"
            "rwl_tel_hr_maharashtra_sw_999_2026_2030.csv"
        ),
    },
    {
        "key": "maharashtra_godavari",
        "name": "Maharashtra SW Godavari (2026-2030)",
        "source_agency": "Maharashtra Surface Water Department",
        "source_priority": 10,
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "928a52b4-609e-494d-9b8b-adea2ee56e29/"
            "resource/"
            "3e09aa37-f414-410b-b66a-ab5a15f6592a/"
            "download/"
            "rwl_tel_hr_maharashtra_sw_006_2026_2030.csv"
        ),
    },
    {
        "key": "maharashtra_krishna",
        "name": "Maharashtra SW Krishna (2026-2030)",
        "source_agency": "Maharashtra Surface Water Department",
        "source_priority": 10,
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "928a52b4-609e-494d-9b8b-adea2ee56e29/"
            "resource/"
            "07dbb8a9-2782-4f86-90a4-2473119a9c3f/"
            "download/"
            "rwl_tel_hr_maharashtra_sw_007_2026_2030.csv"
        ),
    },
    {
        "key": "maharashtra_tapi",
        "name": "Maharashtra SW Tapi (2026-2030)",
        "source_agency": "Maharashtra Surface Water Department",
        "source_priority": 10,
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "928a52b4-609e-494d-9b8b-adea2ee56e29/"
            "resource/"
            "4de59ab7-618f-457b-a361-30c8581c6b9f/"
            "download/"
            "rwl_tel_hr_maharashtra_sw_010_2026_2030.csv"
        ),
    },
    {
        "key": "maharashtra_west_tapi_tadri",
        "name": "Maharashtra SW West flowing rivers Tapi-Tadri (2026-2030)",
        "source_agency": "Maharashtra Surface Water Department",
        "source_priority": 10,
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "928a52b4-609e-494d-9b8b-adea2ee56e29/"
            "resource/"
            "4b84ab51-3e15-4393-8834-ff076715fe02/"
            "download/"
            "rwl_tel_hr_maharashtra_sw_015_2026_2030.csv"
        ),
    },
]



# ==========================================================
# CWC MANUAL HOURLY FALLBACK
# ==========================================================
#
# Official NWIC/CWC 2026-2030 Manual Hourly Godavari resource.
# Manual observations are merged with telemetry observations.
# The newest observation wins; when timestamps are identical,
# telemetry is preferred over manual data.
#
# Source dataset:
# https://nwdp.nwic.gov.in/dataset/river-water-level-manual-hourly-cwc-subernarekha
# ==========================================================

CWC_MANUAL_DATASETS = [
    {
        "key": "cwc_manual_godavari",
        "name": "CWC Manual Hourly Godavari (2026-2030)",
        "source_agency": "Central Water Commission (CWC)",
        "source_type": "MANUAL",
        "source_priority": 15,
        "url": (
            "https://nwdp.nwic.gov.in/dataset/"
            "d951a09c-6cf8-470e-be77-e80116f13d34/"
            "resource/"
            "adaf37f4-4191-43a4-8e73-811c86b551d6/"
            "download/"
            "rwl_manual_hr_cwc_006_2026_2030.csv"
        ),
    },
]

# Final source list. Existing telemetry/state sources remain intact.
ALL_NWIC_DATASETS = [
    *NWIC_DATASETS,
    *MAHARASHTRA_DATASETS,
    *CWC_MANUAL_DATASETS,
]

# Mark the original CWC entries with their source agency / priority
# without changing the public dataset URLs above.
for _dataset in NWIC_DATASETS:
    _dataset.setdefault(
        "source_agency",
        "Central Water Commission (CWC)",
    )
    _dataset.setdefault(
        "source_type",
        "TELEMETRY",
    )
    _dataset.setdefault(
        "source_priority",
        20,
    )

for _dataset in MAHARASHTRA_DATASETS:
    _dataset.setdefault(
        "source_type",
        "TELEMETRY",
    )


# Backward-compatible constant used by older code.
NWIC_GODAVARI_URL = next(
    item["url"]
    for item in ALL_NWIC_DATASETS
    if item["key"] == "godavari"
)


# ==========================================================
# CACHE / FRESHNESS
# ==========================================================

IST = ZoneInfo("Asia/Kolkata")

# The API can be called repeatedly by the frontend. Avoid
# downloading all CWC resources on every request.
CACHE_TTL_SECONDS = 300

# Observation freshness is metadata only. We DO NOT discard old
# CWC observations; we expose their age so the UI can label them.
FRESH_MAX_HOURS = 6
STALE_MAX_HOURS = 24


_RIVER_CACHE = {
    "expires_at": 0.0,
    "value": None,
}


# ==========================================================
# RIVER THRESHOLD DATA
# ==========================================================

THRESHOLD_FILE = (
    Path(__file__).resolve().parent.parent
    / "data"
    / "river_thresholds.json"
)


def load_river_thresholds() -> dict:
    if not THRESHOLD_FILE.exists():
        return {}

    try:
        with open(
            THRESHOLD_FILE,
            "r",
            encoding="utf-8",
        ) as file:
            data = json.load(file)

        if not isinstance(data, dict):
            return {}

        return data

    except (
        OSError,
        json.JSONDecodeError,
    ):
        return {}


RIVER_THRESHOLDS = load_river_thresholds()


# ==========================================================
# HELPERS
# ==========================================================

def safe_float(
    value,
    default=None,
):
    try:
        if value is None:
            return default

        text = str(value).strip()

        if not text:
            return default

        number = float(text)

        if not math.isfinite(number):
            return default

        return number

    except (
        TypeError,
        ValueError,
    ):
        return default


def normalize(value):
    return (
        str(value or "")
        .strip()
        .lower()
        .replace("\u00a0", " ")
    )


def parse_observation_time(value):
    """
    CWC data is expected in IST-like local time.

    Returns timezone-aware datetime in IST or None.
    """
    text = str(value or "").strip()

    if not text:
        return None

    formats = (
        "%d-%m-%Y %H:%M",
        "%d-%m-%Y %H:%M:%S",
        "%Y-%m-%d %H:%M",
        "%Y-%m-%d %H:%M:%S",
        "%d/%m/%Y %H:%M",
        "%d/%m/%Y %H:%M:%S",
    )

    for fmt in formats:
        try:
            parsed = datetime.strptime(text, fmt)
            return parsed.replace(tzinfo=IST)
        except ValueError:
            continue

    return None


def classify_observation_freshness(observation_time):
    if observation_time is None:
        return {
            "observation_age_hours": None,
            "observation_freshness": "UNKNOWN",
            "is_stale": True,
        }

    now_ist = datetime.now(IST)

    age_seconds = (
        now_ist - observation_time
    ).total_seconds()

    # A future timestamp can occasionally appear due to clock
    # differences. Do not mark it stale.
    age_hours = max(
        0.0,
        age_seconds / 3600.0,
    )

    if age_hours <= FRESH_MAX_HOURS:
        freshness = "FRESH"
        stale = False

    elif age_hours <= STALE_MAX_HOURS:
        freshness = "STALE"
        stale = True

    else:
        freshness = "VERY_STALE"
        stale = True

    return {
        "observation_age_hours": round(
            age_hours,
            2,
        ),
        "observation_freshness": freshness,
        "is_stale": stale,
    }


def get_station_thresholds(
    station_name: str,
) -> dict:
    """
    Find station-specific river thresholds.

    Matching is done using station name only.
    We do not infer thresholds from water level,
    river name, district, or arbitrary values.

    Thresholds in river_thresholds.json may be
    reference/historical data; their status is preserved
    in the response and is not relabeled as current.
    """
    station_key = normalize(station_name)

    if not station_key:
        return {}

    for name, threshold in (
        RIVER_THRESHOLDS.items()
    ):
        if normalize(name) == station_key:
            if isinstance(
                threshold,
                dict,
            ):
                return threshold

    return {}


def make_station_key(
    station_name,
    district_lgd_code,
    district,
    state,
    river,
):
    """
    Station names are not guaranteed to be globally unique.
    Build a stable composite identity.
    """
    station = normalize(station_name)
    lgd = normalize(district_lgd_code)
    district_key = normalize(district)
    state_key = normalize(state)
    river_key = normalize(river)

    return "|".join(
        [
            station,
            lgd,
            district_key,
            state_key,
            river_key,
        ]
    )


# ==========================================================
# FETCH ONE NWIC / CWC RESOURCE
# ==========================================================

async def fetch_dataset_rows(
    client: httpx.AsyncClient,
    dataset: dict,
    semaphore: asyncio.Semaphore,
) -> dict:
    async with semaphore:
        try:
            response = await client.get(
                dataset["url"],
            )

            response.raise_for_status()

            text = response.text

            reader = csv.DictReader(
                io.StringIO(text)
            )

            rows = list(reader)

            return {
                "success": True,
                "dataset_key": dataset["key"],
                "dataset_name": dataset["name"],
                "source_agency": dataset.get(
                    "source_agency",
                    "CWC / NWIC",
                ),
                "source_type": dataset.get(
                    "source_type",
                    "TELEMETRY",
                ),
                "source_priority": dataset.get(
                    "source_priority",
                    0,
                ),
                "url": dataset["url"],
                "rows": rows,
                "record_count": len(rows),
                "http_status": response.status_code,
                "error": None,
            }

        except Exception as error:
            return {
                "success": False,
                "dataset_key": dataset["key"],
                "dataset_name": dataset["name"],
                "source_agency": dataset.get(
                    "source_agency",
                    "CWC / NWIC",
                ),
                "source_priority": dataset.get(
                    "source_priority",
                    0,
                ),
                "url": dataset["url"],
                "rows": [],
                "record_count": 0,
                "http_status": (
                    getattr(
                        error,
                        "response",
                        None,
                    ).status_code
                    if getattr(
                        error,
                        "response",
                        None,
                    ) is not None
                    else None
                ),
                "error": str(error),
            }


# ==========================================================
# FETCH ALL NWIC / CWC DATA
# ==========================================================

async def fetch_all_nwic_rows() -> dict:
    """
    Fetch all configured official 2026-2030 CWC + state telemetry resources.

    A partial outage does not destroy the response: successful
    datasets are still processed, while failed datasets are
    returned in `failed_datasets`.
    """
    semaphore = asyncio.Semaphore(4)

    timeout = httpx.Timeout(
        connect=6.0,
        read=12.0,
        write=10.0,
        pool=10.0,
    )

    limits = httpx.Limits(
        max_connections=8,
        max_keepalive_connections=4,
    )

    async with httpx.AsyncClient(
        timeout=timeout,
        follow_redirects=True,
        limits=limits,
        headers={
            "User-Agent": (
                "ReliefSync/1.0 "
                "(CWC-NWIC telemetry client)"
            ),
            "Accept": "text/csv,*/*;q=0.8",
        },
    ) as client:

        results = await asyncio.gather(
            *[
                fetch_dataset_rows(
                    client,
                    dataset,
                    semaphore,
                )
                for dataset in ALL_NWIC_DATASETS
            ],
            return_exceptions=False,
        )

    successful = [
        result
        for result in results
        if result["success"]
    ]

    failed = [
        result
        for result in results
        if not result["success"]
    ]

    all_rows = []

    for result in successful:
        for row in result["rows"]:
            all_rows.append(
                (
                    row,
                    result["dataset_key"],
                    result["dataset_name"],
                    result["url"],
                    result.get("source_agency", "CWC / NWIC"),
                    result.get("source_type", "TELEMETRY"),
                    result.get("source_priority", 0),
                )
            )

    return {
        "success": len(successful) > 0,
        "results": results,
        "successful_datasets": successful,
        "failed_datasets": failed,
        "rows": all_rows,
        "dataset_count": len(ALL_NWIC_DATASETS),
        "successful_dataset_count": len(
            successful
        ),
        "failed_dataset_count": len(
            failed
        ),
        "record_count": sum(
            result["record_count"]
            for result in successful
        ),
    }


# ==========================================================
# LATEST RIVER DATA
# ==========================================================

async def get_latest_river_data(
    force_refresh: bool = False,
) -> dict:
    now_timestamp = datetime.now(
        timezone.utc
    ).timestamp()

    if (
        not force_refresh
        and _RIVER_CACHE["value"] is not None
        and now_timestamp
        < _RIVER_CACHE["expires_at"]
    ):
        return _RIVER_CACHE["value"]

    fetch_result = (
        await fetch_all_nwic_rows()
    )

    if not fetch_result["success"]:
        result = {
            "success": False,
            "source": "CWC / NWIC + CWC Manual Hourly + Maharashtra Surface Water Department + Bihar Water Department",
            "data_type": (
                "Hourly telemetry river "
                "water level"
            ),
            "fetched_at": datetime.now(
                timezone.utc
            ).isoformat(),
            "record_count": 0,
            "station_count": 0,
            "threshold_station_count": 0,
            "dataset_count": len(
                ALL_NWIC_DATASETS
            ),
            "successful_dataset_count": 0,
            "failed_dataset_count": len(
                ALL_NWIC_DATASETS
            ),
            "failed_datasets": [
                {
                    "dataset": item["name"],
                    "url": item["url"],
                    "error": (
                        "Dataset fetch failed"
                    ),
                }
                for item in ALL_NWIC_DATASETS
            ],
            "stations": {},
        }

        _RIVER_CACHE["value"] = result
        _RIVER_CACHE["expires_at"] = (
            now_timestamp + CACHE_TTL_SECONDS
        )

        return result

    latest_by_station = {}

    # ======================================================
    # FIND LATEST OBSERVATION PER STATION
    # ======================================================

    for (
        row,
        dataset_key,
        dataset_name,
        dataset_url,
        source_agency,
        source_type,
        source_priority,
    ) in fetch_result["rows"]:

        station_raw = row.get(
            "Station"
        )

        station = str(
            station_raw or ""
        ).strip()

        acquisition_time = str(
            row.get(
                "Data Acquisition Time",
                "",
            )
        ).strip()

        if (
            not station
            or not acquisition_time
        ):
            continue

        observation_time = (
            parse_observation_time(
                acquisition_time
            )
        )

        if observation_time is None:
            continue

        district_lgd_code = str(
            row.get(
                "District LGD Code",
                "",
            )
            or ""
        ).strip()

        district = str(
            row.get(
                "District",
                "",
            )
            or ""
        ).strip()

        state = str(
            row.get(
                "State",
                "",
            )
            or ""
        ).strip()

        river = str(
            row.get(
                "River",
                "",
            )
            or ""
        ).strip()

        station_key = make_station_key(
            station,
            district_lgd_code,
            district,
            state,
            river,
        )

        previous = latest_by_station.get(
            station_key
        )

        if previous is not None:
            previous_time = previous["_datetime"]
            previous_priority = previous.get(
                "_source_priority",
                0,
            )

            if observation_time < previous_time:
                continue

            if (
                observation_time == previous_time
                and source_priority <= previous_priority
            ):
                continue

        water_level = None

        for _level_field in (
            "River Water Level Telemetry Hourly (meter)",
            "River Water Level Manual Hourly (meter)",
            "River Water Level Hourly (meter)",
            "River Water Level (meter)",
        ):
            _candidate_level = safe_float(
                row.get(_level_field)
            )
            if _candidate_level is not None:
                water_level = _candidate_level
                break

        # ==================================================
        # STATION THRESHOLDS
        # ==================================================

        threshold = (
            get_station_thresholds(
                station
            )
        )

        warning_level = threshold.get(
            "warning_level_m"
        )

        danger_level = threshold.get(
            "danger_level_m"
        )

        hfl = threshold.get(
            "hfl_m"
        )

        latest_by_station[
            station_key
        ] = {

            "_datetime": observation_time,

            # ------------------------------------------
            # IDENTITY / SOURCE
            # ------------------------------------------

            "station_key": station_key,

            "station": station,

            "dataset_key": dataset_key,

            "dataset_name": dataset_name,

            "source_agency": source_agency,

            "source_type": source_type,

            "_source_priority": source_priority,

            "source_url": dataset_url,

            # ------------------------------------------
            # BASIC STATION INFORMATION
            # ------------------------------------------

            "state": state,

            "district": district,

            "district_lgd_code":
                district_lgd_code,

            "river": river,

            "tributary": str(
                row.get(
                    "Tributary",
                    "",
                )
                or ""
            ).strip(),

            # ------------------------------------------
            # LOCATION
            # ------------------------------------------

            "latitude": safe_float(
                row.get(
                    "Latitude"
                )
            ),

            "longitude": safe_float(
                row.get(
                    "Longitude"
                )
            ),

            # ------------------------------------------
            # OBSERVED WATER LEVEL
            # ------------------------------------------

            "water_level_m":
                water_level,

            "acquisition_time":
                acquisition_time,

            "observation_time_iso":
                observation_time.isoformat(),

            # ------------------------------------------
            # GAUGE INFORMATION
            # ------------------------------------------

            "rl_of_zero_gauge":
                safe_float(
                    row.get(
                        "RL_of_zeroGauge"
                    )
                ),

            "mean_sea_level":
                safe_float(
                    row.get(
                        "MeanSeaLevel"
                    )
                ),

            # ------------------------------------------
            # FLOOD THRESHOLDS
            # ------------------------------------------

            "warning_level_m":
                safe_float(
                    warning_level,
                    None,
                ),

            "danger_level_m":
                safe_float(
                    danger_level,
                    None,
                ),

            "hfl_m":
                safe_float(
                    hfl,
                    None,
                ),

            # ------------------------------------------
            # THRESHOLD SOURCE
            # ------------------------------------------

            "threshold_source":
                threshold.get(
                    "source"
                ),

            "threshold_source_date":
                threshold.get(
                    "source_date"
                ),

            "threshold_status":
                threshold.get(
                    "threshold_status"
                ),
        }

    # ======================================================
    # BUILD FINAL STATION RESPONSE
    # ======================================================

    stations = {}

    for station_key, data in (
        latest_by_station.items()
    ):

        data = dict(data)

        observation_time = data.get(
            "_datetime"
        )

        data.pop(
            "_datetime",
            None,
        )

        data.pop(
            "_source_priority",
            None,
        )

        # ==================================================
        # OBSERVATION FRESHNESS
        # ==================================================

        freshness = (
            classify_observation_freshness(
                observation_time
            )
        )

        data.update(
            freshness
        )

        # ==================================================
        # RIVER RISK CLASSIFICATION
        # ==================================================

        river_status = (
            calculate_river_status(
                water_level=data.get(
                    "water_level_m"
                ),
                warning_level=data.get(
                    "warning_level_m"
                ),
                danger_level=data.get(
                    "danger_level_m"
                ),
                hfl=data.get(
                    "hfl_m"
                ),
            )
        )

        # ==================================================
        # ADD CLASSIFICATION
        # ==================================================

        data["river_status"] = (
            river_status["status"]
        )

        data["river_risk_score"] = (
            river_status["risk_score"]
        )

        data["river_alert_category"] = (
            river_status["alert_category"]
        )

        data[
            "river_threshold_available"
        ] = (
            river_status[
                "threshold_available"
            ]
        )

        stations[station_key] = data

    fetched_at = datetime.now(
        timezone.utc
    ).isoformat()

    failed_datasets = [
        {
            "dataset": item["dataset_name"],
            "source_agency": item.get(
                "source_agency",
                "CWC / NWIC",
            ),
            "source_type": item.get(
                "source_type",
                "TELEMETRY",
            ),
            "url": item["url"],
            "error": item["error"],
            "http_status": item[
                "http_status"
            ],
        }
        for item in fetch_result[
            "failed_datasets"
        ]
    ]

    result = {

        "success": True,

        "source": "CWC / NWIC + CWC Manual Hourly + Maharashtra Surface Water Department + Bihar Water Department",

        "data_type": (
            "Hourly river water level "
            "observations (telemetry + manual)"
        ),

        "fetched_at": fetched_at,

        "record_count":
            fetch_result["record_count"],

        "station_count":
            len(stations),

        "threshold_station_count": sum(
            1
            for station in stations.values()
            if station.get(
                "river_threshold_available",
                False,
            )
        ),

        "dataset_count":
            fetch_result["dataset_count"],

        "successful_dataset_count":
            fetch_result[
                "successful_dataset_count"
            ],

        "failed_dataset_count":
            fetch_result[
                "failed_dataset_count"
            ],

        "failed_datasets":
            failed_datasets,

        "fresh_station_count": sum(
            1
            for station in stations.values()
            if station.get(
                "observation_freshness"
            ) == "FRESH"
        ),

        "stale_station_count": sum(
            1
            for station in stations.values()
            if station.get(
                "observation_freshness"
            ) == "STALE"
        ),

        "very_stale_station_count": sum(
            1
            for station in stations.values()
            if station.get(
                "observation_freshness"
            ) == "VERY_STALE"
        ),

        "manual_source_dataset_count": len(
            CWC_MANUAL_DATASETS
        ),

        "stations":
            stations,
    }

    _RIVER_CACHE["value"] = result
    _RIVER_CACHE["expires_at"] = (
        now_timestamp + CACHE_TTL_SECONDS
    )

    return result


# ==========================================================
# BACKWARD COMPATIBILITY
# ==========================================================

async def get_latest_godavari_levels() -> dict:
    return await get_latest_river_data()
