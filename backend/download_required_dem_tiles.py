import json
import math
import subprocess
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent

DISTRICT_MASTER_FILE = (
    BASE_DIR
    / "app"
    / "data"
    / "districts_master.json"
)

DEM_DIR = (
    BASE_DIR
    / "app"
    / "data"
    / "dem_tiles"
)

S3_BUCKET = "s3://copernicus-dem-30m"

AWS_CLI = r"C:\Program Files\Amazon\AWSCLIV2\aws.exe"


def get_tile_from_coordinate(
    latitude: float,
    longitude: float,
):
    lat = math.floor(latitude)
    lon = math.floor(longitude)

    if lat >= 0:
        lat_prefix = f"N{lat:02d}"
    else:
        lat_prefix = f"S{abs(lat):02d}"

    if lon >= 0:
        lon_prefix = f"E{lon:03d}"
    else:
        lon_prefix = f"W{abs(lon):03d}"

    return lat_prefix, lon_prefix


def load_districts():
    print("📍 Reading districts_master.json...")

    with open(
        DISTRICT_MASTER_FILE,
        "r",
        encoding="utf-8",
    ) as file:
        data = json.load(file)

    if not isinstance(data, list):
        raise RuntimeError(
            "districts_master.json must contain a list."
        )

    print(
        f"✅ District records loaded: {len(data)}"
    )

    return data


def get_required_tiles():
    districts = load_districts()

    required_tiles = set()

    for district in districts:
        latitude = district.get("latitude")
        longitude = district.get("longitude")

        if latitude is None or longitude is None:
            continue

        try:
            latitude = float(latitude)
            longitude = float(longitude)
        except (
            TypeError,
            ValueError,
        ):
            continue

        if not (
            -90 <= latitude <= 90
            and -180 <= longitude <= 180
        ):
            continue

        lat_prefix, lon_prefix = (
            get_tile_from_coordinate(
                latitude,
                longitude,
            )
        )

        required_tiles.add(
            (
                lat_prefix,
                lon_prefix,
            )
        )

    return sorted(required_tiles)


def tile_prefix(
    lat_prefix: str,
    lon_prefix: str,
):
    return (
        "Copernicus_DSM_COG_10_"
        f"{lat_prefix}_00_"
        f"{lon_prefix}_00_DEM"
    )


def download_tile(
    lat_prefix: str,
    lon_prefix: str,
):
    prefix = tile_prefix(
        lat_prefix,
        lon_prefix,
    )

    output_dir = (
        DEM_DIR
        / f"{lat_prefix}_{lon_prefix}"
    )

    output_dir.mkdir(
        parents=True,
        exist_ok=True,
    )

    dem_file = (
        output_dir
        / f"{prefix}.tif"
    )

    if dem_file.exists():
        print(
            f"⏭️ Already exists: "
            f"{lat_prefix}_{lon_prefix}"
        )
        return "skipped"

    s3_path = (
        f"{S3_BUCKET}/{prefix}/"
    )

    print(
        f"⬇️ Downloading: "
        f"{lat_prefix}_{lon_prefix}"
    )

    command = [
        AWS_CLI,
        "s3",
        "cp",
        s3_path,
        str(output_dir),
        "--recursive",
        "--exclude",
        "*",
        "--include",
        f"{prefix}.tif",
        "--no-sign-request",
    ]

    result = subprocess.run(
        command,
        text=True,
    )

    if result.returncode != 0:
        print(
            f"❌ Failed: "
            f"{lat_prefix}_{lon_prefix}"
        )
        return "failed"

    if not dem_file.exists():
        print(
            f"⚠️ DEM file missing after download: "
            f"{dem_file}"
        )
        return "failed"

    print(
        f"✅ Downloaded: "
        f"{lat_prefix}_{lon_prefix}"
    )

    return "downloaded"


def main():
    print("=" * 60)
    print(
        "ReliefSync — Required Copernicus DEM Downloader"
    )
    print("=" * 60)

    DEM_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    required_tiles = get_required_tiles()

    print()
    print(
        f"🗺️ Required DEM tiles: "
        f"{len(required_tiles)}"
    )

    print()
    print("Tiles:")

    for lat_prefix, lon_prefix in required_tiles:
        print(
            f"  {lat_prefix}_{lon_prefix}"
        )

    print()
    print("=" * 60)
    print(
        "Starting download..."
    )
    print("=" * 60)

    downloaded = 0
    skipped = 0
    failed = 0

    for lat_prefix, lon_prefix in required_tiles:

        result = download_tile(
            lat_prefix,
            lon_prefix,
        )

        if result == "downloaded":
            downloaded += 1

        elif result == "skipped":
            skipped += 1

        else:
            failed += 1

    print()
    print("=" * 60)
    print("DOWNLOAD SUMMARY")
    print("=" * 60)

    print(
        f"Required : {len(required_tiles)}"
    )
    print(
        f"Downloaded: {downloaded}"
    )
    print(
        f"Skipped  : {skipped}"
    )
    print(
        f"Failed   : {failed}"
    )

    print("=" * 60)


if __name__ == "__main__":
    main()