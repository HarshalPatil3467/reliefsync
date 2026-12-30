import json
import math


with open(
    "app/data/district_landslide_master.json",
    "r",
    encoding="utf-8",
) as file:
    districts = json.load(file)


targets = [
    "Mon",
    "Tiruvannamalai",
]


for district in districts:

    if district.get("district") not in targets:
        continue

    latitude = float(
        district["latitude"]
    )

    longitude = float(
        district["longitude"]
    )

    lat = math.floor(latitude)
    lon = math.floor(longitude)

    lat_prefix = (
        f"N{lat:02d}"
        if lat >= 0
        else f"S{abs(lat):02d}"
    )

    lon_prefix = (
        f"E{lon:03d}"
        if lon >= 0
        else f"W{abs(lon):03d}"
    )

    tile = (
        f"Copernicus_DSM_COG_10_"
        f"{lat_prefix}_00_"
        f"{lon_prefix}_00_DEM"
    )

    print(
        f"{district['district']} | "
        f"{district['state']} | "
        f"{latitude}, {longitude}"
    )

    print(
        f"Required tile: "
        f"{lat_prefix}_{lon_prefix}"
    )

    print(
        f"S3 prefix: "
        f"{tile}"
    )

    print()