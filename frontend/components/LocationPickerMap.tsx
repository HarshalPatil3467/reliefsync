"use client";

import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Circle,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

type LocationPickerMapProps = {
  lat: number;
  lng: number;
  onSelectLocation: (lat: number, lng: number) => void;
};

function MapClickHandler({
  onSelectLocation,
}: {
  onSelectLocation: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onSelectLocation(
        Number(e.latlng.lat.toFixed(5)),
        Number(e.latlng.lng.toFixed(5))
      );
    },
  });
  return null;
}

function MapRecenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();

  useEffect(() => {
    if (!map || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    map.flyTo([lat, lng], Math.max(map.getZoom(), 9), { duration: 0.5 });
  }, [map, lat, lng]);

  return null;
}

export default function LocationPickerMap({
  lat,
  lng,
  onSelectLocation,
}: LocationPickerMapProps) {
  const safeLat = Number.isFinite(lat) ? lat : 19.2183;
  const safeLng = Number.isFinite(lng) ? lng : 72.9781;

  return (
    <div className="relative h-56 w-full overflow-hidden rounded-xl border border-slate-300">
      <MapContainer
        center={[safeLat, safeLng]}
        zoom={8}
        minZoom={4}
        maxZoom={16}
        scrollWheelZoom={true}
        className="h-full w-full cursor-crosshair"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapClickHandler onSelectLocation={onSelectLocation} />
        <MapRecenter lat={safeLat} lng={safeLng} />

        {/* 5 km impact/SMS radius preview */}
        <Circle
          center={[safeLat, safeLng]}
          radius={5000}
          pathOptions={{
            color: "#dc2626",
            fillColor: "#ef4444",
            fillOpacity: 0.15,
            weight: 1.5,
            dashArray: "5, 6",
          }}
        />

        {/* Selected incident pin */}
        <CircleMarker
          center={[safeLat, safeLng]}
          radius={8}
          pathOptions={{
            color: "#ffffff",
            weight: 2.5,
            fillColor: "#dc2626",
            fillOpacity: 1,
          }}
        />
      </MapContainer>

      <div className="pointer-events-none absolute left-2.5 top-2.5 z-[1000] rounded-lg bg-white/95 px-2.5 py-1 text-[10px] font-bold text-slate-700 shadow border border-slate-200">
        Click anywhere on map to pin exact disaster location (5 km zone shown)
      </div>
    </div>
  );
}
