import json


with open(
    "app/data/district_landslide_master.json",
    "r",
    encoding="utf-8",
) as file:
    districts = json.load(file)


print("=" * 60)
print("LANDSLIDE TERRAIN — MISSING / FAILED")
print("=" * 60)

count = 0

for district in districts:

    if (
        district.get("terrain_status") == "NO_DATA"
        or district.get("slope_degrees") is None
    ):
        print(
            f"{district.get('district')} | "
            f"{district.get('state')} | "
            f"{district.get('latitude')}, "
            f"{district.get('longitude')} | "
            f"status={district.get('terrain_status')}"
        )

        count += 1


print("=" * 60)
print(f"Total missing/failed: {count}")
print("=" * 60)