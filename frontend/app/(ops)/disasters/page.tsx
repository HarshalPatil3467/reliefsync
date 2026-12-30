"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Shell } from "../../../components/Shell";
import {
  ShieldAlert,
  Plus,
  RefreshCw,
  AlertTriangle,
  Users,
  MapPin,
  Clock,
  CheckCircle2,
  Activity,
  Radio,
  Search,
  Sparkles,
  Loader2,
  UserCheck,
  ArrowRight,
  Bell,
  PowerOff,
} from "lucide-react";
import { Broadcast5KmModal } from "../../../components/Broadcast5KmModal";

const LocationPickerMap = dynamic(() => import("../../../components/LocationPickerMap"), {
  ssr: false,
  loading: () => (
    <div className="h-56 w-full rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center text-xs text-slate-500">
      Loading interactive map...
    </div>
  ),
});

type Disaster = {
  id: string;
  name: string;
  type: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  status: "ACTIVE" | "CONTAINED" | "RESOLVED" | "TERMINATED";
  district: string;
  state: string;
  location?: { lat: number; lng: number };
  description?: string;
  affected_population: number;
  assigned_officer_id?: string | null;
  assigned_officer_name?: string | null;
  assigned_officer_phone?: string | null;
  assigned_officer_email?: string | null;
  termination_reason?: string | null;
  terminated_at?: string | null;
  created_at: string;
};

type OfficerUser = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  district?: string;
  state?: string;
};

export default function DisastersPage() {
  const [disasters, setDisasters] = useState<Disaster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [selectedDisasterForSms, setSelectedDisasterForSms] = useState<string>("");

  // Form State
  const [name, setName] = useState("");
  const [type, setType] = useState("Flood");
  const [severity, setSeverity] = useState<Disaster["severity"]>("HIGH");
  const [district, setDistrict] = useState("Thane");
  const [stateName, setStateName] = useState("Maharashtra");
  const [lat, setLat] = useState<string>("19.2183");
  const [lng, setLng] = useState<string>("72.9781");
  const [description, setDescription] = useState("");
  const [affectedPop, setAffectedPop] = useState(100000);

  // Geocoding & On-Demand Point Risk State
  const [placeQuery, setPlaceQuery] = useState("");
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [placeResults, setPlaceResults] = useState<any[]>([]);
  const [checkingRisk, setCheckingRisk] = useState(false);
  const [pointRisk, setPointRisk] = useState<any>(null);
  const [pointRiskError, setPointRiskError] = useState("");

  // Officer Assignment & Geo-Notification State
  const [officers, setOfficers] = useState<OfficerUser[]>([]);
  const [officerMode, setOfficerMode] = useState<"existing" | "create">("existing");
  const [selectedOfficerId, setSelectedOfficerId] = useState("");
  const [newOfficerName, setNewOfficerName] = useState("");
  const [newOfficerEmail, setNewOfficerEmail] = useState("");
  const [newOfficerPhone, setNewOfficerPhone] = useState("");
  const [newOfficerPassword, setNewOfficerPassword] = useState("officer123");
  const [alertRadiusKm, setAlertRadiusKm] = useState(25);
  const [createdFeedback, setCreatedFeedback] = useState<{
    disasterName: string;
    notificationSummary?: any;
    officerCreds?: { name: string; email: string; password: string } | null;
  } | null>(null);

  // Terminate Event Modal State
  const [terminateTarget, setTerminateTarget] = useState<Disaster | null>(null);
  const [terminateReason, setTerminateReason] = useState("Operations completed and area declared safe.");
  const [notifyAllClear, setNotifyAllClear] = useState(true);
  const [terminating, setTerminating] = useState(false);

  async function handleTerminateEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!terminateTarget) return;
    setTerminating(true);
    try {
      const res = await fetch(`/api/disasters/${terminateTarget.id}/terminate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: terminateReason.trim() || "Operations completed and area declared safe.",
          terminated_by: currentUser?.id || currentUser?.name || "admin",
          actor_role: currentUser?.role || "admin",
          notify_stakeholders: notifyAllClear,
        }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.detail || "Failed to terminate disaster event");
      }
      setTerminateTarget(null);
      setTerminateReason("Operations completed and area declared safe.");
      loadDisasters();
    } catch (err: any) {
      alert(err.message || "Failed to terminate event");
    } finally {
      setTerminating(false);
    }
  }

  async function loadOfficers() {
    try {
      const res = await fetch("/api/admin/officers");
      if (res.ok) {
        const json = await res.json();
        setOfficers(json.items || []);
      }
    } catch { }
  }

  async function loadDisasters() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/disasters");
      if (!res.ok) throw new Error("Failed to load disasters");
      const json = await res.json();
      const allItems: Disaster[] = json.items || json.data || [];

      let u: any = null;
      if (typeof window !== "undefined") {
        try {
          const raw = localStorage.getItem("reliefsync_user");
          if (raw) u = JSON.parse(raw);
        } catch {}
      }

      if (u?.role === "incident_officer") {
        const myActive = allItems.filter(
          (d) =>
            d.assigned_officer_id === u.id &&
            d.status !== "TERMINATED" &&
            d.status !== "RESOLVED"
        );
        if (myActive.length > 0 && typeof window !== "undefined") {
          window.location.replace(`/disasters/${myActive[0].id}`);
          return;
        }
        setDisasters([]);
      } else {
        setDisasters(allItems);
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to load disasters");
    } finally {
      setLoading(false);
    }
  }

  const [currentUser, setCurrentUser] = useState<any>(null);
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const u = localStorage.getItem("reliefsync_user");
        if (u) setCurrentUser(JSON.parse(u));
      } catch (e) { }
    }
    loadDisasters();
    loadOfficers();
  }, []);
  const isSuperAdmin = currentUser?.role === "super_admin" || currentUser?.role === "admin";
  const isOfficer = currentUser?.role === "incident_officer";

  async function searchPlace() {
    if (!placeQuery.trim()) return;
    setSearchingPlace(true);
    setPlaceResults([]);
    setPointRiskError("");
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&addressdetails=1&limit=5&q=${encodeURIComponent(placeQuery.trim())}`;
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("Geocoding service unavailable");
      const data = await res.json();
      setPlaceResults(Array.isArray(data) ? data : []);
      if (!data || data.length === 0) {
        setPointRiskError("No matching Indian location found. You can still enter Lat/Lng manually.");
      }
    } catch (err: any) {
      setPointRiskError(err?.message || "Failed to search location");
    } finally {
      setSearchingPlace(false);
    }
  }

  function selectPlaceResult(item: any) {
    const addr = item.address || {};
    const resolvedDistrict =
      addr.county ||
      addr.state_district ||
      addr.city ||
      addr.town ||
      addr.village ||
      item.display_name?.split(",")[0] ||
      district;
    const resolvedState = addr.state || stateName;
    const parsedLat = Number(item.lat).toFixed(4);
    const parsedLng = Number(item.lon).toFixed(4);

    setDistrict(String(resolvedDistrict).replace(/\s+District$/i, "").trim());
    setStateName(String(resolvedState).trim());
    setLat(parsedLat);
    setLng(parsedLng);
    setPlaceResults([]);
  }

  async function handleMapSelect(pickedLat: number, pickedLng: number) {
    const latStr = pickedLat.toFixed(5);
    const lngStr = pickedLng.toFixed(5);
    setLat(latStr);
    setLng(lngStr);
    setPlaceResults([]);

    let resolvedDistrict = district;
    let resolvedState = stateName;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${pickedLat}&lon=${pickedLng}&addressdetails=1`,
        { headers: { Accept: "application/json" } }
      );
      if (res.ok) {
        const data = await res.json();
        const addr = data?.address || {};
        const d =
          addr.county ||
          addr.state_district ||
          addr.city ||
          addr.town ||
          addr.village ||
          addr.suburb;
        if (d) {
          resolvedDistrict = String(d).replace(/\s+District$/i, "").trim();
          setDistrict(resolvedDistrict);
        } else if (data?.error || !addr.state) {
          resolvedDistrict = "Offshore / Sea";
          setDistrict(resolvedDistrict);
        }
        if (addr.state) {
          resolvedState = String(addr.state).trim();
          setStateName(resolvedState);
        } else if (data?.error || !addr.country) {
          resolvedState = "Maritime Zone";
          setStateName(resolvedState);
        }
      }
    } catch {
      // Reverse geocode optional
    }
  }

  async function detectPointRisk(
    targetLat = lat,
    targetLng = lng,
    targetDistrict = district,
    targetState = stateName
  ) {
    const latNum = Number(targetLat);
    const lngNum = Number(targetLng);
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
      setPointRiskError("Enter valid Latitude and Longitude first.");
      return;
    }
    setCheckingRisk(true);
    setPointRiskError("");
    try {
      const params = new URLSearchParams({
        lat: String(latNum),
        lng: String(lngNum),
        district: targetDistrict || "",
        state: targetState || "",
      });
      const res = await fetch(`/api/ai/risk/point?${params.toString()}`);
      if (!res.ok) throw new Error(`Risk lookup failed (HTTP ${res.status})`);
      const data = await res.json();
      setPointRisk(data);
    } catch (err: any) {
      setPointRiskError(err?.message || "Failed to fetch on-demand AI risk");
    } finally {
      setCheckingRisk(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    const latNum = Number(lat);
    const lngNum = Number(lng);

    try {
      let officerId = selectedOfficerId || null;
      let officerCreds: { name: string; email: string; password: string } | null = null;

      if (officerMode === "create" && newOfficerName.trim() && newOfficerEmail.trim()) {
        const offRes = await fetch("/api/admin/officers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: newOfficerName.trim(),
            email: newOfficerEmail.trim(),
            password: newOfficerPassword || "officer123",
            phone: newOfficerPhone.trim() || undefined,
            district,
            state: stateName || "India",
          }),
        });
        if (!offRes.ok) {
          const errJson = await offRes.json().catch(() => ({}));
          throw new Error(errJson.detail || "Failed to provision Incident Officer");
        }
        const offJson = await offRes.json();
        officerId = offJson.data?.id || null;
        officerCreds = {
          name: newOfficerName.trim(),
          email: newOfficerEmail.trim(),
          password: newOfficerPassword || "officer123",
        };
        loadOfficers();
      }

      const res = await fetch("/api/disasters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          type,
          severity,
          status: "ACTIVE",
          district,
          state: stateName || "India",
          location: {
            lat: Number.isFinite(latNum) ? latNum : 19.2183,
            lng: Number.isFinite(lngNum) ? lngNum : 72.9781,
          },
          description,
          affected_population: Number(affectedPop),
          alert_radius_km: Number(alertRadiusKm) || 25,
          assigned_officer_id: officerId,
        }),
      });
      if (!res.ok) throw new Error("Failed to create disaster record");
      const json = await res.json();

      setCreatedFeedback({
        disasterName: name,
        notificationSummary: json.notification_summary,
        officerCreds,
      });

      setShowAddModal(false);
      setName("");
      setDescription("");
      setPlaceQuery("");
      setPlaceResults([]);
      setPointRisk(null);
      setSelectedOfficerId("");
      setNewOfficerName("");
      setNewOfficerEmail("");
      setNewOfficerPhone("");
      loadDisasters();
    } catch (err: any) {
      alert(err.message || "Failed to register disaster");
    }
  }

  return (
    <Shell
      title="Disaster Incident Command"
      subtitle="Centralized registry of declared multi-hazard disaster events, impacted districts, and operational response status."
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm font-bold text-slate-800">
            Declared Disaster Events ({disasters.length})
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadDisasters}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>
            {isSuperAdmin && (
              <button
                onClick={() => setShowAddModal(true)}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 flex items-center gap-1.5 shadow-sm"
              >
                <Plus size={16} />
                Declare Disaster Event
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center gap-3">
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
        )}

        {createdFeedback && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 space-y-2">
            <div className="flex items-center justify-between">
              <div className="font-bold text-sm flex items-center gap-2">
                <Bell size={16} className="text-emerald-700" />
                Disaster Declared &amp; Geo-Notifications Sent: {createdFeedback.disasterName}
              </div>
              <button
                onClick={() => setCreatedFeedback(null)}
                className="text-emerald-700 font-bold hover:underline"
              >
                Dismiss
              </button>
            </div>
            {createdFeedback.notificationSummary && (
              <div className="flex flex-wrap gap-2 text-[11px]">
                <span className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 font-semibold">
                  Radius: {createdFeedback.notificationSummary.radius_km} km
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 font-semibold">
                  Citizens Notified: {createdFeedback.notificationSummary.citizens}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 font-semibold">
                  Volunteers Notified: {createdFeedback.notificationSummary.volunteers}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 font-semibold">
                  Shelters Alerted: {createdFeedback.notificationSummary.shelters}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 font-semibold">
                  Warehouses Alerted: {createdFeedback.notificationSummary.inventory_warehouses}
                </span>
              </div>
            )}
            {createdFeedback.officerCreds && (
              <div className="rounded-xl bg-white border border-emerald-200 p-3 text-[11px]">
                <span className="font-bold text-emerald-800">New Officer-in-Charge Login Created:</span>{" "}
                <span className="font-mono">
                  {createdFeedback.officerCreds.name} · {createdFeedback.officerCreds.email} · Password:{" "}
                  {createdFeedback.officerCreds.password}
                </span>
              </div>
            )}
          </div>
        )}

        {isOfficer && !loading && disasters.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2 shadow-xs">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-600">
              <CheckCircle2 size={24} />
            </div>
            <h3 className="font-bold text-base text-slate-900">
              Standby Mode — No Active Disaster Assigned
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Welcome, <strong>{currentUser?.name || "Officer"}</strong>. You currently have no active disaster command assigned (or your previous event has been settled/terminated by Super Admin).
            </p>
          </div>
        ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {disasters.map((disaster) => (
            <div
              key={disaster.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-slate-400">
                        {disaster.id}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border bg-red-50 text-red-700 border-red-200">
                        {disaster.severity}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                        {disaster.type}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 mt-2 text-base">{disaster.name}</h3>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${disaster.status === "TERMINATED"
                        ? "bg-slate-100 text-slate-600 border-slate-300"
                        : disaster.status === "RESOLVED"
                          ? "bg-blue-50 text-blue-700 border-blue-200"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}
                  >
                    {disaster.status}
                  </span>
                </div>

                <div className="mt-3 space-y-2 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <MapPin size={13} className="text-slate-400" />
                    <span>{disaster.district}, {disaster.state}</span>
                    {disaster.location?.lat !== undefined && disaster.location?.lng !== undefined && (
                      <span className="ml-1 font-mono text-[10px] text-slate-400">
                        ({Number(disaster.location.lat).toFixed(3)}, {Number(disaster.location.lng).toFixed(3)})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users size={13} className="text-slate-400" />
                    <span>~{disaster.affected_population?.toLocaleString()} Estimated affected population</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <UserCheck size={13} className="text-indigo-600" />
                    <span>
                      Officer-in-Charge:{" "}
                      <strong className="text-slate-800">
                        {disaster.assigned_officer_name || "Unassigned"}
                      </strong>
                      {disaster.assigned_officer_phone ? ` (${disaster.assigned_officer_phone})` : ""}
                    </span>
                  </div>
                  {disaster.description && (
                    <p className="mt-2 text-xs text-slate-500 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                      {disaster.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Link
                    href={`/disasters/${disaster.id}`}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center gap-1.5 transition text-xs"
                  >
                    <span>Command Center</span>
                    <ArrowRight size={13} />
                  </Link>
                  {isSuperAdmin && disaster.status !== "TERMINATED" && (
                    <button
                      onClick={() => {
                        setSelectedDisasterForSms(disaster.id);
                        setIsBroadcastModalOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold border border-red-200 flex items-center gap-1.5 transition text-xs shadow-2xs"
                    >
                      <Radio size={13} className="text-red-600 animate-pulse" />
                      <span>5km SMS</span>
                    </button>
                  )}
                  {(isSuperAdmin || (currentUser?.id && currentUser.id === disaster.assigned_officer_id)) &&
                    disaster.status !== "TERMINATED" && (
                      <button
                        onClick={() => setTerminateTarget(disaster)}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-red-600 hover:text-white text-slate-700 font-bold border border-slate-200 flex items-center gap-1.5 transition text-xs"
                        title="Terminate Disaster Event"
                      >
                        <PowerOff size={13} />
                        <span>Terminate</span>
                      </button>
                    )}
                </div>
                <span className="text-slate-400 font-mono text-[11px]">
                  {new Date(disaster.created_at).toLocaleDateString("en-IN")}
                </span>
              </div>
            </div>
          ))}
        </div>
        )}

        {/* MODAL: ADD DISASTER */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b pb-3">
                <div>
                  <h3 className="font-bold text-lg text-slate-900">Declare Incident Event</h3>
                  <p className="text-[11px] text-slate-500">
                    Search any Indian town/village or enter exact coordinates for on-demand AI risk detection.
                  </p>
                </div>
                <button onClick={() => setShowAddModal(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreate} className="mt-4 space-y-3.5 text-xs">
                {/* HYPER-LOCAL PLACE SEARCH */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <label className="font-bold text-slate-700 flex items-center gap-1.5">
                    <Search size={13} className="text-slate-500" />
                    Search Exact Location (Town / Village / Area)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={placeQuery}
                      onChange={(e) => setPlaceQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          searchPlace();
                        }
                      }}
                      placeholder="e.g. Joshimath, Wayanad, Bhiwandi, Dhemaji..."
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-red-600"
                    />
                    <button
                      type="button"
                      onClick={searchPlace}
                      disabled={searchingPlace}
                      className="rounded-xl bg-slate-900 px-3.5 py-2 font-semibold text-white hover:bg-slate-800 disabled:opacity-50 flex items-center gap-1.5"
                    >
                      {searchingPlace ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
                      Locate
                    </button>
                  </div>

                  {placeResults.length > 0 && (
                    <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                      {placeResults.map((item, idx) => (
                        <button
                          key={item.place_id || idx}
                          type="button"
                          onClick={() => selectPlaceResult(item)}
                          className="w-full text-left px-3 py-2 hover:bg-red-50 transition flex items-start justify-between gap-2"
                        >
                          <span className="text-[11px] text-slate-700 line-clamp-2">{item.display_name}</span>
                          <span className="font-mono text-[10px] text-slate-400 shrink-0">
                            {Number(item.lat).toFixed(2)}, {Number(item.lon).toFixed(2)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* INTERACTIVE MAP PICKER */}
                  <div className="pt-1">
                    <LocationPickerMap
                      lat={Number(lat) || 19.2183}
                      lng={Number(lng) || 72.9781}
                      onSelectLocation={handleMapSelect}
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700">Disaster Event Title</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Thane Urban Flood Surge 2026"
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-red-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700">Hazard Type</label>
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none bg-white"
                    >
                      <option value="Flood">Flood</option>
                      <option value="Cyclone">Cyclone</option>
                      <option value="Landslide">Landslide</option>
                      <option value="Tsunami">Tsunami</option>
                      <option value="Wildfire">Wildfire</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700">Severity</label>
                    <select
                      value={severity}
                      onChange={(e) => setSeverity(e.target.value as any)}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none bg-white font-bold text-red-600"
                    >
                      <option value="CRITICAL">CRITICAL</option>
                      <option value="HIGH">HIGH</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="LOW">LOW</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700">District / Locality</label>
                    <input
                      type="text"
                      required
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700">State</label>
                    <input
                      type="text"
                      required
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700">Latitude</label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={lat}
                      onChange={(e) => setLat(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700">Longitude</label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={lng}
                      onChange={(e) => setLng(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono"
                    />
                  </div>
                </div>

                {pointRiskError && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800">
                    {pointRiskError}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700">Estimated Affected Population</label>
                    <input
                      type="number"
                      value={affectedPop}
                      onChange={(e) => setAffectedPop(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700">Geo-Notify Radius (km)</label>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={alertRadiusKm}
                      onChange={(e) => setAlertRadiusKm(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs"
                    />
                  </div>
                </div>

                {/* OFFICER-IN-CHARGE ASSIGNMENT */}
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-800 flex items-center gap-1.5">
                      <UserCheck size={14} className="text-indigo-600" />
                      Assign Officer-in-Charge (On-Ground Authority)
                    </label>
                    <div className="flex rounded-lg border border-indigo-200 bg-white p-0.5 text-[10px] font-bold">
                      <button
                        type="button"
                        onClick={() => setOfficerMode("existing")}
                        className={`px-2 py-1 rounded-md ${officerMode === "existing" ? "bg-indigo-600 text-white" : "text-slate-600"}`}
                      >
                        Existing Officer
                      </button>
                      <button
                        type="button"
                        onClick={() => setOfficerMode("create")}
                        className={`px-2 py-1 rounded-md ${officerMode === "create" ? "bg-indigo-600 text-white" : "text-slate-600"}`}
                      >
                        + Create New Login
                      </button>
                    </div>
                  </div>

                  {officerMode === "existing" ? (
                    <select
                      value={selectedOfficerId}
                      onChange={(e) => setSelectedOfficerId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs outline-none"
                    >
                      <option value="">-- Select Officer-in-Charge (Optional) --</option>
                      {officers.map((off) => (
                        <option key={off.id} value={off.id}>
                          {off.name} ({off.role}) — {off.district || "HQ"} {off.phone ? `· ${off.phone}` : ""}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={newOfficerName}
                        onChange={(e) => setNewOfficerName(e.target.value)}
                        placeholder="Officer Full Name"
                        className="rounded-xl border border-slate-300 bg-white p-2 text-xs"
                      />
                      <input
                        type="email"
                        required
                        value={newOfficerEmail}
                        onChange={(e) => setNewOfficerEmail(e.target.value)}
                        placeholder="Officer Email (Login ID)"
                        className="rounded-xl border border-slate-300 bg-white p-2 text-xs"
                      />
                      <input
                        type="text"
                        value={newOfficerPhone}
                        onChange={(e) => setNewOfficerPhone(e.target.value)}
                        placeholder="Phone Number"
                        className="rounded-xl border border-slate-300 bg-white p-2 text-xs"
                      />
                      <input
                        type="text"
                        required
                        value={newOfficerPassword}
                        onChange={(e) => setNewOfficerPassword(e.target.value)}
                        placeholder="Temporary Password"
                        className="rounded-xl border border-slate-300 bg-white p-2 text-xs font-mono"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="font-bold text-slate-700">Situation Description</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Brief description of trigger conditions..."
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2 text-xs"
                  />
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
                    className="rounded-xl bg-red-600 px-5 py-2 font-bold text-white hover:bg-red-700"
                  >
                    Declare Event
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: TERMINATE DISASTER EVENT */}
        {terminateTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                  <PowerOff size={18} className="text-red-600" />
                  Terminate Disaster Event
                </h3>
                <button
                  onClick={() => setTerminateTarget(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  ✕
                </button>
              </div>
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-900">
                <div className="font-bold">{terminateTarget.name}</div>
                <div className="text-[11px] text-red-700 mt-0.5">
                  {terminateTarget.district}, {terminateTarget.state} · Terminating will remove this event&apos;s active pin from the AI Heatmap and log a closing SitRep.
                </div>
              </div>
              <form onSubmit={handleTerminateEvent} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700">Closing / Termination Reason</label>
                  <textarea
                    rows={2}
                    required
                    value={terminateReason}
                    onChange={(e) => setTerminateReason(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyAllClear}
                    onChange={(e) => setNotifyAllClear(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Send All-Clear notification to nearby Citizens &amp; Volunteers</span>
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setTerminateTarget(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={terminating}
                    className="rounded-xl bg-red-600 px-4 py-2 font-bold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {terminating ? "Terminating..." : "Confirm Terminate"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 5 KM EMERGENCY SMS BROADCAST MODAL */}
        <Broadcast5KmModal
          isOpen={isBroadcastModalOpen}
          onClose={() => setIsBroadcastModalOpen(false)}
          initialDisasterId={selectedDisasterForSms}
        />
      </div>
    </Shell>
  );
}
