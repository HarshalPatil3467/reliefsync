import httpx


OPEN_METEO_URL = (
    "https://api.open-meteo.com/v1/forecast"
)


async def get_weather(
    lat: float,
    lng: float,
) -> dict:

    params = {
        "latitude": lat,
        "longitude": lng,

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
            "weather_code",
            "wind_speed_10m",
        ]),

        "forecast_days": 3,

        "timezone": "Asia/Kolkata",
    }

    async with httpx.AsyncClient(
        timeout=20.0
    ) as client:

        response = await client.get(
            OPEN_METEO_URL,
            params=params,
        )

        response.raise_for_status()

        data = response.json()

    current = data.get(
        "current",
        {}
    )

    hourly = data.get(
        "hourly",
        {}
    )

    precipitation_probability = (
        hourly.get(
            "precipitation_probability",
            []
        )
    )

    precipitation = (
        hourly.get(
            "precipitation",
            []
        )
    )

    rain = (
        hourly.get(
            "rain",
            []
        )
    )

    max_probability = max(
        precipitation_probability[:24]
        or [0]
    )

    total_precipitation = sum(
        precipitation[:24]
        or [0]
    )

    total_rain = sum(
        rain[:24]
        or [0]
    )

    return {
        "temperature": current.get(
            "temperature_2m"
        ),

        "humidity": current.get(
            "relative_humidity_2m"
        ),

        "precipitation": current.get(
            "precipitation"
        ),

        "rain": current.get(
            "rain"
        ),

        "weather_code": current.get(
            "weather_code"
        ),

        "wind_speed": current.get(
            "wind_speed_10m"
        ),

        "next_24h": {
            "rain_probability": max_probability,
            "precipitation_mm": round(
                total_precipitation,
                1,
            ),
            "rain_mm": round(
                total_rain,
                1,
            ),
        },
    }