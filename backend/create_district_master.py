import json
from pathlib import Path

from shapely.geometry import shape
from pyproj import CRS, Transformer


BASE_DIR = Path(__file__).resolve().parent

INPUT_FILE = (
    BASE_DIR
    / "app"
    / "data"
    / "india_districts.geojson"
)

OUTPUT_FILE = (
    BASE_DIR
    / "app"
    / "data"
    / "districts_master.json"
)


print("=" * 60)
print("ReliefSync - District Master Generator")
print("=" * 60)


# ---------------------------------------------------------
# SOURCE CRS
# ---------------------------------------------------------
#
# NWIC / Survey of India administrative boundary data
# uses WGS84 Lambert Conformal Conic.
#
# Parameters:
# Central Meridian     = 80
# Latitude of Origin   = 24
# Standard Parallel 1  = 12.4729444
# Standard Parallel 2  = 35.17280555
# False Easting        = 4000000 m
# False Northing       = 4000000 m
#
# We convert this projected CRS -> WGS84 (EPSG:4326)
# before sending coordinates to Open-Meteo.
#

SOURCE_CRS = CRS.from_proj4(
    "+proj=lcc "
    "+lat_1=12.4729444 "
    "+lat_2=35.17280555 "
    "+lat_0=24 "
    "+lon_0=80 "
    "+x_0=4000000 "
    "+y_0=4000000 "
    "+datum=WGS84 "
    "+units=m "
    "+no_defs"
)

WGS84 = CRS.from_epsg(4326)

TRANSFORMER = Transformer.from_crs(
    SOURCE_CRS,
    WGS84,
    always_xy=True,
)


print()
print("Reading:")
print(INPUT_FILE)


with open(
    INPUT_FILE,
    "r",
    encoding="utf-8",
) as file:

    geojson = json.load(file)


features = geojson.get(
    "features",
    []
)


print()
print(
    f"Total districts found: {len(features)}"
)


districts = []


for index, feature in enumerate(
    features,
    start=1,
):

    properties = feature.get(
        "properties",
        {}
    )

    geometry = feature.get(
        "geometry"
    )

    if not geometry:
        continue

    try:

        polygon = shape(
            geometry
        )

        # Representative point is safer than centroid
        # for irregular / multipart districts.
        point = polygon.representative_point()

        source_x = point.x
        source_y = point.y

        longitude, latitude = (
            TRANSFORMER.transform(
                source_x,
                source_y,
            )
        )

        latitude = round(
            latitude,
            6
        )

        longitude = round(
            longitude,
            6
        )

    except Exception as error:

        print(
            f"Skipping geometry for "
            f"{properties.get('district')}: "
            f"{error}"
        )

        continue


    district = {

        "id": properties.get(
            "id"
        ),

        "objectid": properties.get(
            "objectid"
        ),

        "district": properties.get(
            "district",
            ""
        ),

        "state": properties.get(
            "state_name",
            ""
        ),

        "state_code": properties.get(
            "stcode",
            ""
        ),

        "district_code": properties.get(
            "dtcode",
            ""
        ),

        "latitude": latitude,

        "longitude": longitude,
    }


    districts.append(
        district
    )


print()
print(
    f"Districts successfully processed: "
    f"{len(districts)}"
)


with open(
    OUTPUT_FILE,
    "w",
    encoding="utf-8",
) as file:

    json.dump(
        districts,
        file,
        ensure_ascii=False,
        indent=2,
    )


print()
print("Created:")
print(OUTPUT_FILE)


# ---------------------------------------------------------
# VALIDATION
# ---------------------------------------------------------

print()
print("Sample coordinates:")

for district in districts[:5]:

    print(
        f"{district['district']}, "
        f"{district['state']} -> "
        f"{district['latitude']}, "
        f"{district['longitude']}"
    )


print()
print("=" * 60)
print("DONE")
print("=" * 60)