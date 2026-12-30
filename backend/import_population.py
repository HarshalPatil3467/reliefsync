import json
from pathlib import Path

import geopandas as gpd
import rasterio
from rasterio.mask import mask


BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "app" / "data"

DISTRICT_GEOJSON = DATA_DIR / "india_districts.geojson"
POPULATION_TIF = DATA_DIR / "ind_pop_2025_CN_1km_R2025A_UA_v1.tif"
OUTPUT_JSON = DATA_DIR / "district_population_2025.json"


def main():
    print("Loading district boundaries...")

    districts = gpd.read_file(DISTRICT_GEOJSON)

    print(f"Districts loaded: {len(districts)}")

    if not POPULATION_TIF.exists():
        raise FileNotFoundError(
            f"Population raster not found:\n{POPULATION_TIF}"
        )

    print("Opening WorldPop 2025 raster...")

    with rasterio.open(POPULATION_TIF) as src:

        print(f"Raster CRS: {src.crs}")
        print(f"Raster size: {src.width} x {src.height}")

        # Reproject district boundaries to raster CRS
        districts = districts.to_crs(src.crs)

        results = []

        for index, district in districts.iterrows():

            district_name = str(
                district.get("district", "")
            ).strip()

            state_name = str(
                district.get("state_name", "")
            ).strip()

            district_id = int(
                district.get("id")
                or district.get("objectid")
                or index
            )

            district_code = str(
                district.get("dtcode", "")
            )

            geometry = district.geometry

            try:
                clipped, _ = mask(
                    src,
                    [geometry],
                    crop=True,
                    nodata=0,
                )

                values = clipped[0]

                population = float(
                    values[values > 0].sum()
                )

            except Exception as error:
                print(
                    f"WARNING: {district_name}, "
                    f"{state_name}: {error}"
                )
                population = 0

            results.append({
                "id": district_id,
                "district": district_name,
                "state": state_name,
                "district_code": district_code,
                "population_2025": round(population),
            })

            if (index + 1) % 25 == 0:
                print(
                    f"Processed {index + 1}/{len(districts)}"
                )

    with open(
        OUTPUT_JSON,
        "w",
        encoding="utf-8",
    ) as file:
        json.dump(
            results,
            file,
            indent=2,
            ensure_ascii=False,
        )

    print()
    print("====================================")
    print("Population processing completed")
    print("====================================")
    print(f"Districts: {len(results)}")
    print(f"Output: {OUTPUT_JSON}")

    non_zero = sum(
        1
        for item in results
        if item["population_2025"] > 0
    )

    print(f"Non-zero population districts: {non_zero}")

    print()
    print("Sample:")
    for item in results[:5]:
        print(
            item["district"],
            "|",
            item["state"],
            "|",
            item["population_2025"],
        )


if __name__ == "__main__":
    main()