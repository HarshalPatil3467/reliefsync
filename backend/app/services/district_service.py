import asyncio
import json
import random
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
import time
import httpx

BASE_DIR = Path(__file__).resolve().parent.parent

DISTRICT_FILE = BASE_DIR / "data" / "districts_master.json"
OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"

# Keep requests reasonably sized while reducing the number of upstream calls.
BATCH_SIZE = 50

# Run a small number of batches concurrently to reduce total latency without
# putting excessive pressure on the public Open-Meteo endpoint.
MAX_CONCURRENT_BATCHES = 2

# Weather cache duration: 10 minutes.
CACHE_TTL_SECONDS = 600

# Request timeout for one weather batch.
REQUEST_TIMEOUT = httpx.Timeout(
    connect=15.0,
    read=45.0,
    write=15.0,
    pool=45.0,
)

MAX_RETRIES = 4
RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}
MAX_RETRY_WAIT_SECONDS = 60

_weather_cache = None
_weather_cache_time = 0.0
_weather_cache_lock = asyncio.Lock()


def load_districts() -> list[dict]:
    with open(
        DISTRICT_FILE,
        "r",
        encoding="utf-8",
    ) as file:
        return json.load(file)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _empty_weather_record(
    district: dict,
    reason: str,
) -> dict:
    """Represent unavailable weather explicitly; never manufacture zero values."""
    return {
        "id": district.get("id"),
        "district": district.get("district"),
        "state": district.get("state"),
        "state_code": district.get("state_code"),
        "district_code": district.get("district_code"),
        "latitude": district.get("latitude"),
        "longitude": district.get("longitude"),
        "weather_status": "NO_DATA",
        "weather_fetched_at": None,
        "weather_error": reason[:240],
        "weather": {
            "temperature": None,
            "humidity": None,
            "precipitation": None,
            "rain": None,
            "weather_code": None,
            "wind_speed": None,
            "next_24h": {
                "rain_probability": None,
                "precipitation_mm": None,
                "rain_mm": None,
            },
        },
    }


def _retry_after_seconds(response: httpx.Response, attempt: int) -> float:
    """Use Retry-After if present; otherwise bounded exponential backoff + jitter."""
    value = response.headers.get("Retry-After")
    wait_seconds = None

    if value:
        try:
            wait_seconds = float(value.strip())
        except (TypeError, ValueError):
            try:
                retry_time = parsedate_to_datetime(value)
                if retry_time.tzinfo is None:
                    retry_time = retry_time.replace(tzinfo=timezone.utc)
                wait_seconds = max(
                    0.0,
                    (retry_time - datetime.now(timezone.utc)).total_seconds(),
                )
            except (TypeError, ValueError, OverflowError):
                wait_seconds = None

    if wait_seconds is None:
        base = 5.0 if response.status_code == 429 else 2.0
        wait_seconds = base * (2 ** attempt) + random.uniform(0.0, 0.75)

    # Bound each pause so a malformed/huge upstream header can't hang a request.
    return max(0.0, min(float(wait_seconds), MAX_RETRY_WAIT_SECONDS))


async def get_weather_batch(
    client: httpx.AsyncClient,
    districts: list[dict],
) -> list[dict]:
    if not districts:
        return []

    latitudes = ",".join(str(district["latitude"]) for district in districts)
    longitudes = ",".join(str(district["longitude"]) for district in districts)

    params = {
        "latitude": latitudes,
        "longitude": longitudes,
        "current": ",".join([
            "temperature_2m",
            "relative_humidity_2m",
            "precipitation",
            "rain",
            "weather_code",
            "wind_speed_10m",
        ]),
        "hourly": ",".join([
            "precipitation_probability",
            "precipitation",
            "rain",
        ]),
        "forecast_hours": 24,
        "timezone": "Asia/Kolkata",
    }

    data = None
    last_error = "Weather data unavailable"

    for attempt in range(MAX_RETRIES):
        try:
            response = await client.get(OPEN_METEO_URL, params=params)

            if response.status_code in RETRYABLE_STATUS_CODES:
                last_error = f"Open-Meteo HTTP {response.status_code}"
                if attempt >= MAX_RETRIES - 1:
                    break
                wait_seconds = _retry_after_seconds(response, attempt)
                print(
                    f"Open-Meteo HTTP {response.status_code}; "
                    f"retry {attempt + 2}/{MAX_RETRIES} in {wait_seconds:.1f}s"
                )
                await asyncio.sleep(wait_seconds)
                continue

            try:
                response.raise_for_status()
            except httpx.HTTPStatusError as error:
                # Non-transient 4xx (for example, a bad query) should not be retried.
                last_error = f"Open-Meteo HTTP {response.status_code}: {response.text[:160]}"
                print(last_error)
                break

            try:
                data = response.json()
            except ValueError as error:
                last_error = f"Invalid JSON from Open-Meteo: {error}"
                if attempt >= MAX_RETRIES - 1:
                    break
                wait_seconds = min(2.0 * (2 ** attempt), 15.0) + random.uniform(0.0, 0.5)
                print(f"{last_error}; retrying in {wait_seconds:.1f}s")
                await asyncio.sleep(wait_seconds)
                continue

            if not isinstance(data, (dict, list)):
                last_error = "Open-Meteo returned an unexpected response shape"
                data = None
                break
            break

        except httpx.RequestError as error:
            last_error = f"Open-Meteo network error: {error}"
            if attempt >= MAX_RETRIES - 1:
                break
            wait_seconds = min(2.0 * (2 ** attempt), 20.0) + random.uniform(0.0, 0.75)
            print(f"{last_error}; retrying in {wait_seconds:.1f}s")
            await asyncio.sleep(wait_seconds)

    if data is None:
        print(
            f"Weather batch failed after {MAX_RETRIES} attempts; "
            f"marking {len(districts)} district(s) NO_DATA. Reason: {last_error}"
        )
        return [_empty_weather_record(district, last_error) for district in districts]

    if isinstance(data, dict):
        data = [data]

    fetched_at = _now_iso()
    results = []

    for index, district in enumerate(districts):
        if index >= len(data) or not isinstance(data[index], dict):
            results.append(
                _empty_weather_record(
                    district,
                    "Open-Meteo response did not include this district",
                )
            )
            continue

        payload = data[index]
        current = payload.get("current") or {}
        hourly = payload.get("hourly") or {}
        probabilities = hourly.get("precipitation_probability") or []
        precipitation = hourly.get("precipitation") or []
        rain = hourly.get("rain") or []

        core_values_present = (
            current.get("temperature_2m") is not None
            and current.get("wind_speed_10m") is not None
            and current.get("weather_code") is not None
            and len(probabilities) > 0
            and len(precipitation) > 0
        )
        if not core_values_present:
            results.append(
                _empty_weather_record(
                    district,
                    "Open-Meteo response was incomplete for required weather fields",
                )
            )
            continue

        precipitation_24h = round(
            sum(float(value or 0) for value in precipitation),
            1,
        )
        rain_24h = round(sum(float(value or 0) for value in rain), 1) if rain else None

        results.append({
            "id": district.get("id"),
            "district": district.get("district"),
            "state": district.get("state"),
            "state_code": district.get("state_code"),
            "district_code": district.get("district_code"),
            "latitude": district.get("latitude"),
            "longitude": district.get("longitude"),
            "weather_status": "FRESH",
            "weather_fetched_at": fetched_at,
            "weather_error": None,
            "weather": {
                "temperature": current.get("temperature_2m"),
                "humidity": current.get("relative_humidity_2m"),
                "precipitation": current.get("precipitation"),
                "rain": current.get("rain"),
                "weather_code": current.get("weather_code"),
                "wind_speed": current.get("wind_speed_10m"),
                "next_24h": {
                    "rain_probability": max(
                        [float(value) for value in probabilities if value is not None],
                        default=None,
                    ),
                    "precipitation_mm": precipitation_24h,
                    "rain_mm": rain_24h,
                },
            },
        })

    return results

async def _fetch_batch_with_limit(
    semaphore: asyncio.Semaphore,
    client: httpx.AsyncClient,
    batch: list[dict],
    batch_number: int,
    total_batches: int,
) -> tuple[int, list[dict]]:
    async with semaphore:
        print(
            f"Fetching weather batch {batch_number}/"
            f"{total_batches} ({len(batch)} districts)"
        )

        results = await get_weather_batch(
            client,
            batch,
        )

        print(
            f"Received {len(results)} districts "
            f"from batch {batch_number}/{total_batches}"
        )

        return batch_number, results


async def get_all_india_weather() -> list[dict]:
    global _weather_cache
    global _weather_cache_time

    current_time = time.time()
    if _weather_cache is not None and current_time - _weather_cache_time < CACHE_TTL_SECONDS:
        print("Using cached India weather data")
        return _weather_cache

    async with _weather_cache_lock:
        current_time = time.time()
        if _weather_cache is not None and current_time - _weather_cache_time < CACHE_TTL_SECONDS:
            print("Using cached India weather data")
            return _weather_cache

        # Keep the last complete cache available for safe fallback on failed batches.
        previous_cache = _weather_cache
        previous_cache_time = _weather_cache_time
        previous_by_id = {
            str(item.get("id")): item
            for item in (previous_cache or [])
            if item.get("id") is not None
        }

        districts = load_districts()
        total = len(districts)
        batches = [districts[start:start + BATCH_SIZE] for start in range(0, total, BATCH_SIZE)]
        total_batches = len(batches)
        semaphore = asyncio.Semaphore(MAX_CONCURRENT_BATCHES)

        async with httpx.AsyncClient(
            timeout=REQUEST_TIMEOUT,
            follow_redirects=True,
            limits=httpx.Limits(
                max_connections=MAX_CONCURRENT_BATCHES,
                max_keepalive_connections=MAX_CONCURRENT_BATCHES,
            ),
            headers={
                "User-Agent": "ReliefSync/1.0 (Open-Meteo weather client)",
                "Accept": "application/json",
            },
        ) as client:
            tasks = [
                asyncio.create_task(
                    _fetch_batch_with_limit(
                        semaphore, client, batch, index + 1, total_batches
                    )
                )
                for index, batch in enumerate(batches)
            ]
            completed = await asyncio.gather(*tasks)

        completed.sort(key=lambda item: item[0])
        all_results = []
        for _, results in completed:
            all_results.extend(results)

        # Defensive alignment: always return a record for each master district.
        result_by_id = {
            str(item.get("id")): item
            for item in all_results
            if item.get("id") is not None
        }
        aligned = []
        for district in districts:
            district_id = str(district.get("id"))
            result = result_by_id.get(district_id)
            if result is None:
                result = _empty_weather_record(
                    district,
                    "No weather result returned for this district",
                )

            if result.get("weather_status") == "NO_DATA":
                cached = previous_by_id.get(district_id)
                if cached is not None:
                    result = dict(cached)
                    result["weather"] = dict(cached.get("weather") or {})
                    result["weather_status"] = "STALE_CACHE"
                    result["weather_error"] = "Upstream weather fetch failed; using the last cached observation"
                    result["weather_fetched_at"] = cached.get(
                        "weather_fetched_at",
                        datetime.fromtimestamp(
                            previous_cache_time,
                            tz=timezone.utc,
                        ).isoformat(),
                    )
                    result["weather_age_seconds"] = max(
                        0,
                        int(time.time() - previous_cache_time),
                    )

            aligned.append(result)

        fresh_count = sum(1 for item in aligned if item.get("weather_status") == "FRESH")
        stale_count = sum(1 for item in aligned if item.get("weather_status") == "STALE_CACHE")
        no_data_count = sum(1 for item in aligned if item.get("weather_status") == "NO_DATA")
        print(
            f"India weather result: {fresh_count} fresh, "
            f"{stale_count} stale-cache, {no_data_count} no-data "
            f"out of {total} districts"
        )

        if fresh_count > 0 or _weather_cache is None:
            _weather_cache = aligned
            _weather_cache_time = time.time()
            print(f"India weather cached ({fresh_count} fresh, {stale_count} stale, {no_data_count} no-data) for {CACHE_TTL_SECONDS // 60} minutes")
        else:
            print("Weather response preserved existing cache")

        return aligned

