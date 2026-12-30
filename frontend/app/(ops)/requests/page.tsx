"use client";

import { useEffect, useState } from "react";
import { Shell } from "../../../components/Shell";
import {
  ClipboardList,
  AlertTriangle,
  RefreshCw,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Phone,
  MapPin,
  Users,
  ShieldCheck,
  UserCheck,
  Radio,
  Send,
  AlertOctagon,
} from "lucide-react";

type CitizenRequest = {
  id: string;
  citizen_name: string;
  phone: string;
  category: "Rescue" | "Medical" | "Food & Water" | "Shelter";
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  status: "PENDING" | "VERIFIED" | "IN_PROGRESS" | "RESOLVED" | "REJECTED";
  people_affected: number;
  location: {
    lat: number;
    lng: number;
    address: string;
  };
  district: string;
  assigned_volunteer_id?: string | null;
  assigned_volunteer_name?: string | null;
  notes?: string;
  created_at: string;
};

type Volunteer = {
  id: string;
  name: string;
  phone: string;
  status: string;
};

export default function RequestsPage() {
  const [requests, setRequests] = useState<CitizenRequest[]>([]);
  const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Role Detection (Citizen SOS Mode)
  const [currentUser, setCurrentUser] = useState<any>(null);
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const u = localStorage.getItem("reliefsync_user");
        if (u) {
          const parsed = JSON.parse(u);
          setCurrentUser(parsed);
          if (parsed.name) setSosName(parsed.name);
          if (parsed.phone) setSosPhone(parsed.phone);
        }
      } catch (e) {}
    }
  }, []);
  const isCitizen = currentUser?.role === "citizen";
  const isSuperAdmin = currentUser?.role === "super_admin" || currentUser?.role === "admin";
  const canDispatchSos = ["incident_officer", "volunteer", "ngo"].includes(
    (currentUser?.role || "").toLowerCase()
  );

  // Modals
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showNewSOSModal, setShowNewSOSModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<CitizenRequest | null>(null);
  const [selectedVolId, setSelectedVolId] = useState("");

  // New SOS Form
  const [sosName, setSosName] = useState("");
  const [sosPhone, setSosPhone] = useState("");
  const [sosCategory, setSosCategory] = useState<CitizenRequest["category"]>("Rescue");
  const [sosSeverity, setSosSeverity] = useState<CitizenRequest["severity"]>("CRITICAL");
  const [sosPeople, setSosPeople] = useState(2);
  const [sosAddress, setSosAddress] = useState("");
  const [sosNotes, setSosNotes] = useState("");
  const [sosLat, setSosLat] = useState<number | null>(null);
  const [sosLng, setSosLng] = useState<number | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);
  const [submittingSos, setSubmittingSos] = useState(false);
  const [sosSuccessMsg, setSosSuccessMsg] = useState("");

  function detectGps() {
    if (typeof window === "undefined" || !navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSosLat(pos.coords.latitude);
        setSosLng(pos.coords.longitude);
        setSosAddress(`GPS: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)} (Current Device Location)`);
        setDetectingGps(false);
      },
      (err) => {
        console.warn(err);
        setSosAddress("Thane Central / Current Location");
        setDetectingGps(false);
      },
      { timeout: 8000 }
    );
  }

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [reqRes, volRes] = await Promise.all([
        fetch("/api/emergency-requests"),
        fetch("/api/volunteers"),
      ]);
      if (!reqRes.ok) throw new Error("Failed to load emergency requests");
      const reqData = await reqRes.json();
      const volData = await volRes.json();
      setRequests(reqData.items || reqData.data || []);
      setVolunteers(volData.items || volData.data || []);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to load requests");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function updateStatus(requestId: string, newStatus: string, volunteerId?: string, volunteerName?: string) {
    try {
      const bodyPayload: any = { status: newStatus };
      if (volunteerId) {
        bodyPayload.assigned_volunteer_id = volunteerId;
        bodyPayload.assigned_volunteer_name = volunteerName;
      }

      const res = await fetch(`/api/emergency-requests/${requestId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });
      if (!res.ok) throw new Error("Failed to update status");
      loadData();
    } catch (err: any) {
      alert(err?.message || "Status update failed");
    }
  }

  async function handleAssignSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRequest || !selectedVolId) return;

    const vol = volunteers.find((v) => v.id === selectedVolId);
    await updateStatus(selectedRequest.id, "IN_PROGRESS", selectedVolId, vol?.name || "Assigned Field Worker");
    setShowAssignModal(false);
  }

  async function handleCreateSOS(e: React.FormEvent) {
    e.preventDefault();
    if (!sosName.trim() || !sosPhone.trim()) return;

    setSubmittingSos(true);
    setSosSuccessMsg("");
    try {
      const res = await fetch("/api/emergency-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          citizen_name: sosName.trim(),
          phone: sosPhone.trim(),
          category: sosCategory,
          severity: sosSeverity,
          people_affected: Number(sosPeople) || 1,
          location: {
            lat: sosLat || 19.2183,
            lng: sosLng || 72.9781,
            address: sosAddress.trim() || "Thane Central Area",
          },
          district: "Thane",
          notes: sosNotes.trim(),
        }),
      });
      if (!res.ok) throw new Error("Failed to submit SOS request");
      setShowNewSOSModal(false);
      setSosAddress("");
      setSosNotes("");
      setSosSuccessMsg("Emergency SOS request transmitted successfully! Field dispatch teams have received your coordinates.");
      setTimeout(() => setSosSuccessMsg(""), 7000);
      loadData();
    } catch (err: any) {
      alert(err?.message || "SOS submission failed");
    } finally {
      setSubmittingSos(false);
    }
  }

  // Strict Filter: Never show other citizens' data to logged-in citizen
  const filteredRequests = requests
    .filter((r) => {
      if (isCitizen) {
        const myName = (currentUser?.name || "").trim().toLowerCase();
        const myPhone = (currentUser?.phone || "").trim();
        const myId = (currentUser?.id || "").trim();

        if (!myName && !myPhone && !myId) return false;

        const matchName = Boolean(myName && r.citizen_name && r.citizen_name.trim().toLowerCase() === myName);
        const matchPhone = Boolean(myPhone && r.phone && r.phone.trim() === myPhone);
        const matchId = Boolean(myId && ((r as any).citizen_id === myId || (r as any).user_id === myId));

        return matchName || matchPhone || matchId;
      }
      return true;
    })
    .filter((r) => {
      if (isCitizen) return true; // Admins use search & filters
      const matchesStatus = statusFilter === "ALL" || r.status === statusFilter;
      const matchesSev = severityFilter === "ALL" || r.severity === severityFilter;
      const matchesSearch =
        r.citizen_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.phone.includes(searchQuery) ||
        r.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.location?.address?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesStatus && matchesSev && matchesSearch;
    });

  const criticalCount = requests.filter((r) => r.severity === "CRITICAL" && r.status !== "RESOLVED").length;
  const pendingCount = requests.filter((r) => r.status === "PENDING").length;
  const inProgressCount = requests.filter((r) => r.status === "IN_PROGRESS").length;
  const resolvedCount = requests.filter((r) => r.status === "RESOLVED").length;

  return (
    <Shell
      title={isCitizen ? "Emergency SOS Assistance" : "Citizen Emergency Requests (SOS Command)"}
      subtitle={
        isCitizen
          ? "Submit immediate distress requests and track live rescue response dispatch."
          : "Rapid triage, incident verification, and volunteer dispatch for high-priority distress calls."
      }
    >
      <div className="space-y-6">
        {/* ============================================================ */}
        {/* 1. ADMIN-ONLY VIEW: 4 KPI CARDS & CONTROLS BAR               */}
        {/* ============================================================ */}
        {!isCitizen && (
          <>
            {/* KPI CARDS */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs border-l-4 border-l-red-500">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-semibold">Active SOS Emergencies</span>
                  <AlertTriangle size={18} className="text-red-600" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-black text-red-600">{criticalCount}</span>
                  <span className="text-xs font-bold text-red-600">High Risk</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">Critical unresolved calls</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs border-l-4 border-l-orange-500">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-semibold">Pending Verification</span>
                  <Clock size={18} className="text-orange-600" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-black text-slate-900">{pendingCount}</span>
                  <span className="text-xs font-semibold text-orange-600">Awaiting review</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">Incoming citizen reports</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs border-l-4 border-l-blue-500">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-semibold">Dispatched / In-Progress</span>
                  <UserCheck size={18} className="text-blue-600" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-black text-blue-700">{inProgressCount}</span>
                  <span className="text-xs font-semibold text-blue-600">Field response active</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">Volunteers assigned</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs border-l-4 border-l-emerald-500">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-semibold">Safely Resolved</span>
                  <CheckCircle2 size={18} className="text-emerald-600" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-black text-emerald-600">{resolvedCount}</span>
                  <span className="text-xs text-slate-500">Victims safe</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">Successfully handled</p>
              </div>
            </div>

            {/* CONTROLS BAR (ADMIN ONLY) */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-lg p-3.5 shadow-xs">
              {/* Status Tabs */}
              <div className="flex flex-wrap items-center gap-1.5">
                {["ALL", "PENDING", "VERIFIED", "IN_PROGRESS", "RESOLVED"].map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                      statusFilter === st
                        ? "bg-[#0B1120] text-white"
                        : "bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {/* Search & Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search citizen or location..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 pr-3 py-1.5 rounded-md border border-slate-200 bg-white text-xs outline-none focus:border-orange-500 w-56"
                  />
                </div>

                <button
                  onClick={loadData}
                  disabled={loading}
                  className="px-3 py-2 rounded-md border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                </button>

                {!isSuperAdmin ? (
                  <button
                    onClick={() => setShowNewSOSModal(true)}
                    className="px-3.5 py-1.5 rounded-md bg-red-600 text-white text-xs font-bold hover:bg-red-700 flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Plus size={15} />
                    Submit SOS Request
                  </button>
                ) : (
                  <span className="px-3 py-1.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-600">
                    Super Admin Oversight (Generalized Report)
                  </span>
                )}
              </div>
            </div>
          </>
        )}

        {/* FEEDBACK BANNERS */}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 flex items-center gap-2.5">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        {sosSuccessMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800 flex items-center gap-2.5">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span className="font-semibold">{sosSuccessMsg}</span>
          </div>
        )}

        {/* ============================================================ */}
        {/* 2. CITIZEN-ONLY VIEW: PRIMARY SOS FORM & MY SOS HISTORY      */}
        {/* ============================================================ */}
        {isCitizen ? (
          <div className="space-y-6">
            {/* PRIMARY SECTION: PROMINENT "SUBMIT EMERGENCY SOS REQUEST" CARD */}
            <div className="bg-white border-2 border-red-500 rounded-xl p-5 sm:p-6 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-linear-to-r from-red-600 via-orange-500 to-red-600" />
              
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-red-100 text-red-600 flex items-center justify-center font-bold shrink-0">
                    <AlertTriangle size={22} className="animate-pulse" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-slate-900 tracking-wide uppercase">
                      Submit Emergency SOS Request
                    </h2>
                    <p className="text-xs text-slate-500">
                      Direct distress telemetry broadcast to NDRF, SDRF, and local rescue response dispatchers
                    </p>
                  </div>
                </div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-red-50 text-red-700 border border-red-200">
                  <span className="w-2 h-2 rounded-full bg-red-600 animate-ping" />
                  LIVE RESCUE DISPATCH DESK
                </div>
              </div>

              <form onSubmit={handleCreateSOS} className="mt-5 space-y-4 text-xs">
                {/* NAME & PHONE */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Citizen / Victim Full Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={sosName}
                      onChange={(e) => setSosName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full rounded-md border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-red-600 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Emergency Contact Phone <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={sosPhone}
                      onChange={(e) => setSosPhone(e.target.value)}
                      placeholder="+91 98XXX XXXXX"
                      className="w-full rounded-md border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-red-600 focus:outline-hidden"
                    />
                  </div>
                </div>

                {/* CATEGORY, SEVERITY, NUMBER OF PEOPLE */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Emergency Category</label>
                    <select
                      value={sosCategory}
                      onChange={(e) => setSosCategory(e.target.value as any)}
                      className="w-full rounded-md border border-slate-300 p-2.5 text-xs bg-white text-slate-900 focus:border-red-600 focus:outline-hidden"
                    >
                      <option value="Rescue">Rescue (Boat / Flood Evacuation)</option>
                      <option value="Medical">Medical / Urgent First-Aid</option>
                      <option value="Food & Water">Food & Drinking Water Needed</option>
                      <option value="Shelter">Emergency Evacuation Shelter</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Urgency / Severity</label>
                    <select
                      value={sosSeverity}
                      onChange={(e) => setSosSeverity(e.target.value as any)}
                      className="w-full rounded-md border border-slate-300 p-2.5 text-xs bg-white font-bold text-red-600 focus:border-red-600 focus:outline-hidden"
                    >
                      <option value="CRITICAL">CRITICAL (Life Threatening)</option>
                      <option value="HIGH">HIGH (Urgent Rescue)</option>
                      <option value="MEDIUM">MEDIUM (Moderate Assistance)</option>
                      <option value="LOW">LOW (Supply / Relief)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Number of People Trapped / In Distress</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={sosPeople}
                      onChange={(e) => setSosPeople(Number(e.target.value))}
                      className="w-full rounded-md border border-slate-300 p-2.5 text-xs text-slate-900 font-bold focus:border-red-600 focus:outline-hidden"
                    />
                  </div>
                </div>

                {/* LOCATION & GPS DETECT */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-700">
                      Current Distress Location / Landmark <span className="text-red-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={detectGps}
                      disabled={detectingGps}
                      className="text-[11px] font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1 cursor-pointer"
                    >
                      <MapPin size={12} />
                      {detectingGps ? "Detecting GPS..." : "Auto-detect My GPS Location"}
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={sosAddress}
                    onChange={(e) => setSosAddress(e.target.value)}
                    placeholder="Floor/Building, Street, Landmark, Thane West"
                    className="w-full rounded-md border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-red-600 focus:outline-hidden"
                  />
                </div>

                {/* NOTES */}
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Situation Description / Immediate Hazards</label>
                  <textarea
                    rows={2}
                    value={sosNotes}
                    onChange={(e) => setSosNotes(e.target.value)}
                    placeholder="Water rising rapidly, senior citizens or infants present, power grid failure..."
                    className="w-full rounded-md border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-red-600 focus:outline-hidden"
                  />
                </div>

                {/* ACTION BAR */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
                    Transmitting activates immediate responder alerts across nearby emergency shelters.
                  </div>
                  <button
                    type="submit"
                    disabled={submittingSos}
                    className="px-6 py-2.5 rounded-md bg-red-600 hover:bg-red-700 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {submittingSos ? (
                      <>
                        <RefreshCw size={14} className="animate-spin" /> Transmitting SOS...
                      </>
                    ) : (
                      <>
                        <AlertTriangle size={15} /> Transmit Emergency SOS
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* SECONDARY SECTION: MY SOS HISTORY */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-black text-sm text-slate-900 uppercase tracking-wide flex items-center gap-2">
                    <span>My SOS History</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-mono font-bold border border-slate-200">
                      {filteredRequests.length}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500">Live rescue coordination timeline for your distress requests</p>
                </div>
                <button
                  onClick={loadData}
                  disabled={loading}
                  className="px-3 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5 text-slate-700 cursor-pointer shadow-2xs"
                >
                  <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh Status
                </button>
              </div>

              {filteredRequests.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-slate-50 border border-slate-200 text-slate-400 grid place-items-center mx-auto">
                    <ShieldCheck size={24} className="text-emerald-600" />
                  </div>
                  <h4 className="font-bold text-slate-800 text-sm">
                    You have not raised any emergency SOS requests.
                  </h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    If you or someone nearby is in danger, use the form above to immediately request emergency rescue, medical aid, or relief assistance.
                  </p>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {filteredRequests.map((req) => {
                    const isCritical = req.severity === "CRITICAL";

                    return (
                      <div
                        key={req.id}
                        className={`rounded-xl border bg-white p-5 shadow-xs transition-all flex flex-col justify-between ${
                          isCritical ? "border-red-200" : "border-slate-200"
                        }`}
                      >
                        <div>
                          {/* Card Top */}
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-black text-slate-500">{req.id}</span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${
                                    req.severity === "CRITICAL"
                                      ? "bg-red-100 text-red-800 border-red-300"
                                      : req.severity === "HIGH"
                                      ? "bg-orange-100 text-orange-800 border-orange-300"
                                      : req.severity === "MEDIUM"
                                      ? "bg-yellow-100 text-yellow-800 border-yellow-300"
                                      : "bg-green-100 text-green-800 border-green-300"
                                  }`}
                                >
                                  {req.severity}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold">
                                  {req.category}
                                </span>
                              </div>
                              <h3 className="font-bold text-slate-900 mt-1.5 text-base">{req.citizen_name}</h3>
                            </div>

                            <span
                              className={`px-2.5 py-1 rounded text-xs font-bold border ${
                                req.status === "RESOLVED"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : req.status === "IN_PROGRESS"
                                  ? "bg-blue-50 text-blue-700 border-blue-200"
                                  : req.status === "VERIFIED"
                                  ? "bg-purple-50 text-purple-700 border-purple-200"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                              }`}
                            >
                              {req.status}
                            </span>
                          </div>

                          {/* Details */}
                          <div className="mt-3.5 space-y-1.5 text-xs text-slate-600">
                            <div className="flex items-center gap-2">
                              <MapPin size={14} className="text-slate-400 shrink-0" />
                              <span>{req.location?.address || req.district}</span>
                            </div>

                            <div className="flex items-center gap-4">
                              <div className="flex items-center gap-1.5">
                                <Phone size={13} className="text-slate-400" />
                                <span className="font-mono font-semibold text-slate-700">{req.phone}</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-slate-500">
                                <Users size={13} />
                                <span>{req.people_affected} people</span>
                              </div>
                            </div>

                            {req.notes && (
                              <div className="mt-2.5 p-2.5 rounded-md bg-slate-50 border border-slate-100 text-slate-700 text-xs italic">
                                "{req.notes}"
                              </div>
                            )}
                          </div>

                          {/* Responder Info */}
                          {req.assigned_volunteer_name && (
                            <div className="mt-3 p-2.5 rounded-md bg-blue-50 border border-blue-100 flex items-center justify-between text-xs">
                              <span className="text-blue-700 font-semibold flex items-center gap-1.5">
                                <UserCheck size={14} /> Assigned Responder:
                              </span>
                              <span className="font-bold text-blue-900">{req.assigned_volunteer_name}</span>
                            </div>
                          )}
                        </div>

                        {/* Live Tracking Status Stepper */}
                        <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-400">
                              Logged: {new Date(req.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                            <div className="flex items-center gap-1.5 font-mono">
                              <span className="text-slate-500 font-medium">Status:</span>
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase border ${
                                  req.status === "RESOLVED"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                    : req.status === "IN_PROGRESS"
                                    ? "bg-blue-50 text-blue-700 border-blue-300"
                                    : req.status === "VERIFIED"
                                    ? "bg-purple-50 text-purple-700 border-purple-300"
                                    : "bg-amber-50 text-amber-700 border-amber-300"
                                }`}
                              >
                                {req.status === "PENDING" && "Pending Dispatch"}
                                {req.status === "VERIFIED" && "Verified · Standby"}
                                {req.status === "IN_PROGRESS" && "Field Unit Dispatched"}
                                {req.status === "RESOLVED" && "Safely Evacuated"}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ============================================================ */
          /* 3. ADMIN REQUESTS LIST (DISPATCH & TRIAGE CONTROLS)          */
          /* ============================================================ */
          <div className="grid md:grid-cols-2 gap-4">
            {filteredRequests.map((req) => {
              const isCritical = req.severity === "CRITICAL";

              return (
                <div
                  key={req.id}
                  className={`rounded-xl border bg-white p-5 shadow-xs transition-all flex flex-col justify-between ${
                    isCritical ? "border-red-200 hover:border-red-300" : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div>
                    {/* Top Line */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-black text-slate-500">{req.id}</span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${
                              req.severity === "CRITICAL"
                                ? "bg-red-100 text-red-800 border-red-300"
                                : req.severity === "HIGH"
                                ? "bg-orange-100 text-orange-800 border-orange-300"
                                : req.severity === "MEDIUM"
                                ? "bg-yellow-100 text-yellow-800 border-yellow-300"
                                : "bg-green-100 text-green-800 border-green-300"
                            }`}
                          >
                            {req.severity}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold">
                            {req.category}
                          </span>
                        </div>
                        <h3 className="font-bold text-slate-900 mt-1.5 text-base">{req.citizen_name}</h3>
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded text-xs font-bold border ${
                          req.status === "RESOLVED"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : req.status === "IN_PROGRESS"
                            ? "bg-blue-50 text-blue-700 border-blue-200"
                            : req.status === "VERIFIED"
                            ? "bg-purple-50 text-purple-700 border-purple-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>

                    {/* Location & Details */}
                    <div className="mt-3.5 space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center gap-2">
                        <MapPin size={14} className="text-slate-400 shrink-0" />
                        <span>{req.location?.address || req.district}</span>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-1.5">
                          <Phone size={13} className="text-slate-400" />
                          <a href={`tel:${req.phone}`} className="font-semibold text-emerald-700 hover:underline">
                            {req.phone}
                          </a>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-500">
                          <Users size={13} />
                          <span>{req.people_affected} people in distress</span>
                        </div>
                      </div>

                      {req.notes && (
                        <div className="mt-2.5 p-2.5 rounded-md bg-slate-50 border border-slate-100 text-slate-700 text-xs italic">
                          "{req.notes}"
                        </div>
                      )}
                    </div>

                    {/* Assigned Responder Info */}
                    {req.assigned_volunteer_name && (
                      <div className="mt-3 p-2.5 rounded-md bg-blue-50 border border-blue-100 flex items-center justify-between text-xs">
                        <span className="text-blue-700 font-semibold flex items-center gap-1.5">
                          <UserCheck size={14} /> Assigned Field Worker:
                        </span>
                        <span className="font-bold text-blue-900">{req.assigned_volunteer_name}</span>
                      </div>
                    )}
                  </div>

                  {/* Status Action Buttons (FIELD AUTHORITIES ONLY; SUPER ADMIN SEES GENERALIZED RESOLUTION STATUS) */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">
                      {new Date(req.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>

                    {isSuperAdmin || !canDispatchSos ? (
                      <span className="text-[11px] font-semibold text-slate-600">
                        {req.status === "RESOLVED"
                          ? `Resolved (${req.assigned_volunteer_name || "Field Unit"})`
                          : req.status === "IN_PROGRESS"
                          ? `Active Response (${req.assigned_volunteer_name || "Field Unit"})`
                          : "Routed to Field Authorities"}
                      </span>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        {req.status === "PENDING" && (
                          <button
                            onClick={() => updateStatus(req.id, "VERIFIED")}
                            className="px-3 py-1 rounded bg-purple-700 text-white text-xs font-bold hover:bg-purple-800 cursor-pointer"
                          >
                            Verify Call
                          </button>
                        )}

                        {req.status !== "RESOLVED" && req.status !== "IN_PROGRESS" && (
                          <button
                            onClick={() => {
                              setSelectedRequest(req);
                              setShowAssignModal(true);
                            }}
                            className="px-3 py-1 rounded bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 flex items-center gap-1 cursor-pointer"
                          >
                            <UserCheck size={12} />
                            Assign Volunteer
                          </button>
                        )}

                        {req.status === "IN_PROGRESS" && (
                          <button
                            onClick={() => updateStatus(req.id, "RESOLVED")}
                            className="px-3 py-1 rounded bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 size={12} />
                            Mark Resolved
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ============================================================ */}
        {/* MODAL: ASSIGN VOLUNTEER (ADMIN ONLY)                          */}
        {/* ============================================================ */}
        {showAssignModal && !isCitizen && selectedRequest && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="font-bold text-base text-slate-900">Assign Field Volunteer</h3>
                <button onClick={() => setShowAssignModal(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                  ✕
                </button>
              </div>

              <div className="mt-3 p-3 bg-slate-50 rounded-lg border text-xs">
                <div className="font-bold text-slate-800">{selectedRequest.id}: {selectedRequest.citizen_name}</div>
                <div className="text-slate-500 mt-0.5">{selectedRequest.category} · {selectedRequest.location?.address}</div>
              </div>

              <form onSubmit={handleAssignSubmit} className="mt-4 space-y-3.5 text-xs">
                <div>
                  <label className="font-bold text-slate-700">Select Available Volunteer</label>
                  <select
                    required
                    value={selectedVolId}
                    onChange={(e) => setSelectedVolId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600 bg-white"
                  >
                    <option value="">-- Choose active volunteer --</option>
                    {volunteers.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.status}) - {v.phone}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-5 flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAssignModal(false)}
                    className="rounded-md border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!selectedVolId}
                    className="rounded-md bg-blue-600 px-5 py-2 font-bold text-white hover:bg-blue-700 disabled:opacity-40"
                  >
                    Dispatch Responder
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* MODAL: NEW SOS REQUEST (FOR ADMIN DIRECT ENTRY)              */}
        {/* ============================================================ */}
        {showNewSOSModal && !isCitizen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-600 animate-pulse" />
                  <h3 className="font-bold text-base text-slate-900">Submit Emergency Distress (SOS)</h3>
                </div>
                <button onClick={() => setShowNewSOSModal(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateSOS} className="mt-4 space-y-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700">Victim / Citizen Full Name</label>
                  <input
                    type="text"
                    required
                    value={sosName}
                    onChange={(e) => setSosName(e.target.value)}
                    placeholder="e.g. Ramesh Kulkarni"
                    className="mt-1 w-full rounded-md border border-slate-300 p-2.5 text-xs outline-none focus:border-red-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700">Contact Number</label>
                    <input
                      type="text"
                      required
                      value={sosPhone}
                      onChange={(e) => setSosPhone(e.target.value)}
                      placeholder="+91 98XXX XXXXX"
                      className="mt-1 w-full rounded-md border border-slate-300 p-2.5 text-xs outline-none focus:border-red-600"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700">People Trapped</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={sosPeople}
                      onChange={(e) => setSosPeople(Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-slate-300 p-2.5 text-xs outline-none focus:border-red-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700">Assistance Category</label>
                    <select
                      value={sosCategory}
                      onChange={(e) => setSosCategory(e.target.value as any)}
                      className="mt-1 w-full rounded-md border border-slate-300 p-2.5 text-xs outline-none focus:border-red-600 bg-white"
                    >
                      <option value="Rescue">Rescue (Boat/Swift)</option>
                      <option value="Medical">Medical Assistance</option>
                      <option value="Food & Water">Food & Drinking Water</option>
                      <option value="Shelter">Emergency Evacuation</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700">Severity</label>
                    <select
                      value={sosSeverity}
                      onChange={(e) => setSosSeverity(e.target.value as any)}
                      className="mt-1 w-full rounded-md border border-slate-300 p-2.5 text-xs outline-none focus:border-red-600 bg-white font-bold text-red-600"
                    >
                      <option value="CRITICAL">CRITICAL (Immediate)</option>
                      <option value="HIGH">HIGH (Urgent)</option>
                      <option value="MEDIUM">MEDIUM (Moderate)</option>
                      <option value="LOW">LOW (Standard)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700">Current Location / Address</label>
                  <input
                    type="text"
                    required
                    value={sosAddress}
                    onChange={(e) => setSosAddress(e.target.value)}
                    placeholder="Floor, Building, Landmark, Thane West"
                    className="mt-1 w-full rounded-md border border-slate-300 p-2.5 text-xs outline-none focus:border-red-600"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700">Situation Description / Notes</label>
                  <textarea
                    rows={2}
                    value={sosNotes}
                    onChange={(e) => setSosNotes(e.target.value)}
                    placeholder="Water rising, infants present, power down..."
                    className="mt-1 w-full rounded-md border border-slate-300 p-2 text-xs outline-none focus:border-red-600"
                  />
                </div>

                <div className="mt-5 flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewSOSModal(false)}
                    className="rounded-md border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-md bg-red-600 px-5 py-2 font-bold text-white hover:bg-red-700"
                  >
                    Transmit Emergency SOS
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
