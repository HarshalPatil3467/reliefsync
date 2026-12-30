"use client";

import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Circle,
  Popup,
  useMap,
} from "react-leaflet";
import type { LatLngBoundsExpression } from "leaflet";
import L from "leaflet";
import { useEffect, useMemo, useRef } from "react";

import "leaflet/dist/leaflet.css";

type Risk = "EXTREME" | "HIGH" | "MEDIUM" | "LOW";

type Region = {
  id: string;
  name: string;
  state: string;
  risk: Risk;
  score: number;
  rainfall: number;
  lat: number;
  lng: number;
  population: number;
  river?: number | null;
  river_status?: string | null;
  dominant_hazard?: string | null;
  dominant_hazard_key?: string | null;
  explanation?: string | null;
};

type DeclaredDisaster = {
  id: string;
  name: string;
  type: string;
  severity: string;
  status: string;
  district: string;
  state: string;
  location?: { lat: number; lng: number };
  description?: string;
};

type RiskMapProps = {
  regions: Region[];
  selectedId?: string | null;
  onSelect?: (region: Region) => void;
  declaredDisasters?: DeclaredDisaster[];
  isMaximized?: boolean;
};

function MapResizeSync({ isMaximized }: { isMaximized?: boolean }) {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => {
      map.invalidateSize();
    }, 150);
    return () => clearTimeout(t);
  }, [isMaximized, map]);
  return null;
}

const LEAFLET_MAP_MODULE_KEY = `leaflet-map-${Date.now()}`;

function riskColor(risk: Risk) {
  switch (risk) {
    case "EXTREME":
      return "#991b1b";
    case "HIGH":
      return "#dc2626";
    case "MEDIUM":
      return "#f59e0b";
    case "LOW":
    default:
      return "#16a34a";
  }
}

const INDIA_BOUNDS: LatLngBoundsExpression = [
  [6.0, 68.0],
  [37.5, 98.5],
];

function IndiaViewport({
  regions,
  selectedId,
}: {
  regions: Region[];
  selectedId?: string | null;
}) {
  const map = useMap();
  const firstRender = useRef(true);

  useEffect(() => {
    if (!map) return;

    // Always start with an India-wide viewport instead of
    // Leaflet's default world view.
    map.fitBounds(INDIA_BOUNDS, {
      padding: [20, 20],
      animate: false,
    });
  }, [map]);

  useEffect(() => {
    if (!map || !selectedId) return;

    // The first selected district is automatically created by
    // the page after API loading. Do not zoom the map to that
    // district immediately; keep the India-wide view.
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }

    const selected = regions.find(
      (region) => String(region.id) === String(selectedId)
    );

    if (!selected) return;

    if (
      !Number.isFinite(selected.lat) ||
      !Number.isFinite(selected.lng)
    ) {
      return;
    }

    map.flyTo(
      [selected.lat, selected.lng],
      7,
      {
        duration: 0.8,
      }
    );
  }, [map, selectedId, regions]);

  return null;
}

export default function RiskMap({
  regions,
  selectedId,
  onSelect,
  declaredDisasters = [],
  isMaximized = false,
}: RiskMapProps) {
  const validRegions = useMemo(
    () =>
      regions.filter(
        (region) =>
          Number.isFinite(region.lat) &&
          Number.isFinite(region.lng)
      ),
    [regions]
  );

  const validDisasters = useMemo(
    () =>
      declaredDisasters.filter(
        (d) =>
          d.status === "ACTIVE" &&
          d.location &&
          Number.isFinite(Number(d.location.lat)) &&
          Number.isFinite(Number(d.location.lng))
      ),
    [declaredDisasters]
  );

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 ${isMaximized ? "h-full min-h-[82vh]" : "h-[500px]"}`}>
      <MapContainer
        key={LEAFLET_MAP_MODULE_KEY}
        center={[22.5, 79.0]}
        zoom={5}
        minZoom={4}
        maxZoom={12}
        preferCanvas={true}
        scrollWheelZoom={true}
        className="h-full w-full"
        zoomControl={true}
        attributionControl={true}
      >
        <MapResizeSync isMaximized={isMaximized} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <IndiaViewport
          regions={validRegions}
          selectedId={selectedId}
        />

        {validRegions.map((region) => {
          const isSelected =
            String(region.id) === String(selectedId);

          return (
            <CircleMarker
              key={region.id}
              center={[region.lat, region.lng]}
              radius={isSelected ? 10 : 6}
              pathOptions={{
                color: "#ffffff",
                weight: isSelected ? 3 : 1.5,
                fillColor: riskColor(region.risk),
                fillOpacity: isSelected ? 0.95 : 0.78,
              }}
              eventHandlers={{
                click: () => {
                  onSelect?.(region);
                },
              }}
            >
              <Popup>
                <div className="min-w-[180px]">
                  <div className="font-bold text-sm">
                    {region.name}
                  </div>

                  <div className="text-xs text-slate-500">
                    {region.state}
                  </div>

                  {region.dominant_hazard && (
                    <div className="mt-2 inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                      <span>⚠️</span> {region.dominant_hazard}
                    </div>
                  )}

                  <div className="mt-2 flex justify-between text-xs">
                    <span>Threat Level</span>
                    <strong style={{ color: riskColor(region.risk) }}>
                      {region.risk}
                    </strong>
                  </div>

                  <div className="flex justify-between text-xs">
                    <span>Composite Score</span>
                    <strong>
                      {region.score}/100
                    </strong>
                  </div>

                  <div className="flex justify-between text-xs">
                    <span>24h Rainfall</span>
                    <strong>
                      {Number(region.rainfall || 0).toFixed(1)} mm
                    </strong>
                  </div>

                  {region.explanation && (
                    <div className="mt-2 border-t border-slate-100 pt-1 text-[10px] leading-snug text-slate-600 line-clamp-2">
                      {region.explanation}
                    </div>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          );
        })}

        {/* 5 km AI Hazard Alert Geofence Perimeter Circles */}
        {validRegions
          .filter((region) => region.score >= 70 || region.risk === "HIGH" || region.risk === "EXTREME")
          .map((region) => (
            <Circle
              key={`5km-geofence-${region.id}`}
              center={[region.lat, region.lng]}
              radius={5000}
              pathOptions={{
                color: "#dc2626",
                fillColor: "#ef4444",
                fillOpacity: 0.22,
                weight: 1.8,
                dashArray: "6, 8",
              }}
            >
              <Popup>
                <div className="min-w-[220px] text-xs">
                  <div className="flex items-center gap-1.5 font-black text-red-700 uppercase tracking-wider text-[11px]">
                    <span className="h-2 w-2 rounded-full bg-red-600 animate-ping shrink-0" />
                    5 km Danger Perimeter
                  </div>
                  <div className="font-bold text-slate-900 mt-1 text-sm">
                    {region.name}, {region.state}
                  </div>
                  {region.dominant_hazard && (
                    <div className="mt-1 font-semibold text-red-700 text-xs">
                      Threat: {region.dominant_hazard}
                    </div>
                  )}
                  <div className="mt-0.5 text-red-600 font-bold">
                    Multi-Hazard Score: {region.score}/100
                  </div>
                  {region.explanation ? (
                    <div className="mt-2 p-2 bg-red-50 rounded-lg border border-red-200 text-red-900 text-[11px] leading-relaxed">
                      <b>Scientific Telemetry:</b> {region.explanation}
                    </div>
                  ) : (
                    <div className="mt-2 p-2 bg-red-50 rounded-lg border border-red-200 text-red-800 text-[11px] leading-relaxed">
                      <b>Evacuation Protocol:</b> High risk threat detected. Citizens within 5.0 km radius advised to move to nearest verified shelter outside perimeter.
                    </div>
                  )}
                </div>
              </Popup>
            </Circle>
          ))}

        {/* Custom Declared Disaster Events Overlay (works for any location outside the 733-district grid) */}
        {validDisasters.map((d) => {
          const dLat = Number(d.location!.lat);
          const dLng = Number(d.location!.lng);
          return (
            <CircleMarker
              key={`declared-disaster-${d.id}`}
              center={[dLat, dLng]}
              radius={9}
              pathOptions={{
                color: "#ffffff",
                weight: 2.5,
                fillColor: "#7e22ce",
                fillOpacity: 0.95,
              }}
            >
              <Popup>
                <div className="min-w-[200px] text-xs">
                  <div className="inline-flex items-center gap-1 rounded bg-purple-700 px-2 py-0.5 text-[10px] font-extrabold text-white uppercase">
                    Declared Incident ({d.severity})
                  </div>
                  <div className="font-bold text-slate-900 mt-1.5 text-sm">
                    {d.name}
                  </div>
                  <div className="text-slate-500 text-[11px]">
                    {d.district}, {d.state} ({dLat.toFixed(3)}, {dLng.toFixed(3)})
                  </div>
                  <div className="mt-1 text-[11px] font-semibold text-purple-800">
                    Hazard: {d.type} · Status: {d.status}
                  </div>
                  {d.description && (
                    <div className="mt-1.5 border-t border-slate-100 pt-1 text-[11px] text-slate-600 leading-snug">
                      {d.description}
                    </div>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>

      {/* Map title */}
      <div className="pointer-events-none absolute left-3 top-3 z-[1000] rounded-xl border border-slate-200 bg-white/95 px-4 py-3 shadow-lg">
        <div className="font-bold text-sm">
          India AI Risk Map
        </div>
        <div className="text-[11px] text-slate-500">
          Live district risk intelligence
        </div>
      </div>

      {/* Data badge */}
      <div className="pointer-events-none absolute right-3 top-3 z-[1000] rounded-xl border border-slate-200 bg-white/95 px-4 py-3 shadow-lg">
        <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-700">
          <span className="h-2 w-2 rounded-full bg-green-500" />
          OpenStreetMap · Live AI Data
        </div>
      </div>

      {/* Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[1000] rounded-xl border border-slate-200 bg-white/95 p-4 shadow-lg">
        <div className="mb-2 text-xs font-bold">
          AI Risk Zones
        </div>

        <div className="space-y-1.5 text-[11px] text-slate-600">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
            70–100 High Risk
          </div>

          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
            40–69 Medium Risk
          </div>

          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-green-600" />
            0–39 Low Risk
          </div>

          <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
            <span className="h-2.5 w-2.5 rounded-full bg-purple-700" />
            Declared Incident Pin
          </div>
        </div>
      </div>
    </div>
  );
}
