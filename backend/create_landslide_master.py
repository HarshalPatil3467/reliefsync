import json
import math
from pathlib import Path

import numpy as np
import rasterio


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

OUTPUT_FILE = (
    BASE_DIR
    / "app"
    / "data"
    / "district_landslide_master.json"
)


def get_tile_name(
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

    return f"{lat_prefix}_{lon_prefix}"


def get_dem_file(
    latitude: float,
    longitude: float,
):
    tile_name = get_tile_name(
        latitude,
        longitude,
    )

    folder = DEM_DIR / tile_name

    dem_files = list(
        folder.glob("*_DEM.tif")
    )

    if not dem_files:
        return None

    return dem_files[0]


def calculate_slope(
    dem_path: Path,
    latitude: float,
    longitude: float,
):
    try:
        with rasterio.open(
            dem_path
        ) as src:

            row, col = src.index(
                longitude,
                latitude,
            )

            # Adaptive 3x3 window.
            # At tile edges, the window can become
            # 3x2 or 2x3 instead of failing.
            row_start = max(
                0,
                row - 1,
            )

            row_end = min(
                src.height,
                row + 2,
            )

            col_start = max(
                0,
                col - 1,
            )

            col_end = min(
                src.width,
                col + 2,
            )

            window = rasterio.windows.Window(
                col_start,
                row_start,
                col_end - col_start,
                row_end - row_start,
            )

            elevation = src.read(
                1,
                window=window,
            ).astype(
                "float64"
            )

            if elevation.size < 4:
                return None

            nodata = src.nodata

            if nodata is not None:
                elevation[
                    elevation == nodata
                ] = np.nan

            if np.all(
                np.isnan(elevation)
            ):
                return None

            center_row = (
                row - row_start
            )

            center_col = (
                col - col_start
            )

            if (
                center_row < 0
                or center_row >= elevation.shape[0]
                or center_col < 0
                or center_col >= elevation.shape[1]
            ):
                return None

            center = elevation[
                center_row,
                center_col,
            ]

            if np.isnan(center):
                return None

            # Copernicus DEM is geographic.
            # Convert pixel size from degrees to metres.
            pixel_width_deg = abs(
                src.transform.a
            )

            pixel_height_deg = abs(
                src.transform.e
            )

            lat_rad = math.radians(
                latitude
            )

            meters_per_degree_lat = (
                111320.0
            )

            meters_per_degree_lon = (
                111320.0
                * math.cos(lat_rad)
            )

            dx = (
                pixel_width_deg
                * meters_per_degree_lon
            )

            dy = (
                pixel_height_deg
                * meters_per_degree_lat
            )

            if dx <= 0 or dy <= 0:
                return None

            # ----------------------------------------
            # EAST-WEST GRADIENT
            # ----------------------------------------

            if (
                center_col > 0
                and center_col
                < elevation.shape[1] - 1
            ):
                left = elevation[
                    center_row,
                    center_col - 1,
                ]

                right = elevation[
                    center_row,
                    center_col + 1,
                ]

                if (
                    np.isnan(left)
                    or np.isnan(right)
                ):
                    dzdx = 0.0
                else:
                    dzdx = (
                        right - left
                    ) / (
                        2.0 * dx
                    )

            elif (
                center_col
                < elevation.shape[1] - 1
            ):
                right = elevation[
                    center_row,
                    center_col + 1,
                ]

                if np.isnan(right):
                    dzdx = 0.0
                else:
                    dzdx = (
                        right - center
                    ) / dx

            elif center_col > 0:
                left = elevation[
                    center_row,
                    center_col - 1,
                ]

                if np.isnan(left):
                    dzdx = 0.0
                else:
                    dzdx = (
                        center - left
                    ) / dx

            else:
                dzdx = 0.0

            # ----------------------------------------
            # NORTH-SOUTH GRADIENT
            # ----------------------------------------

            if (
                center_row > 0
                and center_row
                < elevation.shape[0] - 1
            ):
                upper = elevation[
                    center_row - 1,
                    center_col,
                ]

                lower = elevation[
                    center_row + 1,
                    center_col,
                ]

                if (
                    np.isnan(upper)
                    or np.isnan(lower)
                ):
                    dzdy = 0.0
                else:
                    dzdy = (
                        lower - upper
                    ) / (
                        2.0 * dy
                    )

            elif (
                center_row
                < elevation.shape[0] - 1
            ):
                lower = elevation[
                    center_row + 1,
                    center_col,
                ]

                if np.isnan(lower):
                    dzdy = 0.0
                else:
                    dzdy = (
                        lower - center
                    ) / dy

            elif center_row > 0:
                upper = elevation[
                    center_row - 1,
                    center_col,
                ]

                if np.isnan(upper):
                    dzdy = 0.0
                else:
                    dzdy = (
                        center - upper
                    ) / dy

            else:
                dzdy = 0.0

            # ----------------------------------------
            # SLOPE
            # ----------------------------------------

            slope_radians = math.atan(
                math.sqrt(
                    dzdx ** 2
                    + dzdy ** 2
                )
            )

            slope_degrees = math.degrees(
                slope_radians
            )

            return round(
                max(
                    0.0,
                    min(
                        slope_degrees,
                        90.0,
                    ),
                ),
                2,
            )

    except Exception as error:
        print(
            f"⚠️ DEM processing error: "
            f"{dem_path}"
        )

        print(error)

        return None


def slope_category(
    slope_degrees,
):
    if slope_degrees is None:
        return "NO_DATA"

    if slope_degrees >= 35:
        return "VERY_STEEP"

    if slope_degrees >= 25:
        return "STEEP"

    if slope_degrees >= 15:
        return "MODERATE"

    if slope_degrees >= 5:
        return "GENTLE"

    return "FLAT"


def main():

    print("=" * 60)
    print(
        "ReliefSync — District Landslide Terrain Master"
    )
    print("=" * 60)

    with open(
        DISTRICT_MASTER_FILE,
        "r",
        encoding="utf-8",
    ) as file:
        districts = json.load(file)

    print(
        f"📍 Districts loaded: "
        f"{len(districts)}"
    )

    output = []

    processed = 0
    no_data = 0
    failed = 0

    for index, district in enumerate(
        districts,
        start=1,
    ):

        district_name = (
            district.get(
                "district"
            )
            or ""
        )

        state_name = (
            district.get(
                "state"
            )
            or ""
        )

        latitude = district.get(
            "latitude"
        )

        longitude = district.get(
            "longitude"
        )

        record = {
            "district": district_name,
            "state": state_name,
            "latitude": latitude,
            "longitude": longitude,
            "hazard": "LANDSLIDE",
            "terrain_source": (
                "Copernicus DEM GLO-30"
            ),
            "terrain_source_type": (
                "DEM-derived slope"
            ),
            "slope_degrees": None,
            "slope_category": "NO_DATA",
            "terrain_status": "NO_DATA",
        }

        if (
            latitude is None
            or longitude is None
        ):
            no_data += 1
            output.append(record)
            continue

        try:
            latitude = float(
                latitude
            )

            longitude = float(
                longitude
            )

        except (
            TypeError,
            ValueError,
        ):
            no_data += 1
            output.append(record)
            continue

        dem_file = get_dem_file(
            latitude,
            longitude,
        )

        if dem_file is None:

            no_data += 1

            print(
                f"[{index}/{len(districts)}] "
                f"NO DEM: "
                f"{district_name}, "
                f"{state_name}"
            )

            output.append(record)
            continue

        slope = calculate_slope(
            dem_file,
            latitude,
            longitude,
        )

        if slope is None:

            failed += 1

            print(
                f"[{index}/{len(districts)}] "
                f"FAILED: "
                f"{district_name}, "
                f"{state_name}"
            )

            output.append(record)
            continue

        record[
            "slope_degrees"
        ] = slope

        record[
            "slope_category"
        ] = slope_category(
            slope
        )

        record[
            "terrain_status"
        ] = "ACTIVE"

        processed += 1

        print(
            f"[{index}/{len(districts)}] "
            f"{district_name}, "
            f"{state_name} → "
            f"{slope}° "
            f"({record['slope_category']})"
        )

        output.append(record)

    with open(
        OUTPUT_FILE,
        "w",
        encoding="utf-8",
    ) as file:

        json.dump(
            output,
            file,
            indent=2,
            ensure_ascii=False,
        )

    print()
    print("=" * 60)
    print(
        "LANDSLIDE TERRAIN SUMMARY"
    )
    print("=" * 60)

    print(
        f"Total districts : "
        f"{len(districts)}"
    )

    print(
        f"Slope calculated: "
        f"{processed}"
    )

    print(
        f"No DEM / no data: "
        f"{no_data}"
    )

    print(
        f"Processing failed: "
        f"{failed}"
    )

    print()
    print(
        f"Output: "
        f"{OUTPUT_FILE}"
    )

    print("=" * 60)


if __name__ == "__main__":
    main()