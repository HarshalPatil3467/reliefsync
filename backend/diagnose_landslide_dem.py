from pathlib import Path

import rasterio


BASE_DIR = Path(__file__).resolve().parent

TESTS = [
    {
        "district": "Mon",
        "latitude": 26.669622,
        "longitude": 94.999717,
        "tile": "N26_E094",
    },
    {
        "district": "Tiruvannamalai",
        "latitude": 12.428619,
        "longitude": 79.00005,
        "tile": "N12_E079",
    },
]


DEM_DIR = (
    BASE_DIR
    / "app"
    / "data"
    / "dem_tiles"
)


for item in TESTS:

    print()
    print("=" * 60)
    print(item["district"])
    print("=" * 60)

    folder = (
        DEM_DIR
        / item["tile"]
    )

    files = list(
        folder.glob("*_DEM.tif")
    )

    if not files:
        print("❌ DEM file not found")
        continue

    dem_file = files[0]

    print(
        f"DEM: {dem_file}"
    )

    with rasterio.open(
        dem_file
    ) as src:

        print(
            f"CRS: {src.crs}"
        )

        print(
            f"Size: {src.width} x {src.height}"
        )

        print(
            f"Bounds: {src.bounds}"
        )

        print(
            f"Resolution: {src.res}"
        )

        print(
            f"NoData: {src.nodata}"
        )

        print(
            f"Point: "
            f"{item['longitude']}, "
            f"{item['latitude']}"
        )

        row, col = src.index(
            item["longitude"],
            item["latitude"],
        )

        print(
            f"Pixel: row={row}, col={col}"
        )

        if (
            row < 0
            or row >= src.height
            or col < 0
            or col >= src.width
        ):
            print(
                "❌ Point is outside DEM raster"
            )
            continue

        value = src.read(
            1,
            window=rasterio.windows.Window(
                col,
                row,
                1,
                1,
            ),
        )

        print(
            f"Center elevation array: "
            f"{value}"
        )

        window = rasterio.windows.Window(
            col - 1,
            row - 1,
            3,
            3,
        )

        values = src.read(
            1,
            window=window,
        )

        print(
            "3x3 elevation shape:",
            values.shape,
        )

        print(
            "3x3 elevation values:"
        )

        print(values)

        valid = values[
            values != src.nodata
        ] if src.nodata is not None else values

        print(
            "Valid values:",
            valid.size,
        )