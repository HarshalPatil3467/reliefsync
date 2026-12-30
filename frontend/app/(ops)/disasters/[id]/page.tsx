"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Shell } from "../../../../components/Shell";
import {
  ArrowLeft,
  Building2,
  Users,
  Package,
  AlertTriangle,
  UserCheck,
  FileText,
  RefreshCw,
  MapPin,
  CheckCircle2,
  ShieldAlert,
  Send,
  PowerOff,
} from "lucide-react";

export default function DisasterCommandCenterPage() {
  const params = useParams<{ id: string }>();
  const disasterId = params?.id;

  const [report, setReport] = useState<any>(null);
  const [officers, setOfficers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<"shelters" | "volunteers" | "inventory" | "requests">("shelters");

  // Role-Scoped Broadcast & Targeted Messaging
  const [msgFilterType, setMsgFilterType] = useState<"ALL" | "ALL_SHELTERS" | "SHELTER" | "INVENTORY" | "VOLUNTEER">("ALL");
  const [msgTargetId, setMsgTargetId] = useState("");
  const [msgTitle, setMsgTitle] = useState("");
  const [msgBody, setMsgBody] = useState("");
  const [roleMessages, setRoleMessages] = useState<any[]>([]);
  const [sendingRoleMsg, setSendingRoleMsg] = useState(false);

  // SitRep Form
  const [summary, setSummary] = useState("");
  const [sheltersNote, setSheltersNote] = useState("");
  const [peopleRescued, setPeopleRescued] = useState(0);
  const [peopleInShelters, setPeopleInShelters] = useState(0);
  const [volunteersOnGround, setVolunteersOnGround] = useState(0);
  const [urgentNeeds, setUrgentNeeds] = useState("");
  const [roadAccess, setRoadAccess] = useState("PARTIAL");
  const [newStatus, setNewStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Reassign officer (Super Admin)
  const [reassignId, setReassignId] = useState("");

  // Geo-Targeted Volunteer Messaging (Disaster Officer)
  const [geoMsgTitle, setGeoMsgTitle] = useState("Urgent Field Mobilization");
  const [geoMsgBody, setGeoMsgBody] = useState("");
  const [geoMsgRadius, setGeoMsgRadius] = useState(25);
  const [geoMsgDistrict, setGeoMsgDistrict] = useState("ALL");
  const [geoMsgSpec, setGeoMsgSpec] = useState("ALL");
  const [sendingGeoMsg, setSendingGeoMsg] = useState(false);
  const [geoMsgResult, setGeoMsgResult] = useState<string>("");
  const [volFilterSpec, setVolFilterSpec] = useState("ALL");
  const [volFilterGender, setVolFilterGender] = useState("ALL");
  const [volFilterWilling, setVolFilterWilling] = useState("ALL");

  // Officer Cross-Shelter Patient Search & Inquiry
  const [offSearchQuery, setOffSearchQuery] = useState("");
  const [offSearchResults, setOffSearchResults] = useState<any[]>([]);
  const [offSearched, setOffSearched] = useState(false);
  const [offInquiries, setOffInquiries] = useState<any[]>([]);

  // Adjustable Nearby Radius & Selected Shelters (Disaster Officer)
  const [radiusKm, setRadiusKm] = useState<number>(50);
  const [selectedShelterIds, setSelectedShelterIds] = useState<string[]>([]);
  const [partnerNgos, setPartnerNgos] = useState<any[]>([]);
  const [ngoSectorById, setNgoSectorById] = useState<Record<string, string>>({});
  const [ngoAssigningId, setNgoAssigningId] = useState<string>("");
  const [ngoAidRequests, setNgoAidRequests] = useState<any[]>([]);
  const [ngoReqType, setNgoReqType] = useState<"RELIEF_MATERIAL" | "NGO_VOLUNTEERS">("RELIEF_MATERIAL");
  const [ngoReqTitle, setNgoReqTitle] = useState("");
  const [ngoReqQty, setNgoReqQty] = useState(50);
  const [ngoReqTarget, setNgoReqTarget] = useState("");
  const [ngoReqSubmitting, setNgoReqSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const u = localStorage.getItem("reliefsync_user");
        if (u) setCurrentUser(JSON.parse(u));
      } catch {}
    }
    loadReport(radiusKm);
    loadOfficers();
  }, [disasterId]);

  async function loadReport(targetRadius = radiusKm) {
    if (!disasterId) return;
    setLoading(true);
    setError("");
    try {
      const [res, inqRes, msgRes, ngoRes, ngoReqRes] = await Promise.all([
        fetch(`/api/disasters/${disasterId}/ground-report?radius_km=${targetRadius}`),
        fetch("/api/shelters/patient-inquiries").catch(() => null),
        fetch(`/api/messages?role=incident_officer&disaster_id=${disasterId}`).catch(() => null),
        fetch(`/api/disasters/${disasterId}/ngos`).catch(() => null),
        fetch(`/api/disasters/${disasterId}/ngo-requests`).catch(() => null),
      ]);
      if (inqRes && inqRes.ok) {
        const iq = await inqRes.json();
        setOffInquiries(iq.items || []);
      }
      if (msgRes && msgRes.ok) {
        const mj = await msgRes.json();
        setRoleMessages(mj.items || []);
      }
      if (ngoRes && ngoRes.ok) {
        const nj = await ngoRes.json();
        const items = nj.items || [];
        setPartnerNgos(items);
        setNgoSectorById((prev) => {
          const next = { ...prev };
          for (const n of items) {
            if (!next[n.ngo_id] && n.assigned_sector_or_shelter) {
              next[n.ngo_id] = n.assigned_sector_or_shelter;
            }
          }
          return next;
        });
      }
      if (ngoReqRes && ngoReqRes.ok) {
        const nrj = await ngoReqRes.json();
        setNgoAidRequests(nrj.items || []);
      }
      if (!res.ok) throw new Error(`Failed to load ground report (HTTP ${res.status})`);
      const data = await res.json();
      setReport(data);
      setPeopleInShelters(data.summary?.total_occupancy || 0);
      setVolunteersOnGround(data.summary?.volunteers_on_duty || 0);
      setReassignId(data.disaster?.assigned_officer_id || "");
    } catch (err: any) {
      setError(err?.message || "Failed to load ground report");
    } finally {
      setLoading(false);
    }
  }

  async function loadOfficers() {
    try {
      const res = await fetch("/api/admin/officers");
      if (res.ok) {
        const json = await res.json();
        setOfficers(json.items || []);
      }
    } catch {}
  }

  async function handleAssignPartnerNgo(ngoId: string) {
    const sector = (ngoSectorById[ngoId] || "").trim();
    if (!sector || !disasterId) return;
    setNgoAssigningId(ngoId);
    try {
      const res = await fetch(`/api/disasters/${disasterId}/ngo-assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ngo_id: ngoId,
          sector_or_shelter: sector,
        }),
      });
      if (res.ok) {
        await loadReport(radiusKm);
      }
    } catch {}
    setNgoAssigningId("");
  }

  async function handleCreateNgoAidRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!ngoReqTitle.trim() || !ngoReqTarget.trim() || !disasterId) return;
    setNgoReqSubmitting(true);
    try {
      const res = await fetch(`/api/disasters/${disasterId}/ngo-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          request_type: ngoReqType,
          title: ngoReqTitle.trim(),
          quantity: Number(ngoReqQty) || 1,
          target_sector_or_shelter: ngoReqTarget.trim(),
          requested_by_name: currentUser?.name || "Incident Officer",
        }),
      });
      if (res.ok) {
        setNgoReqTitle("");
        setNgoReqTarget("");
        await loadReport(radiusKm);
      }
    } finally {
      setNgoReqSubmitting(false);
    }
  }

  async function handleVerifyNgoRequest(req: any) {
    const res = await fetch(`/api/ngo-requests/${req.id}/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ngo_id: req.accepted_by_ngo_id || "u_ngo",
        ngo_name: req.accepted_by_ngo_name || "Partner NGO",
        darpan_id: req.accepted_by_darpan_id || "MH/2021/0284711",
        action: "VERIFY_COMPLETE",
      }),
    });
    if (res.ok) {
      await loadReport(radiusKm);
    }
  }

  const disaster = report?.disaster;
  const isSuperAdmin = currentUser?.role === "super_admin" || currentUser?.role === "admin";
  const isAssignedOfficer =
    Boolean(currentUser?.id) &&
    Boolean(disaster?.assigned_officer_id) &&
    currentUser.id === disaster.assigned_officer_id;
  // Super Admin has oversight (view-only reports + officer assignment); ground operations belong to the assigned Officer-in-Charge
  const hasCommandAuthority = !isSuperAdmin && (isAssignedOfficer || currentUser?.role === "incident_officer" || currentUser?.role === "shelter_manager");

  async function handleSubmitSitRep(e: React.FormEvent) {
    e.preventDefault();
    if (!summary.trim() || !disasterId) return;
    setSubmitting(true);
    try {
      const actorRole = currentUser?.role || "admin";
      const res = await fetch(
        `/api/disasters/${disasterId}/ground-report?actor_role=${encodeURIComponent(actorRole)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            officer_id: currentUser?.id,
            officer_name: currentUser?.name,
            summary: summary.trim(),
            shelters_status_note: sheltersNote.trim() || undefined,
            people_rescued: Number(peopleRescued),
            people_in_shelters: Number(peopleInShelters),
            volunteers_on_ground: Number(volunteersOnGround),
            urgent_needs: urgentNeeds.trim() || undefined,
            road_accessibility: roadAccess,
            new_disaster_status: newStatus || undefined,
          }),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Failed to submit report");
      }
      setSummary("");
      setSheltersNote("");
      setUrgentNeeds("");
      setNewStatus("");
      loadReport();
    } catch (err: any) {
      alert(err.message || "Error submitting report");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReassignOfficer() {
    if (!reassignId || !disasterId) return;
    try {
      const res = await fetch(`/api/disasters/${disasterId}/assign-officer`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ officer_id: reassignId }),
      });
      if (!res.ok) throw new Error("Failed to reassign officer");
      loadReport();
    } catch (err: any) {
      alert(err.message || "Failed to reassign officer");
    }
  }

  async function updateShelterBeds(shelterId: string, delta: number) {
    try {
      const res = await fetch(`/api/shelters/${shelterId}/beds`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ occupancy_change: delta }),
      });
      if (res.ok) loadReport();
    } catch {}
  }

  async function handleSendVolunteerGeoMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!disasterId || !geoMsgBody.trim()) return;
    setSendingGeoMsg(true);
    setGeoMsgResult("");
    try {
      const res = await fetch(`/api/disasters/${disasterId}/message-volunteers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: geoMsgTitle.trim() || `Field Dispatch: ${disaster?.name}`,
          message: geoMsgBody.trim(),
          radius_km: Number(geoMsgRadius) || 25,
          district: geoMsgDistrict === "ALL" ? undefined : geoMsgDistrict,
          specialization: geoMsgSpec === "ALL" ? undefined : geoMsgSpec,
          sender_id: currentUser?.id,
          sender_name: currentUser?.name || disaster?.assigned_officer_name,
          actor_role: currentUser?.role || "incident_officer",
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Failed to send message");
      }
      const json = await res.json();
      setGeoMsgResult(
        `Sent to ${json.matched_count} volunteer(s) within ${geoMsgRadius} km!`
      );
      setGeoMsgBody("");
    } catch (err: any) {
      alert(err.message || "Failed to send volunteer message");
    } finally {
      setSendingGeoMsg(false);
    }
  }

  async function handleTerminateFromCommand() {
    if (!disasterId || !disaster) return;
    const reason = window.prompt(
      `Terminate "${disaster.name}"? Enter closing reason:`,
      "Operations completed and area declared safe."
    );
    if (reason === null) return;
    try {
      const res = await fetch(`/api/disasters/${disasterId}/terminate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: reason.trim() || "Operations completed and area declared safe.",
          terminated_by: currentUser?.id || currentUser?.name || "admin",
          actor_role: currentUser?.role || "admin",
          notify_stakeholders: true,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Failed to terminate disaster");
      }
      loadReport();
    } catch (err: any) {
      alert(err.message || "Failed to terminate disaster");
    }
  }

  return (
    <Shell
      title={disaster ? `Command Center: ${disaster.name}` : "Incident Command Center"}
      subtitle="On-ground authority view: nearby shelters, deployed volunteers, warehouse stock, citizen requests, and live SitReps."
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/disasters"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft size={14} />
            Back to Disasters
          </Link>
          <div className="flex items-center gap-2">
            {(isSuperAdmin || isAssignedOfficer) && disaster && disaster.status !== "TERMINATED" && (
              <button
                onClick={handleTerminateFromCommand}
                className="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 flex items-center gap-1.5 shadow-sm"
              >
                <PowerOff size={14} />
                Terminate Event
              </button>
            )}
            <button
              onClick={() => loadReport(radiusKm)}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh Ground Telemetry
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {disaster &&
        currentUser?.role === "incident_officer" &&
        (disaster.status === "TERMINATED" ||
          disaster.status === "RESOLVED" ||
          (disaster.assigned_officer_id && disaster.assigned_officer_id !== currentUser?.id)) ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3 shadow-xs">
            <CheckCircle2 size={28} className="mx-auto text-emerald-600" />
            <h3 className="font-bold text-base text-slate-900">
              {disaster.status === "TERMINATED" || disaster.status === "RESOLVED"
                ? "Disaster Event Settled — Command Closed"
                : "Restricted — Not Assigned to Your Command"}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {disaster.status === "TERMINATED" || disaster.status === "RESOLVED"
                ? "This disaster has been terminated/settled by Super Admin. Your officer account is now on standby."
                : "You can only view the active disaster command center assigned to you."}
            </p>
            <Link
              href="/disasters"
              className="inline-block px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
            >
              Return to My Standby Dashboard
            </Link>
          </div>
        ) : disaster && (
          <>
            {/* OFFICER AUTHORITY BANNER */}
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-red-600 text-white uppercase">
                    {disaster.severity} · {disaster.type}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-600 text-white uppercase">
                    {disaster.status}
                  </span>
                  <span className="text-xs text-slate-500 flex items-center gap-1">
                    <MapPin size={12} /> {disaster.district}, {disaster.state}
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900 flex items-center gap-2 pt-1">
                  <UserCheck size={16} className="text-indigo-700" />
                  Officer-in-Charge:{" "}
                  <span className="text-indigo-800">
                    {disaster.assigned_officer_name || "Unassigned"}
                  </span>
                  {disaster.assigned_officer_phone && (
                    <span className="text-xs font-mono text-slate-600">
                      ({disaster.assigned_officer_phone})
                    </span>
                  )}
                </div>
              </div>

              {isSuperAdmin && (
                <div className="flex items-center gap-2">
                  <select
                    value={reassignId}
                    onChange={(e) => setReassignId(e.target.value)}
                    className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">-- Change Officer --</option>
                    {officers.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} ({o.district || "HQ"})
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleReassignOfficer}
                    className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    Assign
                  </button>
                </div>
              )}
            </div>

            {/* KPI SUMMARY */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Building2 size={14} className="text-blue-600" /> Nearby Shelters
                </div>
                <div className="mt-1 text-2xl font-extrabold text-slate-900">
                  {report.summary?.shelters_count ?? 0}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {report.summary?.total_occupancy ?? 0} / {report.summary?.total_capacity ?? 0} beds occupied
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Users size={14} className="text-emerald-600" /> Nearby Volunteers
                </div>
                <div className="mt-1 text-2xl font-extrabold text-slate-900">
                  {report.summary?.volunteers_count ?? 0}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {report.summary?.volunteers_on_duty ?? 0} currently on duty
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Package size={14} className="text-amber-600" /> Nearby Stock Items
                </div>
                <div className="mt-1 text-2xl font-extrabold text-slate-900">
                  {report.summary?.inventory_items_count ?? 0}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Within {radiusKm} km radius</div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <AlertTriangle size={14} className="text-red-600" /> Citizen Requests
                </div>
                <div className="mt-1 text-2xl font-extrabold text-slate-900">
                  {report.summary?.citizen_requests_count ?? 0}
                </div>
                <div className="text-[11px] text-red-600 font-semibold mt-0.5">
                  {report.summary?.pending_requests_count ?? 0} pending action
                </div>
              </div>
            </div>

            {/* MAIN OPERATIONS PANEL (SHELTERS / VOLUNTEERS / INVENTORY / REQUESTS / MESSAGING & SITREP) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3">
                {(["shelters", "volunteers", "inventory", "requests"] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize transition ${
                      activeTab === tab
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

                {activeTab === "shelters" && (
                  <div className="space-y-4">
                    {/* ADJUSTABLE DISTANCE FILTER FOR NEARBY SHELTERS */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-slate-800">
                          Nearby Search Radius (Shelters, Volunteers, Stock, Requests):{" "}
                          <span className="text-indigo-700 font-mono">{radiusKm} km</span>
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-[11px] text-slate-500 font-mono">1 km</span>
                        <input
                          type="range"
                          min={1}
                          max={500}
                          step={1}
                          value={Math.min(500, Math.max(1, radiusKm || 1))}
                          onChange={(e) => setRadiusKm(Number(e.target.value))}
                          onMouseUp={() => loadReport(radiusKm)}
                          onTouchEnd={() => loadReport(radiusKm)}
                          className="flex-1 min-w-[140px] accent-indigo-600"
                        />
                        <span className="text-[11px] text-slate-500 font-mono">500 km</span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            max={2000}
                            value={radiusKm}
                            onChange={(e) => setRadiusKm(Math.max(1, Number(e.target.value) || 1))}
                            className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-mono font-bold text-slate-900"
                            aria-label="Search radius in km"
                          />
                          <span className="text-[11px] font-bold text-slate-600">km</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => loadReport(radiusKm)}
                          className="px-3 py-1 rounded-lg bg-slate-900 text-white font-bold hover:bg-slate-800"
                        >
                          Apply
                        </button>
                      </div>
                      {selectedShelterIds.length > 0 && (
                        <div className="text-[11px] font-bold text-emerald-700">
                          {selectedShelterIds.length} shelter(s) selected for this disaster response
                        </div>
                      )}
                    </div>

                    {/* CROSS-SHELTER PATIENT SEARCH & INQUIRY (DISASTER MANAGER) */}
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-2.5 text-xs">
                      <div className="font-bold text-indigo-950">
                        Search Patients Across All Shelters &amp; Inquire
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={offSearchQuery}
                          onChange={(e) => setOffSearchQuery(e.target.value)}
                          placeholder="Search patient name or phone across all shelters..."
                          className="flex-1 min-w-[200px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await fetch(`/api/refugees/search?q=${encodeURIComponent(offSearchQuery)}`);
                            if (r.ok) {
                              const d = await r.json();
                              setOffSearchResults(d.items || []);
                              setOffSearched(true);
                            }
                          }}
                          className="rounded-lg bg-slate-900 text-white font-bold px-3.5 py-1.5 text-xs hover:bg-slate-800"
                        >
                          Search All Shelters
                        </button>
                      </div>
                      {offSearched && (
                        <div className="space-y-2">
                          {offSearchResults.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                              {offSearchResults.map((r) => (
                                <span key={r.id} className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-900 font-semibold">
                                  <strong>{r.patient_name}</strong> · {r.shelter_name} ({r.bed_number}) — AVAILABLE
                                </span>
                              ))}
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                              <span>No match for &ldquo;{offSearchQuery}&rdquo; in bed logs.</span>
                              {offSearchQuery.trim() && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await fetch("/api/shelters/patient-inquiries", {
                                      method: "POST",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({
                                        from_id: disasterId,
                                        from_name: `Officer ${report?.disaster?.assigned_officer_name || "Command"}`,
                                        from_role: "incident_officer",
                                        to_shelter_id: "ALL",
                                        patient_name: offSearchQuery.trim(),
                                      }),
                                    });
                                    loadReport(radiusKm);
                                  }}
                                  className="px-3 py-1 rounded-lg bg-indigo-600 text-white font-bold hover:bg-indigo-700"
                                >
                                  Ask All Shelters
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      {offInquiries.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1 border-t border-indigo-100">
                          {offInquiries.slice(0, 4).map((iq) => (
                            <span key={iq.id} className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px]">
                              <strong>{iq.patient_name}</strong>:{" "}
                              <span className={iq.status === "AVAILABLE_HERE" ? "text-emerald-700 font-bold" : "text-slate-600"}>
                                {iq.status === "AVAILABLE_HERE" ? `AVAILABLE at ${iq.responding_shelter_name}` : iq.status}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {(report.shelters || []).length === 0 ? (
                      <div className="text-xs text-slate-400 py-6 text-center">
                        No shelters found within {radiusKm} km. Try increasing the distance slider above.
                      </div>
                    ) : (
                      report.shelters.map((s: any) => {
                        const isPicked = selectedShelterIds.includes(s.id);
                        return (
                          <div
                            key={s.id}
                            className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs transition ${
                              isPicked ? "border-emerald-400 bg-emerald-50/40" : "border-slate-200"
                            }`}
                          >
                            <div>
                              <div className="font-bold text-slate-900 flex items-center gap-2">
                                <span>{s.name}</span>
                                {isPicked && (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                                    SELECTED
                                  </span>
                                )}
                              </div>
                              <div className="text-slate-500">
                                {s.district} ·{" "}
                                {s.distance_km !== null && s.distance_km !== undefined
                                  ? `${s.distance_km} km away`
                                  : "Same district"}{" "}
                                · <span className="font-semibold">{s.status}</span>
                              </div>
                              {(s.occupants || []).length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {(s.occupants || []).map((occ: any) => (
                                    <span
                                      key={occ.id}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-[10px] font-semibold text-indigo-900"
                                      title={`${occ.room_name} · ${occ.condition}`}
                                    >
                                      <span className="font-mono font-bold text-indigo-700">{occ.bed_number}</span>
                                      <span>{occ.patient_name}</span>
                                      <span className={`px-1 rounded text-[9px] font-bold ${
                                        occ.condition === "CRITICAL" ? "bg-red-100 text-red-700" : "bg-white text-slate-600"
                                      }`}>
                                        {occ.condition}
                                      </span>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="text-right">
                                <div className="font-bold text-slate-800">
                                  {s.occupancy} / {s.capacity} occupied
                                </div>
                                <div className="text-[11px] text-emerald-700 font-semibold">
                                  {s.available_beds} beds free
                                </div>
                              </div>
                              {hasCommandAuthority && (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedShelterIds((prev) =>
                                        prev.includes(s.id)
                                          ? prev.filter((id) => id !== s.id)
                                          : [...prev, s.id]
                                      )
                                    }
                                    className={`px-2.5 py-1 rounded-lg font-bold border ${
                                      isPicked
                                        ? "bg-emerald-700 text-white border-emerald-700"
                                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                                    }`}
                                  >
                                    {isPicked ? "Selected" : "Select Shelter"}
                                  </button>
                                  <button
                                    onClick={() => updateShelterBeds(s.id, -5)}
                                    className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-bold"
                                  >
                                    -5
                                  </button>
                                  <button
                                    onClick={() => updateShelterBeds(s.id, 5)}
                                    className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-bold"
                                  >
                                    +5
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {activeTab === "volunteers" && (
                  <div className="space-y-4">
                    {/* AREA-WISE VOLUNTEER SUMMARY */}
                    {(() => {
                      const areaCounts: Record<string, number> = {};
                      (report.volunteers || []).forEach((v: any) => {
                        const d = v.district || "Unknown";
                        areaCounts[d] = (areaCounts[d] || 0) + 1;
                      });
                      const entries = Object.entries(areaCounts);
                      return entries.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setGeoMsgDistrict("ALL")}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                              geoMsgDistrict === "ALL"
                                ? "bg-slate-900 text-white border-slate-900"
                                : "bg-slate-50 text-slate-700 border-slate-200"
                            }`}
                          >
                            All Areas ({report.volunteers.length})
                          </button>
                          {entries.map(([areaName, cnt]) => (
                            <button
                              key={areaName}
                              type="button"
                              onClick={() => setGeoMsgDistrict(areaName)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                                geoMsgDistrict === areaName
                                  ? "bg-indigo-600 text-white border-indigo-600"
                                  : "bg-indigo-50 text-indigo-800 border-indigo-200"
                              }`}
                            >
                              {areaName}: {cnt}
                            </button>
                          ))}
                        </div>
                      ) : null;
                    })()}

                    {/* DEPLOY AVAILABLE VOLUNTEERS FILTERS */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-800">Deploy Available Volunteers:</span>
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={volFilterSpec}
                          onChange={(e) => setVolFilterSpec(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                        >
                          <option value="ALL">All Specialists</option>
                          <option value="MEDICAL">Medical (Doctor / Paramedic / Nurse / First Aid)</option>
                          <option value="RESCUE">Rescue / Logistics</option>
                        </select>
                        <select
                          value={volFilterGender}
                          onChange={(e) => setVolFilterGender(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                        >
                          <option value="ALL">All Genders</option>
                          <option value="Female">Women Volunteers</option>
                          <option value="Male">Male Volunteers</option>
                        </select>
                        <select
                          value={volFilterWilling}
                          onChange={(e) => setVolFilterWilling(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                        >
                          <option value="ALL">All Willingness</option>
                          <option value="ON_FIELD">Willing: On-Field</option>
                          <option value="SHELTER_OR_INVENTORY">Indoor / Women Safety Depot</option>
                        </select>
                      </div>
                    </div>

                    {(report.volunteers || []).length === 0 ? (
                      <div className="text-xs text-slate-400 py-6 text-center">No volunteers found within {radiusKm} km.</div>
                    ) : (
                      report.volunteers
                        .filter((v: any) => geoMsgDistrict === "ALL" || (v.district || "") === geoMsgDistrict)
                        .filter((v: any) => {
                          if (volFilterGender !== "ALL" && (v.gender || "Other").toLowerCase() !== volFilterGender.toLowerCase()) return false;
                          const will = (v.willingness || "ON_FIELD").toUpperCase();
                          if (volFilterWilling !== "ALL" && will !== volFilterWilling) return false;
                          if (volFilterSpec === "MEDICAL") {
                            const txt = `${v.specialization || ""} ${(v.skills || []).join(" ")}`.toLowerCase();
                            return /doctor|paramedic|nurse|medical|first aid|triage/.test(txt);
                          }
                          if (volFilterSpec === "RESCUE") {
                            const txt = `${v.specialization || ""} ${(v.skills || []).join(" ")}`.toLowerCase();
                            return /rescue|boat|logistics|crowd|evacuation/.test(txt);
                          }
                          return true;
                        })
                        .map((v: any) => {
                          const isIndoorOnly = (v.willingness || "ON_FIELD").toUpperCase() === "SHELTER_OR_INVENTORY";
                          return (
                          <div key={v.id} className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div>
                              <div className="font-bold text-slate-900">
                                {v.name}{" "}
                                {v.specialization && (
                                  <span className="ml-1.5 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                                    {v.specialization}
                                  </span>
                                )}
                                <span className={`ml-1.5 px-2 py-0.5 rounded text-[10px] font-bold ${
                                  isIndoorOnly ? "bg-purple-50 text-purple-700" : "bg-emerald-50 text-emerald-700"
                                }`}>
                                  {isIndoorOnly ? "Indoor / Women Safety" : "On-Field Willing"}
                                </span>
                              </div>
                              <div className="text-slate-500 mt-0.5">
                                {v.phone} · {v.district} ·{" "}
                                {v.distance_km !== null && v.distance_km !== undefined
                                  ? `${v.distance_km} km away`
                                  : "Same district"}
                                {v.deployment_mode ? ` · Mode: ${v.deployment_mode}` : ""}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {!isIndoorOnly && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const r = await fetch(`/api/disasters/${disasterId}/deploy-volunteer`, {
                                      method: "POST",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({ volunteer_id: v.id, mode: "ON_FIELD" }),
                                    });
                                    if (!r.ok) {
                                      const e = await r.json().catch(() => ({}));
                                      alert(e.detail || "Failed to deploy");
                                    } else {
                                      loadReport(radiusKm);
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[11px] hover:bg-emerald-700"
                                >
                                  Deploy On-Field
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={async () => {
                                  const r = await fetch(`/api/disasters/${disasterId}/deploy-volunteer`, {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ volunteer_id: v.id, mode: "INVENTORY_SAFETY" }),
                                  });
                                  if (!r.ok) {
                                    const e = await r.json().catch(() => ({}));
                                    alert(e.detail || "Failed to deploy");
                                  } else {
                                    loadReport(radiusKm);
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-purple-600 text-white font-bold text-[11px] hover:bg-purple-700"
                              >
                                Deploy to Inventory (Women Safety)
                              </button>
                            </div>
                          </div>
                          );
                        })
                    )}

                    {/* Partner NGOs (Opted-In Units) */}
                    <div className="mt-5 pt-4 border-t border-slate-200">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                            Partner NGOs (Opted-In Units)
                          </h4>
                          <p className="text-[11px] text-slate-500">
                            Self-managed NGO relief units opted into this disaster. Private NGO members stay inside their own unit roster.
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                          {partnerNgos.length} Unit{partnerNgos.length === 1 ? "" : "s"}
                        </span>
                      </div>

                      {partnerNgos.length === 0 ? (
                        <div className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-xl border border-slate-100">
                          No Partner NGOs have opted into this disaster yet.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {partnerNgos.map((ngo: any) => (
                            <div
                              key={ngo.ngo_id}
                              className="p-3 rounded-xl border border-indigo-100 bg-indigo-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-bold text-slate-900">{ngo.ngo_name}</span>
                                  <span className="px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-700 text-[10px] font-bold">
                                    {ngo.team_size} members · {ngo.support_type}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold uppercase">
                                    {ngo.status || "ACTIVE"}
                                  </span>
                                </div>
                                {ngo.supply_pledge && (
                                  <div className="text-[11px] text-slate-600 mt-1">
                                    Pledge: {ngo.supply_pledge}
                                  </div>
                                )}
                                {ngo.assigned_sector_or_shelter && (
                                  <div className="text-[11px] font-semibold text-indigo-700 mt-1">
                                    Assigned Sector / Shelter: {ngo.assigned_sector_or_shelter}
                                  </div>
                                )}
                              </div>

                              {hasCommandAuthority && (
                                <div className="flex items-center gap-2 shrink-0">
                                  <input
                                    type="text"
                                    placeholder="Sector / Shelter name..."
                                    value={ngoSectorById[ngo.ngo_id] || ""}
                                    onChange={(e) =>
                                      setNgoSectorById((prev) => ({
                                        ...prev,
                                        [ngo.ngo_id]: e.target.value,
                                      }))
                                    }
                                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-800 w-44"
                                  />
                                  <button
                                    type="button"
                                    disabled={ngoAssigningId === ngo.ngo_id || !(ngoSectorById[ngo.ngo_id] || "").trim()}
                                    onClick={() => handleAssignPartnerNgo(ngo.ngo_id)}
                                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-50"
                                  >
                                    {ngoAssigningId === ngo.ngo_id ? "Assigning..." : "Assign Unit"}
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Government -> NGO Aid Requests */}
                      <div className="mt-5 pt-4 border-t border-slate-200 space-y-3">
                        <div>
                          <h5 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                            Request Relief Material or Support Team from Partner NGOs
                          </h5>
                          <p className="text-[11px] text-slate-500">
                            Broadcast a unit-level need to Partner NGOs and track fulfillment.
                          </p>
                        </div>

                        {hasCommandAuthority && (
                          <form onSubmit={handleCreateNgoAidRequest} className="grid sm:grid-cols-12 gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
                            <select
                              value={ngoReqType}
                              onChange={(e) => setNgoReqType(e.target.value as any)}
                              className="sm:col-span-3 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                            >
                              <option value="RELIEF_MATERIAL">Relief Material</option>
                              <option value="NGO_VOLUNTEERS">NGO Support Team</option>
                            </select>
                            <input
                              type="text"
                              required
                              placeholder={ngoReqType === "NGO_VOLUNTEERS" ? "e.g. Medical Support Volunteers" : "e.g. Hygiene Kits / Blankets"}
                              value={ngoReqTitle}
                              onChange={(e) => setNgoReqTitle(e.target.value)}
                              className="sm:col-span-4 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <input
                              type="number"
                              min={1}
                              value={ngoReqQty}
                              onChange={(e) => setNgoReqQty(Number(e.target.value))}
                              className="sm:col-span-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                            />
                            <input
                              type="text"
                              required
                              placeholder="Target Shelter / Sector"
                              value={ngoReqTarget}
                              onChange={(e) => setNgoReqTarget(e.target.value)}
                              className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <button
                              type="submit"
                              disabled={ngoReqSubmitting}
                              className="sm:col-span-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold px-3 py-1.5 disabled:opacity-50"
                            >
                              {ngoReqSubmitting ? "Sending..." : "Request NGO"}
                            </button>
                          </form>
                        )}

                        {ngoAidRequests.length > 0 && (
                          <div className="space-y-2">
                            {ngoAidRequests.map((req: any) => (
                              <div key={req.id} className="p-3 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div>
                                  <div className="font-bold text-slate-900">
                                    {req.quantity}x {req.title}{" "}
                                    <span className="text-[10px] font-semibold text-indigo-600 ml-1">
                                      ({req.request_type === "NGO_VOLUNTEERS" ? "NGO Team" : "Material"})
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    Target: {req.target_sector_or_shelter}
                                    {req.accepted_by_ngo_name ? ` · Accepted by ${req.accepted_by_ngo_name}` : ""}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                                    {req.status}
                                  </span>
                                  {hasCommandAuthority && req.status === "DELIVERED" && (
                                    <button
                                      type="button"
                                      onClick={() => handleVerifyNgoRequest(req)}
                                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                                    >
                                      Confirm Fulfilled
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === "inventory" && (
                  <div className="space-y-3">
                    {(report.inventory || []).length === 0 ? (
                      <div className="text-xs text-slate-400 py-6 text-center">No inventory warehouses found within {radiusKm} km.</div>
                    ) : (
                      report.inventory.map((inv: any) => (
                        <div key={inv.id} className="rounded-xl border border-slate-200 p-3.5 flex items-center justify-between text-xs">
                          <div>
                            <div className="font-bold text-slate-900">{inv.name} ({inv.category})</div>
                            <div className="text-slate-500">
                              {inv.warehouse_location} · {inv.distance_km !== null && inv.distance_km !== undefined ? `${inv.distance_km} km away` : inv.district}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-slate-800">{inv.available} {inv.unit}</div>
                            <div className="text-[11px] text-slate-500">{inv.status}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {activeTab === "requests" && (
                  <div className="space-y-3">
                    {(report.citizen_requests || []).length === 0 ? (
                      <div className="text-xs text-slate-400 py-6 text-center">No citizen help requests within {radiusKm} km.</div>
                    ) : (
                      report.citizen_requests.map((r: any) => (
                        <div key={r.id} className="rounded-xl border border-slate-200 p-3.5 flex items-center justify-between text-xs">
                          <div>
                            <div className="font-bold text-slate-900">{r.citizen_name} · {r.need_type}</div>
                            <div className="text-slate-500">
                              {r.address || r.district} · {r.distance_km !== null && r.distance_km !== undefined ? `${r.distance_km} km away` : ""}
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 font-bold text-amber-800">
                            {r.status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}

            </div>
          </>
        )}
      </div>
    </Shell>
  );
}
