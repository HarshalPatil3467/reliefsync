"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Shell } from "../../../components/Shell";

const LocationPickerMap = dynamic(() => import("../../../components/LocationPickerMap"), {
  ssr: false,
  loading: () => <div className="h-44 w-full rounded-xl bg-slate-100 animate-pulse" />,
});
import {
  ShieldAlert,
  Users,
  BedDouble,
  Plus,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Phone,
  MapPin,
  Package,
  Activity,
  ArrowUpRight,
  TrendingUp,
  Navigation,
} from "lucide-react";

type Shelter = {
  id: string;
  name: string;
  district: string;
  state: string;
  location: {
    lat: number;
    lng: number;
    address: string;
  };
  capacity: number;
  occupancy: number;
  available_beds: number;
  supplies: {
    food: number;
    water: number;
    medicine: number;
    blankets: number;
  };
  status: "OPEN" | "FULL" | "EVACUATING" | "CLOSED";
  priority_score: number;
  contact_person?: string;
  contact_phone?: string;
  active_disaster_id?: string | null;
  active_disaster_name?: string | null;
};

export default function SheltersPage() {
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>("ALL");

  // User Role Detection (Strict Citizen Visibility)
  const [currentUser, setCurrentUser] = useState<any>(null);
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const u = localStorage.getItem("reliefsync_user");
        if (u) setCurrentUser(JSON.parse(u));
      } catch (e) { }
    }
  }, []);
  const isCitizen = currentUser?.role === "citizen";
  const isSuperAdmin = currentUser?.role === "super_admin" || currentUser?.role === "admin";
  const isIncidentOfficer = currentUser?.role === "incident_officer";
  const isShelterManager = currentUser?.role === "shelter_manager";
  const isVolunteer = currentUser?.role === "volunteer";
  const isInventoryManager = currentUser?.role === "inventory_manager";
  const canOperateShelters = !isCitizen && !isSuperAdmin && !isVolunteer && !isInventoryManager && !isIncidentOfficer;

  const [assignedDisaster, setAssignedDisaster] = useState<any>(null);
  const [officerRadiusKm, setOfficerRadiusKm] = useState<number>(50); // 0 = All India

  // Shelter-to-Shelter Peer Help Modal State
  const [peerHelpTarget, setPeerHelpTarget] = useState<Shelter | null>(null);
  const [peerHelpType, setPeerHelpType] = useState("Supplies");
  const [peerHelpQty, setPeerHelpQty] = useState(25);
  const [peerHelpDetails, setPeerHelpDetails] = useState("");
  const [sendingPeerHelp, setSendingPeerHelp] = useState(false);

  const myShelter = isShelterManager
    ? shelters.find((s) => s.id === (currentUser?.shelter_id || "s1")) || shelters[0] || null
    : null;

  function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  // New shelter form state
  const [newName, setNewName] = useState("");
  const [newDistrict, setNewDistrict] = useState("Thane");
  const [newAddress, setNewAddress] = useState("");
  const [newCapacity, setNewCapacity] = useState(200);
  const [newContactPerson, setNewContactPerson] = useState("");
  const [newContactPhone, setNewContactPhone] = useState("");
  const [newLat, setNewLat] = useState(19.2183);
  const [newLng, setNewLng] = useState(72.9781);

  async function loadShelters() {
    setLoading(true);
    setError("");
    try {
      const [res, disRes] = await Promise.all([
        fetch("/api/shelters"),
        fetch("/api/disasters").catch(() => null),
      ]);
      if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch shelters`);
      const data = await res.json();
      setShelters(data.items || data.data || []);

      if (disRes && disRes.ok && typeof window !== "undefined") {
        const dJson = await disRes.json();
        const allDis = dJson.items || dJson.data || [];
        let u: any = null;
        try {
          const raw = localStorage.getItem("reliefsync_user");
          if (raw) u = JSON.parse(raw);
        } catch { }
        if (u?.role === "incident_officer") {
          const mine =
            allDis.find((d: any) => d.assigned_officer_id === u.id && d.status !== "TERMINATED") ||
            allDis.find((d: any) => d.assigned_officer_id === u.id) ||
            null;
          setAssignedDisaster(mine);
          if (mine) {
            if (mine.district) setNewDistrict(mine.district);
            if (mine.location?.lat && mine.location?.lng) {
              setNewLat(Number(mine.location.lat));
              setNewLng(Number(mine.location.lng));
            }
          }
        }
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to load shelter records");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadShelters();
  }, []);

  async function adjustOccupancy(shelterId: string, change: number) {
    setUpdatingId(shelterId);
    try {
      const res = await fetch(`/api/shelters/${shelterId}/occupancy`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ occupancy_change: change }),
      });
      if (!res.ok) throw new Error("Failed to update occupancy");
      const result = await res.json();
      setShelters((prev) =>
        prev.map((s) =>
          s.id === shelterId
            ? {
              ...s,
              occupancy: result.occupancy,
              available_beds: result.available_beds,
              status: result.status,
            }
            : s
        )
      );
    } catch (err: any) {
      alert(err.message || "Could not update occupancy");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleCreateShelter(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;

    try {
      const res = await fetch("/api/shelters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          district: newDistrict,
          location: { lat: newLat, lng: newLng, address: newAddress || `${newDistrict} District` },
          capacity: Number(newCapacity),
          occupancy: 0,
          supplies: { food: 80, water: 80, medicine: 80, blankets: 80 },
          contact_person: newContactPerson || "Relief Officer",
          contact_phone: newContactPhone || "+91 93200 05645",
        }),
      });
      if (!res.ok) throw new Error("Failed to create shelter");
      setShowAddModal(false);
      setNewName("");
      setNewAddress("");
      loadShelters();
    } catch (err: any) {
      alert(err.message || "Failed to add shelter");
    }
  }

  const geoRefLat = isIncidentOfficer
    ? assignedDisaster?.location?.lat
    : isShelterManager
      ? myShelter?.location?.lat
      : undefined;
  const geoRefLng = isIncidentOfficer
    ? assignedDisaster?.location?.lng
    : isShelterManager
      ? myShelter?.location?.lng
      : undefined;
  const geoRefDistrict = isIncidentOfficer
    ? assignedDisaster?.district
    : isShelterManager
      ? myShelter?.district
      : undefined;

  const sheltersWithDistance = shelters.map((s) => {
    let distKm: number | null = null;
    if (
      (isIncidentOfficer || isShelterManager) &&
      geoRefLat !== undefined &&
      geoRefLng !== undefined &&
      s.location?.lat !== undefined &&
      s.location?.lng !== undefined
    ) {
      distKm = Number(
        haversineKm(
          Number(geoRefLat),
          Number(geoRefLng),
          Number(s.location.lat),
          Number(s.location.lng)
        ).toFixed(1)
      );
    }
    return { ...s, distance_km: distKm };
  });

  const geoScopedShelters = sheltersWithDistance.filter((s) => {
    // Shelter Manager's own shelter is managed on /dashboard/shelter; Shelter Network shows only OTHER nearby shelters
    if (isShelterManager && myShelter && s.id === myShelter.id) return false;
    if (officerRadiusKm === 0) return true;
    if (isIncidentOfficer && !assignedDisaster) return true;
    if (isShelterManager && !myShelter) return true;
    if (!isIncidentOfficer && !isShelterManager) return true;
    if (s.distance_km !== null) return s.distance_km <= officerRadiusKm;
    return (s.district || "").toLowerCase() === (geoRefDistrict || "").toLowerCase();
  });

  const totalCapacity = geoScopedShelters.reduce((acc, s) => acc + s.capacity, 0);
  const totalOccupancy = geoScopedShelters.reduce((acc, s) => acc + s.occupancy, 0);
  const totalAvailableBeds = geoScopedShelters.reduce((acc, s) => acc + s.available_beds, 0);
  const overallOccupancyPct = totalCapacity > 0 ? Math.round((totalOccupancy / totalCapacity) * 100) : 0;

  const filteredShelters = geoScopedShelters
    .filter((s) => {
      if (filterStatus === "ALL") return true;
      return s.status === filterStatus;
    })
    .sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));

  return (
    <Shell
      title="Shelter & Evacuee Management"
      subtitle="Real-time capacity tracking, bed availability, and humanitarian supply gauges across verified shelters."
    >
      <div className="space-y-6">
        {/* KPI OVERVIEW */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Total Verified Shelters</span>
              <ShieldAlert size={18} className="text-emerald-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900">{shelters.length}</span>
              <span className="text-xs font-semibold text-emerald-600">Active</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">Maharashtra / Thane Sector</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Total Capacity</span>
              <Users size={18} className="text-blue-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900">{totalCapacity}</span>
              <span className="text-xs text-slate-500">Max evacuees</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">Total designated space</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Current Occupancy</span>
              <Activity size={18} className="text-orange-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900">{totalOccupancy}</span>
              <span className="text-xs font-semibold text-orange-600">{overallOccupancyPct}% Filled</span>
            </div>
            <div className="mt-2 w-full bg-slate-100 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full ${overallOccupancyPct > 80 ? "bg-red-500" : "bg-emerald-500"}`}
                style={{ width: `${Math.min(100, overallOccupancyPct)}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Available Beds</span>
              <BedDouble size={18} className="text-emerald-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-emerald-600">{totalAvailableBeds}</span>
              <span className="text-xs text-slate-500">Free beds</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">Ready for intake</p>
          </div>
        </div>

        {/* CONTROLS HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setFilterStatus("ALL")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${filterStatus === "ALL"
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
            >
              All Shelters ({geoScopedShelters.length})
            </button>
            <button
              onClick={() => setFilterStatus("OPEN")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${filterStatus === "OPEN"
                ? "bg-emerald-700 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
            >
              Open ({geoScopedShelters.filter((s) => s.status === "OPEN").length})
            </button>
            <button
              onClick={() => setFilterStatus("FULL")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${filterStatus === "FULL"
                ? "bg-red-700 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
            >
              Full ({geoScopedShelters.filter((s) => s.status === "FULL").length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadShelters}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
            {isIncidentOfficer ? (
              <button
                onClick={() => setShowAddModal(true)}
                className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 flex items-center gap-1.5 shadow-sm"
              >
                <Plus size={16} />
                Register New Shelter
              </button>
            ) : isSuperAdmin ? (
              <span className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-600">
                Super Admin Oversight (Report View Only)
              </span>
            ) : null}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center gap-3">
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* INCIDENT OFFICER OR SHELTER MANAGER: NEARBY DISTANCE FILTER */}
        {((isIncidentOfficer && assignedDisaster) || (isShelterManager && myShelter)) && (
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold text-indigo-950">
                  {isIncidentOfficer
                    ? `Assigned Disaster Zone: ${assignedDisaster.name} (${assignedDisaster.district}, ${assignedDisaster.state})`
                    : `Your Shelter Hub: ${myShelter?.name} (${myShelter?.district})`}
                </span>
                <div className="text-[11px] text-indigo-700">
                  Showing shelters within{" "}
                  <strong>{officerRadiusKm === 0 ? "All India" : `${officerRadiusKm} km`}</strong>{" "}
                  {isShelterManager ? "— request mutual-aid help from any nearby shelter" : "of your disaster location"}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="range"
                  min={1}
                  max={500}
                  step={1}
                  value={officerRadiusKm === 0 ? 500 : Math.min(500, Math.max(1, officerRadiusKm))}
                  onChange={(e) => setOfficerRadiusKm(Number(e.target.value))}
                  className="w-36 accent-indigo-600"
                  aria-label="Shelter search radius slider"
                />
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={2000}
                    value={officerRadiusKm}
                    onChange={(e) => setOfficerRadiusKm(Math.max(0, Number(e.target.value) || 0))}
                    className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-mono font-bold text-slate-900 text-right"
                    aria-label="Shelter search radius in km"
                  />
                  <span className="text-[11px] font-bold text-slate-600">km</span>
                </div>
                <button
                  type="button"
                  onClick={() => setOfficerRadiusKm(officerRadiusKm === 0 ? 50 : 0)}
                  className={`px-2.5 py-1 rounded-lg font-bold border transition ${officerRadiusKm === 0
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                >
                  All India
                </button>
              </div>
            </div>
            {filteredShelters.length === 0 && (
              <div className="rounded-xl bg-white border border-indigo-200 p-3 text-xs text-slate-700">
                No shelters registered within <b>{officerRadiusKm} km</b> of <b>{geoRefDistrict}</b> yet. Click{" "}
                <b>&quot;+ Register New Shelter&quot;</b> to add one, or select <b>All India</b> above.
              </div>
            )}
          </div>
        )}

        {/* SHELTER CARDS GRID */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredShelters.map((shelter) => {
            const occPct = Math.round((shelter.occupancy / shelter.capacity) * 100);
            const isFull = shelter.occupancy >= shelter.capacity;

            return (
              <div
                key={shelter.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  {/* Top Bar */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-slate-900 leading-snug">{shelter.name}</h3>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                        <MapPin size={13} className="text-slate-400 shrink-0" />
                        <span>
                          {shelter.location?.address || shelter.district}
                          {shelter.distance_km !== null && shelter.distance_km !== undefined
                            ? ` · ${shelter.distance_km} km away`
                            : ""}
                        </span>
                      </div>
                      {shelter.active_disaster_name ? (
                        <div className="mt-1.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-red-50 border border-red-200 text-[10px] font-extrabold text-red-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-red-600 animate-ping" />
                          ACTIVE FOR: {shelter.active_disaster_name}
                        </div>
                      ) : (
                        <div className="mt-1.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-600">
                          STANDBY · Normal Operations
                        </div>
                      )}
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${isFull
                        ? "bg-red-50 text-red-700 border-red-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }`}
                    >
                      {isFull ? "FULL" : "OPEN"}
                    </span>
                  </div>

                  {/* Bed Occupancy Dial */}
                  <div className="mt-5 p-4 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">Bed Occupancy</span>
                      <span className="font-bold text-slate-900">
                        {shelter.occupancy} / {shelter.capacity} beds ({occPct}%)
                      </span>
                    </div>

                    <div className="mt-2 w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${occPct >= 90
                          ? "bg-red-600"
                          : occPct >= 70
                            ? "bg-orange-500"
                            : "bg-emerald-600"
                          }`}
                        style={{ width: `${Math.min(100, occPct)}%` }}
                      />
                    </div>

                    <div className="mt-2 flex justify-between text-[11px] text-slate-500">
                      <span>Available: <b>{shelter.available_beds}</b> beds</span>
                      <span>Priority: <b>{shelter.priority_score}/100</b></span>
                    </div>
                  </div>

                  {/* Live Supply Level Gauges (Hidden on peer shelters for Shelter Manager) */}
                  {!isShelterManager && (
                    <div className="mt-4 space-y-2">
                      <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        On-Site Supply Levels
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2.5 rounded-lg border border-slate-100 bg-white">
                          <div className="flex justify-between text-slate-600 mb-1 text-[11px]">
                            <span>Food Rations</span>
                            <span className="font-bold">{shelter.supplies?.food ?? 75}%</span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-amber-500"
                              style={{ width: `${shelter.supplies?.food ?? 75}%` }}
                            />
                          </div>
                        </div>

                        <div className="p-2.5 rounded-lg border border-slate-100 bg-white">
                          <div className="flex justify-between text-slate-600 mb-1 text-[11px]">
                            <span>Potable Water</span>
                            <span className="font-bold">{shelter.supplies?.water ?? 80}%</span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-500"
                              style={{ width: `${shelter.supplies?.water ?? 80}%` }}
                            />
                          </div>
                        </div>

                        <div className="p-2.5 rounded-lg border border-slate-100 bg-white">
                          <div className="flex justify-between text-slate-600 mb-1 text-[11px]">
                            <span>Medical Kits</span>
                            <span className="font-bold">{shelter.supplies?.medicine ?? 60}%</span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500"
                              style={{ width: `${shelter.supplies?.medicine ?? 60}%` }}
                            />
                          </div>
                        </div>

                        <div className="p-2.5 rounded-lg border border-slate-100 bg-white">
                          <div className="flex justify-between text-slate-600 mb-1 text-[11px]">
                            <span>Blankets</span>
                            <span className="font-bold">{shelter.supplies?.blankets ?? 65}%</span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-purple-500"
                              style={{ width: `${shelter.supplies?.blankets ?? 65}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Contact Person */}
                  {shelter.contact_person && (
                    <div className="mt-3 flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                      <span className="font-medium text-slate-700">{shelter.contact_person}</span>
                      <a
                        href={`tel:${shelter.contact_phone}`}
                        className="flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                      >
                        <Phone size={11} />
                        {shelter.contact_phone}
                      </a>
                    </div>
                  )}
                </div>

                {/* Action Controls: Google Maps navigation for Citizen, Oversight for Super Admin, Peer Help for other Shelters */}
                {isShelterManager && myShelter && shelter.id !== myShelter.id ? (
                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-400">Mutual Aid:</span>
                    <button
                      onClick={() => setPeerHelpTarget(shelter)}
                      className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 shadow-xs"
                    >
                      Request Help from Shelter
                    </button>
                  </div>
                ) : canOperateShelters ? (
                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-400">Intake / Release:</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => adjustOccupancy(shelter.id, -5)}
                        disabled={updatingId === shelter.id || shelter.occupancy <= 0}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                        title="Checkout 5 evacuees"
                      >
                        -5
                      </button>
                      <button
                        onClick={() => adjustOccupancy(shelter.id, -1)}
                        disabled={updatingId === shelter.id || shelter.occupancy <= 0}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                        title="Checkout 1 evacuee"
                      >
                        -1
                      </button>
                      <button
                        onClick={() => adjustOccupancy(shelter.id, 1)}
                        disabled={updatingId === shelter.id || isFull}
                        className="px-3 py-1 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 disabled:opacity-40"
                        title="Intake 1 evacuee"
                      >
                        +1 Evacuee
                      </button>
                      <button
                        onClick={() => adjustOccupancy(shelter.id, 5)}
                        disabled={updatingId === shelter.id || isFull}
                        className="px-3 py-1 rounded-lg bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900 disabled:opacity-40"
                        title="Intake 5 evacuees"
                      >
                        +5
                      </button>
                    </div>
                  </div>
                ) : isInventoryManager ? (
                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[11px] font-semibold text-slate-500">
                      Supply Check: <strong className="text-slate-700">{shelter.occupancy} evacuees</strong>
                    </span>
                    <a
                      href="/inventory"
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700"
                    >
                      Manage Dispatch →
                    </a>
                  </div>
                ) : isCitizen ? (
                  <div className="mt-5 pt-3 border-t border-slate-100">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${shelter.location?.lat || 19.2183},${shelter.location?.lng || 72.9781}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition"
                    >
                      <Navigation size={14} />
                      <span>Get Directions (Google Maps)</span>
                    </a>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* REGISTER SHELTER MODAL (ADMIN ONLY) */}
        {showAddModal && !isCitizen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="font-bold text-lg text-slate-900">Register Relief Shelter</h3>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateShelter} className="mt-4 space-y-3.5 text-xs">
                <div>
                  <label className="font-bold text-slate-700">Shelter Facility Name</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Majiwada High School Relief Shelter"
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700">District</label>
                    <input
                      type="text"
                      value={newDistrict}
                      onChange={(e) => setNewDistrict(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700">Total Bed Capacity</label>
                    <input
                      type="number"
                      min={10}
                      max={2000}
                      value={newCapacity}
                      onChange={(e) => setNewCapacity(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700">Full Physical Address</label>
                  <input
                    type="text"
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    placeholder="Sector / Area, Landmark, Pin code"
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">
                    Pin Exact Shelter Location ({newLat.toFixed(4)}, {newLng.toFixed(4)})
                  </label>
                  <LocationPickerMap
                    lat={newLat}
                    lng={newLng}
                    onSelectLocation={(la, ln) => {
                      setNewLat(la);
                      setNewLng(ln);
                    }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700">Officer / In-Charge</label>
                    <input
                      type="text"
                      value={newContactPerson}
                      onChange={(e) => setNewContactPerson(e.target.value)}
                      placeholder="Officer Name"
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700">Emergency Contact</label>
                    <input
                      type="text"
                      value={newContactPhone}
                      onChange={(e) => setNewContactPhone(e.target.value)}
                      placeholder="+91 XXXXX XXXXX"
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div className="mt-5 flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-700 px-5 py-2 font-bold text-white hover:bg-emerald-800"
                  >
                    Save & Open Shelter
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* MODAL: REQUEST HELP FROM NEARBY SHELTER */}
        {peerHelpTarget && myShelter && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="font-bold text-base text-slate-900">
                  Request Mutual Aid from {peerHelpTarget.name}
                </h3>
                <button
                  onClick={() => setPeerHelpTarget(null)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  ✕
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!peerHelpDetails.trim()) return;
                  setSendingPeerHelp(true);
                  try {
                    const res = await fetch(`/api/shelters/${myShelter.id}/peer-help`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        to_shelter_id: peerHelpTarget.id,
                        help_type: peerHelpType,
                        quantity: Number(peerHelpQty) || 1,
                        details: peerHelpDetails.trim(),
                        requested_by_name: currentUser?.name || myShelter.contact_person || "Shelter Manager",
                      }),
                    });
                    if (!res.ok) throw new Error("Failed to send peer help request");
                    setPeerHelpTarget(null);
                    setPeerHelpDetails("");
                    alert(`Mutual aid request sent to ${peerHelpTarget.name}! Track status on your Shelter Operations Hub.`);
                  } catch (err: any) {
                    alert(err.message || "Failed to send request");
                  } finally {
                    setSendingPeerHelp(false);
                  }
                }}
                className="space-y-3 text-xs"
              >
                <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3 text-indigo-950">
                  From: <strong>{myShelter.name}</strong> → To: <strong>{peerHelpTarget.name}</strong>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700">Help Type</label>
                    <select
                      value={peerHelpType}
                      onChange={(e) => setPeerHelpType(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2 bg-white"
                    >
                      <option value="Supplies">Supplies (Food / Water / Kits)</option>
                      <option value="Beds / Overflow">Evacuee Overflow Beds</option>
                      <option value="Medical Staff">Medical Staff / Doctor</option>
                      <option value="Volunteers">Extra Volunteers</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700">Quantity</label>
                    <input
                      type="number"
                      min={1}
                      value={peerHelpQty}
                      onChange={(e) => setPeerHelpQty(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-bold text-slate-700">Details / Urgent Need</label>
                  <textarea
                    rows={2}
                    required
                    value={peerHelpDetails}
                    onChange={(e) => setPeerHelpDetails(e.target.value)}
                    placeholder="e.g. Need 25 extra blankets & 15 overflow beds urgently..."
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setPeerHelpTarget(null)}
                    className="rounded-xl border px-4 py-2 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sendingPeerHelp}
                    className="rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {sendingPeerHelp ? "Sending..." : "Send Help Request"}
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
