"use client";

import { useEffect, useState } from "react";
import { Shell } from "../../../components/Shell";
import {
  AlertTriangle,
  MapPin,
  ShieldAlert,
  Compass,
  Phone,
  CheckCircle2,
  Clock,
  HeartHandshake,
  Send,
  Navigation,
  ShieldCheck,
  ExternalLink,
  LifeBuoy,
  BedDouble,
  Activity,
  Layers,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";

type PerimeterStatus = {
  inside_danger_zone: boolean;
  distance_to_nearest_hazard_km?: number;
  active_alert?: {
    title: string;
    message: string;
    hazard_type: string;
    score: number;
    radius_km: number;
  };
  nearest_shelter?: {
    id: string;
    name: string;
    capacity: number;
    occupancy: number;
    available_beds: number;
    location: { lat?: number; lng?: number; address: string };
    contact_phone?: string;
  };
  distance_to_nearest_shelter_km?: number;
};

type CitizenRequest = {
  id: string;
  category: string;
  severity: string;
  status: string;
  people_affected: number;
  created_at: string;
  assigned_volunteer_name?: string;
  location?: { address?: string };
};

export default function CitizenDashboard() {
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 19.2183,
    lng: 72.9781,
  });
  const [locating, setLocating] = useState(false);
  const [perimeter, setPerimeter] = useState<PerimeterStatus | null>(null);
  const [myRequests, setMyRequests] = useState<CitizenRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // SOS Form Modal
  const [showSOSModal, setShowSOSModal] = useState(false);
  const [citizenName, setCitizenName] = useState("Rahul Patil");
  const [phone, setPhone] = useState("+91 76668 24525");
  const [category, setCategory] = useState("Rescue");
  const [severity, setSeverity] = useState("CRITICAL");
  const [people, setPeople] = useState(3);
  const [address, setAddress] = useState("Wagle Estate, Ground Floor, Thane West");
  const [notes, setNotes] = useState("Water level reached 3 feet. Family trapped.");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const u = localStorage.getItem("reliefsync_user");
        if (u) {
          const parsed = JSON.parse(u);
          if (parsed.name) setCitizenName(parsed.name);
          if (parsed.phone) setPhone(parsed.phone);
        }
      } catch (e) {}
    }
  }, []);

  function detectLocation() {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const newCoords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setCoords(newCoords);
        setLocating(false);
        checkPerimeter(newCoords.lat, newCoords.lng);
      },
      (err) => {
        console.warn("Geolocation fallback to Thane:", err.message);
        setLocating(false);
        checkPerimeter(19.2183, 72.9781);
      },
      { timeout: 8000 }
    );
  }

  async function checkPerimeter(lat: number, lng: number) {
    try {
      const res = await fetch(`/api/alerts/check-perimeter?lat=${lat}&lng=${lng}`);
      if (res.ok) {
        const json = await res.json();
        setPerimeter(json);
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function loadMyRequests() {
    try {
      const res = await fetch("/api/emergency-requests");
      if (res.ok) {
        const json = await res.json();
        const items = json.items || json.data || [];
        setMyRequests(items);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    checkPerimeter(coords.lat, coords.lng);
    loadMyRequests();
  }, []);

  async function handleSOSSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/emergency-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          citizen_name: citizenName,
          phone,
          category,
          severity,
          people_affected: Number(people),
          location: { lat: coords.lat, lng: coords.lng, address },
          district: "Thane",
          notes,
        }),
      });
      if (!res.ok) throw new Error("Failed to transmit SOS");
      setShowSOSModal(false);
      loadMyRequests();
      alert("Emergency SOS Transmitted! Dispatchers and nearby emergency teams have been alerted.");
    } catch (err: any) {
      alert(err.message || "Failed to submit request");
    } finally {
      setSubmitting(false);
    }
  }

  const nearestShelterLat = perimeter?.nearest_shelter?.location?.lat || 19.2183;
  const nearestShelterLng = perimeter?.nearest_shelter?.location?.lng || 72.9781;
  const googleMapsRouteUrl = `https://www.google.com/maps/dir/?api=1&destination=${nearestShelterLat},${nearestShelterLng}`;

  return (
    <Shell
      title="Citizen Safety & Emergency Portal"
      subtitle="Hyper-local 5 km early warning, rapid SOS distress trigger, and direct navigation to safe verified shelters."
    >
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* GPS LIVE TELEMETRY BAR */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-white border border-slate-200/80 shadow-xs text-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-orange-50 border border-orange-200/80 text-orange-600 flex items-center justify-center shrink-0">
              <MapPin size={17} />
            </div>
            <div>
              <span className="text-slate-400 font-medium text-[11px] block">
                Current Location
              </span>
              <div className="font-semibold text-slate-800 text-xs">
                {coords.lat.toFixed(4)}° N, {coords.lng.toFixed(4)}° E · Thane Sector
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={detectLocation}
              disabled={locating}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 flex items-center gap-1.5 transition text-xs cursor-pointer"
            >
              <Compass size={13} className={locating ? "animate-spin text-orange-600" : ""} />
              {locating ? "Acquiring GPS..." : "Re-pin Location"}
            </button>

            <button
              onClick={() => setShowSOSModal(true)}
              className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold flex items-center gap-1.5 transition shadow-xs text-xs cursor-pointer"
            >
              <AlertTriangle size={13} />
              Dispatch SOS
            </button>
          </div>
        </div>

        {/* 5 KM CRITICAL GEOFENCE WARNING BANNER */}
        {perimeter?.inside_danger_zone ? (
          <div className="rounded-xl border border-red-200/90 bg-red-50/60 p-5 shadow-xs text-red-950">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-lg bg-red-600 text-white shrink-0 flex items-center justify-center shadow-xs">
                <AlertTriangle size={20} strokeWidth={2} />
              </div>

              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 text-[11px] font-bold tracking-wide uppercase border border-red-200">
                    Critical Hazard Zone
                  </span>
                  <span className="text-xs font-semibold text-red-700">
                    5.0 km Threat Geofence Active
                  </span>
                </div>

                <h3 className="text-base font-bold text-red-950 tracking-tight">
                  You are inside an Active 5 km Disaster Hazard Perimeter!
                </h3>

                <p className="text-xs text-red-900/80 leading-relaxed max-w-3xl">
                  {perimeter.active_alert?.message ||
                    "Ulhas River water levels have surged past danger levels (18.2m) combined with severe monsoon precipitation. Low-lying Thane sectors are advised to evacuate immediately."}
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={() => setShowSOSModal(true)}
                    className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                  >
                    <Send size={13} />
                    Trigger Emergency SOS (Call for Rescue)
                  </button>

                  <a
                    href={googleMapsRouteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-lg bg-white border border-red-200 text-red-900 text-xs font-semibold hover:bg-red-50 flex items-center gap-1.5 transition"
                  >
                    <Navigation size={13} className="text-red-600" />
                    Navigate to Shelter ({perimeter.distance_to_nearest_shelter_km || 1.8} km)
                  </a>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-4 flex items-center gap-3 text-xs text-emerald-900 shadow-2xs">
            <ShieldCheck size={20} className="text-emerald-700 shrink-0" />
            <div>
              <span className="font-semibold">Safe Perimeter:</span> No high-risk hazard zones currently intersect your immediate coordinates.
            </div>
          </div>
        )}

        {/* NEAREST SAFE SHELTER CARD */}
        {perimeter?.nearest_shelter && (
          <div className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200/80">
                  Recommended Safe Shelter
                </span>
                <h3 className="font-bold text-slate-900 text-base mt-2">
                  {perimeter.nearest_shelter.name}
                </h3>
                <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                  <MapPin size={13} className="text-slate-400" />
                  <span>{perimeter.nearest_shelter.location?.address}</span>
                </div>
              </div>

              <div className="text-right">
                <div className="text-2xl font-bold text-emerald-700 tabular-nums">
                  {perimeter.distance_to_nearest_shelter_km} km
                </div>
                <div className="text-xs text-slate-400">Distance from current GPS</div>
              </div>
            </div>

            <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-100 grid grid-cols-3 gap-3 text-center text-xs">
              <div>
                <div className="text-xs text-slate-500 font-medium">Available Beds</div>
                <div className="text-xl font-bold text-emerald-700 tabular-nums mt-1">
                  {perimeter.nearest_shelter.available_beds}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 font-medium">Total Capacity</div>
                <div className="text-xl font-bold text-slate-800 tabular-nums mt-1">
                  {perimeter.nearest_shelter.capacity}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 font-medium">Safety Status</div>
                <div className="text-xs font-semibold text-emerald-600 mt-1.5">Outside Red Zone</div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
              {perimeter.nearest_shelter.contact_phone && (
                <a
                  href={`tel:${perimeter.nearest_shelter.contact_phone}`}
                  className="text-xs font-medium text-slate-600 flex items-center gap-1.5 hover:text-slate-900 hover:underline"
                >
                  <Phone size={13} className="text-emerald-600" /> Call Shelter: {perimeter.nearest_shelter.contact_phone}
                </a>
              )}

              <a
                href={googleMapsRouteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition ml-auto shadow-xs"
              >
                <Navigation size={13} />
                Get Directions (Google Maps)
              </a>
            </div>
          </div>
        )}

        {/* MY RECENT EMERGENCY REQUESTS */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="font-bold text-sm text-slate-900">
                My Active Emergency Requests
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Live response state machine and rescue tracking</p>
            </div>
            <button
              onClick={() => setShowSOSModal(true)}
              className="px-3.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 flex items-center gap-1.5 transition shadow-xs cursor-pointer"
            >
              + Raise New SOS
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {myRequests.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No active SOS requests logged. Click &quot;+ Raise New SOS&quot; if you need emergency assistance.
              </div>
            ) : (
              myRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-xl border border-slate-100 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">{req.category} Assistance</span>
                      <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-[10px] font-bold uppercase border border-red-200/60">
                        {req.severity}
                      </span>
                    </div>
                    <div className="text-slate-500 mt-1 text-xs">
                      {req.people_affected} people reported ·{" "}
                      {req.assigned_volunteer_name
                        ? `Assigned to: ${req.assigned_volunteer_name}`
                        : "Awaiting responder assignment"}
                    </div>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium border ${
                      req.status === "RESOLVED"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : req.status === "IN_PROGRESS"
                        ? "bg-blue-50 text-blue-700 border-blue-200"
                        : "bg-amber-50 text-amber-700 border-amber-200"
                    }`}
                  >
                    {req.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* SOS MODAL */}
        {showSOSModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
            <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-2xl border-2 border-red-600 my-6">
              <div className="flex items-center justify-between border-b pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-red-600 animate-ping" />
                  <h3 className="font-black text-sm uppercase text-red-900">Transmit Immediate SOS</h3>
                </div>
                <button
                  onClick={() => setShowSOSModal(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSOSSubmit} className="mt-4 space-y-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Your Full Name</label>
                  <input
                    type="text"
                    required
                    value={citizenName}
                    onChange={(e) => setCitizenName(e.target.value)}
                    className="w-full rounded-md border border-slate-300 p-2 text-xs font-semibold focus:border-red-500 focus:outline-hidden"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Phone Number</label>
                    <input
                      type="text"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-md border border-slate-300 p-2 text-xs focus:border-red-500 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">People Trapped / Affected</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={people}
                      onChange={(e) => setPeople(Number(e.target.value))}
                      className="w-full rounded-md border border-slate-300 p-2 text-xs font-bold font-mono focus:border-red-500 focus:outline-hidden"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Emergency Type</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full rounded-md border border-slate-300 p-2 text-xs bg-white font-semibold focus:border-red-500 focus:outline-hidden"
                    >
                      <option value="Rescue">Swift Boat Rescue</option>
                      <option value="Medical">Medical / First Aid</option>
                      <option value="Food & Water">Food & Drinking Water</option>
                      <option value="Shelter">Evacuation Refuge</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Threat Severity</label>
                    <select
                      value={severity}
                      onChange={(e) => setSeverity(e.target.value)}
                      className="w-full rounded-md border border-slate-300 p-2 text-xs bg-white font-black text-red-600 focus:border-red-500 focus:outline-hidden"
                    >
                      <option value="CRITICAL">CRITICAL</option>
                      <option value="HIGH">HIGH</option>
                      <option value="MEDIUM">MEDIUM</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Exact Street Address / Landmark</label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full rounded-md border border-slate-300 p-2 text-xs focus:border-red-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Urgent Notes</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-md border border-slate-300 p-2 text-xs focus:border-red-500 focus:outline-hidden"
                  />
                </div>

                <div className="mt-4 flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowSOSModal(false)}
                    className="rounded-md border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-md bg-red-600 px-5 py-2 font-black text-white hover:bg-red-700 shadow-xs"
                  >
                    {submitting ? "Transmitting..." : "DISPATCH SOS NOW"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}
