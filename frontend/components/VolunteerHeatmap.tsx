"use client";

import { useEffect, useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Circle,
  Popup,
  useMap,
} from "react-leaflet";
import type { LatLngBoundsExpression } from "leaflet";
import "leaflet/dist/leaflet.css";

export type VolunteerMapPoint = {
  id: string;
  name: string;
  district?: string;
  state?: string;
  status: string;
  specialization?: string;
  phone?: string;
  location?: { lat?: number; lng?: number };
  lat?: number;
  lng?: number;
};

const DISTRICT_FALLBACK_COORDS: Record<string, [number, number]> = {
  thane: [19.2183, 72.9781],
  mumbai: [18.9387, 72.8353],
  "mumbai suburban": [19.076, 72.8777],
  "mumbai city": [18.9387, 72.8353],
  raigad: [18.5158, 73.1822],
  palghar: [19.6967, 72.7699],
  pune: [18.5204, 73.8567],
  nashik: [19.9975, 73.7898],
};

function resolveCoords(v: VolunteerMapPoint): [number, number] {
  const lat = v.location?.lat ?? v.lat;
  const lng = v.location?.lng ?? v.lng;
  if (typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng)) {
    return [lat, lng];
  }
  const key = (v.district || "thane").trim().toLowerCase();
  return DISTRICT_FALLBACK_COORDS[key] || [19.2183, 72.9781];
}

function statusColor(status: string): string {
  switch ((status || "").toUpperCase()) {
    case "AVAILABLE":
      return "#16a34a"; // green (Active / Standby)
    case "ON_DUTY":
      return "#2563eb"; // blue (On Duty)
    case "INACTIVE":
      return "#64748b"; // slate (Inactive)
    case "PENDING_VERIFICATION":
      return "#f59e0b"; // amber (Pending)
    case "REJECTED":
      return "#dc2626"; // red (Rejected)
    default:
      return "#6366f1";
  }
}

function FitVolunteersBounds({ points }: { points: Array<{ coords: [number, number] }> }) {
  const map = useMap();

  useEffect(() => {
    if (!map || points.length === 0) return;
    if (points.length === 1) {
      map.flyTo(points[0].coords, 10, { duration: 0.4 });
      return;
    }
    const bounds: LatLngBoundsExpression = points.map((p) => p.coords);
    map.fitBounds(bounds, { padding: [35, 35], maxZoom: 11, animate: false });
  }, [map, points]);

  return null;
}

export default function VolunteerHeatmap({
  volunteers,
}: {
  volunteers: VolunteerMapPoint[];
}) {
  const mapped = useMemo(
    () =>
      volunteers.map((v) => ({
        ...v,
        coords: resolveCoords(v),
      })),
    [volunteers]
  );

  // Aggregate density hotspots by area/district
  const hotspots = useMemo(() => {
    const groups: Record<
      string,
      { district: string; count: number; latSum: number; lngSum: number }
    > = {};
    mapped.forEach((v) => {
      const d = (v.district || "Thane").trim();
      if (!groups[d]) groups[d] = { district: d, count: 0, latSum: 0, lngSum: 0 };
      groups[d].count += 1;
      groups[d].latSum += v.coords[0];
      groups[d].lngSum += v.coords[1];
    });
    return Object.values(groups).map((g) => ({
      district: g.district,
      count: g.count,
      center: [g.latSum / g.count, g.lngSum / g.count] as [number, number],
    }));
  }, [mapped]);

  return (
    <div className="relative h-[380px] w-full overflow-hidden rounded-2xl border border-slate-200">
      <MapContainer
        center={[19.2183, 72.9781]}
        zoom={8}
        minZoom={4}
        maxZoom={15}
        preferCanvas={true}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitVolunteersBounds points={mapped} />

        {/* Heat Density Halos per Area */}
        {hotspots.map((h) => (
          <Circle
            key={`heat-${h.district}`}
            center={h.center}
            radius={Math.min(18000, 3500 + h.count * 1800)}
            pathOptions={{
              color: "#f97316",
              fillColor: "#fb923c",
              fillOpacity: Math.min(0.45, 0.14 + h.count * 0.04),
              weight: 1,
            }}
          >
            <Popup>
              <div className="text-xs">
                <div className="font-bold text-slate-900">{h.district} Cluster</div>
                <div className="text-slate-600">{h.count} volunteer(s) in this area</div>
              </div>
            </Popup>
          </Circle>
        ))}

        {/* Individual Volunteer Markers */}
        {mapped.map((v) => {
          const col = statusColor(v.status);
          return (
            <CircleMarker
              key={`vol-pin-${v.id}`}
              center={v.coords}
              radius={7}
              pathOptions={{
                color: "#ffffff",
                weight: 2,
                fillColor: col,
                fillOpacity: 0.95,
              }}
            >
              <Popup>
                <div className="min-w-[170px] text-xs space-y-1">
                  <div className="font-bold text-slate-900">{v.name}</div>
                  <div className="text-slate-500">
                    {v.district}, {v.state}
                  </div>
                  <div className="font-semibold" style={{ color: col }}>
                    Status: {v.status}
                  </div>
                  {v.specialization && (
                    <div className="text-indigo-700 font-semibold">
                      Spec: {v.specialization}
                    </div>
                  )}
                  {v.phone && <div className="font-mono text-slate-600">{v.phone}</div>}
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>

      {/* Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[1000] rounded-xl border border-slate-200 bg-white/95 p-3 shadow-md text-[11px] space-y-1">
        <div className="font-bold text-slate-800 mb-1">Volunteer Density &amp; Status</div>
        <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Active (Available)</div>
        <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> On Duty</div>
        <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Pending KYC</div>
        <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-slate-500" /> Inactive</div>
        <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-red-600" /> Rejected</div>
      </div>
    </div>
  );
}
