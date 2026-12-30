"use client";

import { useEffect, useState, useMemo } from "react";
import { Shell } from "../../../components/Shell";
import Link from "next/link";
import {
  Users,
  Briefcase,
  CheckCircle2,
  Phone,
  MapPin,
  Clock,
  AlertTriangle,
  Play,
  Navigation,
  ShieldCheck,
  RefreshCw,
  Activity,
  HeartHandshake,
  Compass,
  ArrowRight,
  UserCheck,
  Radio,
  Flame,
  Check,
} from "lucide-react";

type VolunteerTask = {
  id: string;
  citizen_name: string;
  phone: string;
  category: string;
  severity: string;
  status: string;
  people_affected: number;
  location: { address: string; lat: number; lng: number };
  notes?: string;
  created_at: string;
};

export default function VolunteerDashboard() {
  const [volunteerName, setVolunteerName] = useState("Priya Shinde");
  const [volunteerId, setVolunteerId] = useState("v1");
  const [volunteerPhone, setVolunteerPhone] = useState("+91 91373 69097");
  const [district, setDistrict] = useState("Thane");
  const [skills, setSkills] = useState<string[]>(["First Aid", "Swift Boat Rescue", "Paramedic"]);
  const [dutyStatus, setDutyStatus] = useState<"AVAILABLE" | "ON_DUTY" | "INACTIVE">("ON_DUTY");
  const [tasks, setTasks] = useState<VolunteerTask[]>([]);
  const [openRequests, setOpenRequests] = useState<VolunteerTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [roomLoadError, setRoomLoadError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Assigned Shelter Room & Storage Access State
  const [assignedRooms, setAssignedRooms] = useState<any[]>([]);
  const [assignedShelters, setAssignedShelters] = useState<any[]>([]);
  const [roomBeds, setRoomBeds] = useState<any[]>([]);
  const [disasterInvitations, setDisasterInvitations] = useState<any[]>([]);
  const [hasStorageAccess, setHasStorageAccess] = useState(false);
  const [isShelterOrInventoryDeployed, setIsShelterOrInventoryDeployed] = useState(false);
  const [volWillingness, setVolWillingness] = useState("ON_FIELD");
  const [pendingExitStatus, setPendingExitStatus] = useState<"AVAILABLE" | "INACTIVE" | null>(null);
  const [exitPassword, setExitPassword] = useState("");
  const [exitError, setExitError] = useState("");
  const [exitingDeployment, setExitingDeployment] = useState(false);
  const [volMsgTarget, setVolMsgTarget] = useState<"SHELTER_MANAGER" | "VOLUNTEER">("SHELTER_MANAGER");
  const [volMsgBody, setVolMsgBody] = useState("");
  const [volMessages, setVolMessages] = useState<any[]>([]);
  const [storageItems, setStorageItems] = useState<any[]>([]);
  const [materialRequests, setMaterialRequests] = useState<any[]>([]);
  const [bedInputs, setBedInputs] = useState<Record<string, string>>({});
  const [patientName, setPatientName] = useState("");
  const [patientBedNo, setPatientBedNo] = useState("");
  const [patientAge, setPatientAge] = useState("");
  const [patientGender, setPatientGender] = useState("Male");
  const [patientContact, setPatientContact] = useState("");
  const [patientCondition, setPatientCondition] = useState("STABLE");
  const [reqRoomId, setReqRoomId] = useState("");
  const [reqItemName, setReqItemName] = useState("Food Ration Kits");
  const [reqQty, setReqQty] = useState(10);
  const [reqNotes, setReqNotes] = useState("");

  useEffect(() => {
    // 1. Read logged in user details from localStorage
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("reliefsync_user");
      if (stored) {
        try {
          const u = JSON.parse(stored);
          if (u.name) setVolunteerName(u.name);
          if (u.volunteer_id) setVolunteerId(u.volunteer_id);
          else if (u.id) setVolunteerId(u.id);

          if (u.phone) setVolunteerPhone(u.phone);
          if (u.district) setDistrict(u.district);
          if (u.skills && Array.isArray(u.skills) && u.skills.length > 0) {
            setSkills(u.skills);
          }
        } catch (e) {
          console.error("Error reading stored volunteer user:", e);
        }
      }
      setAuthReady(true);
    }
  }, []);

  async function loadData() {
    setLoading(true);
    setRoomLoadError(null);
    try {
      // Load volunteer profile & assigned tasks
      const volTarget = volunteerId || "v1";
      const [volRes, reqsRes, roomRes, msgRes] = await Promise.allSettled([
        fetch(`/api/volunteers/${volTarget}`),
        fetch(`/api/emergency-requests`),
        fetch(`/api/volunteers/${volTarget}/my-room`),
        fetch(`/api/messages?role=volunteer&user_id=${volTarget}`),
      ]);
      if (msgRes.status === "fulfilled" && msgRes.value.ok) {
        const mj = await msgRes.value.json();
        setVolMessages(mj.items || []);
      }

      if (roomRes.status === "fulfilled" && roomRes.value.ok) {
        const rJson = await roomRes.value.json();
        const rms = rJson.assigned_rooms || [];
        setAssignedRooms(rms);
        setAssignedShelters(rJson.shelters || []);
        setRoomBeds(rJson.beds || []);
        setDisasterInvitations(rJson.disaster_invitations || []);
        setHasStorageAccess(Boolean(rJson.has_storage_access));
        setIsShelterOrInventoryDeployed(Boolean(rJson.is_shelter_or_inventory_deployed));
        if (rJson.volunteer_profile?.willingness) {
          setVolWillingness(rJson.volunteer_profile.willingness);
        }
        setStorageItems(rJson.storage_items || []);
        setMaterialRequests(rJson.material_requests || []);
        const nextBeds: Record<string, string> = {};
        rms.forEach((r: any) => {
          nextBeds[r.id] = String(r.filled_beds ?? 0);
        });
        setBedInputs(nextBeds);
        if (rms.length > 0 && !reqRoomId) {
          setReqRoomId(rms[0].id);
        }
        if ((rJson.storage_items || []).length > 0) {
          setReqItemName(rJson.storage_items[0].item_name);
        }
      } else {
        setRoomLoadError("Unable to load assigned shelter/room details. Click Sync Tasks to retry.");
      }

      if (volRes.status === "fulfilled" && volRes.value.ok) {
        const json = await volRes.value.json();
        const vol = json.data;
        if (vol) {
          if (vol.status) setDutyStatus(vol.status);
          if (vol.name && !volunteerName) setVolunteerName(vol.name);
          if (vol.skills && vol.skills.length > 0) setSkills(vol.skills);
          setTasks(vol.task_details || []);
        }
      }

      if (reqsRes.status === "fulfilled" && reqsRes.value.ok) {
        const json = await reqsRes.value.json();
        const allItems: any[] = json.items || json.data || [];
        // Filter unassigned requests that are PENDING or VERIFIED
        const unassigned = allItems.filter(
          (r) => !r.assigned_volunteer_id && (r.status === "PENDING" || r.status === "VERIFIED")
        );
        setOpenRequests(unassigned);
      }
    } catch (e) {
      console.error("Failed to load volunteer data:", e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!authReady) return;
    loadData();
  }, [authReady, volunteerId]);

  async function handleDutyToggle(newStatus: "AVAILABLE" | "ON_DUTY" | "INACTIVE") {
    if (newStatus === dutyStatus) return;
    // Require confirmation + password verification before exiting an ON_DUTY deployment
    if (dutyStatus === "ON_DUTY" && (newStatus === "AVAILABLE" || newStatus === "INACTIVE")) {
      setPendingExitStatus(newStatus);
      setExitPassword("");
      setExitError("");
      return;
    }
    try {
      const volTarget = volunteerId || "v1";
      const res = await fetch(`/api/volunteers/${volTarget}/duty`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setDutyStatus(newStatus);
        await loadData();
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function confirmDeploymentExit(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingExitStatus) return;
    setExitingDeployment(true);
    setExitError("");
    try {
      const volTarget = volunteerId || "v1";
      const res = await fetch(`/api/volunteers/${volTarget}/duty`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: pendingExitStatus, password: exitPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setExitError(data.detail || "Incorrect password. Deployment remains active.");
        return;
      }
      setDutyStatus(pendingExitStatus);
      setPendingExitStatus(null);
      setExitPassword("");
      await loadData();
    } catch {
      setExitError("Network error while verifying password.");
    } finally {
      setExitingDeployment(false);
    }
  }

  async function handleTaskAction(taskId: string, newStatus: string) {
    setActionLoading(taskId);
    try {
      const res = await fetch(`/api/emergency-requests/${taskId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error("Failed to update task progress");
      await loadData();
    } catch (err: any) {
      alert(err.message || "Failed to update task");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleAcceptSOS(request: VolunteerTask) {
    setActionLoading(request.id);
    try {
      const volTarget = volunteerId || "v1";
      const res = await fetch(`/api/emergency-requests/${request.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "IN_PROGRESS",
          assigned_volunteer_id: volTarget,
          assigned_volunteer_name: volunteerName,
          notes: `Accepted and dispatched by volunteer ${volunteerName}`,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Failed to claim SOS request");
      }
      setDutyStatus("ON_DUTY");
      await loadData();
    } catch (err: any) {
      alert(err.message || "Failed to accept task");
    } finally {
      setActionLoading(null);
    }
  }

  const activeTaskCount = tasks.filter((t) => t.status !== "RESOLVED").length;

  return (
    <Shell
      title="Field Responder Portal"
      subtitle={`Welcome back, ${volunteerName}. Active field rescue assignments, SOS casualty triage, and live readiness controls.`}
    >
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* BANNER / PROFILE CARD */}
        <div className="card p-6 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white shadow-xl relative overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                <span className="flex items-center gap-1.5 bg-amber-500/20 px-2.5 py-1 rounded-md border border-amber-400/30">
                  <ShieldCheck size={14} className="text-amber-400" />
                  <span>Tier B · Field Verified Volunteer</span>
                </span>
                <span className="bg-slate-800/80 px-2.5 py-1 rounded-md font-mono text-slate-300 border border-slate-700">
                  SECTOR: {district.toUpperCase()}
                </span>
                <span className="bg-emerald-950/80 text-emerald-400 px-2 py-0.5 rounded border border-emerald-800/80 text-[11px] font-mono">
                  CALLSIGN: {volunteerId.toUpperCase()}
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">{volunteerName}</h2>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-xs text-slate-400 font-semibold mr-1">Qualified Skills:</span>
                {skills.map((sk) => (
                  <span
                    key={sk}
                    className="bg-amber-400/15 border border-amber-400/30 text-amber-200 text-[11px] font-bold px-2 py-0.5 rounded"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={loadData}
                disabled={loading}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-3 py-2 rounded-xl border border-slate-700 transition flex items-center gap-1.5"
                title="Refresh tasks"
              >
                <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
                <span>Sync Tasks</span>
              </button>

              <Link
                href="/requests"
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs px-4 py-2 rounded-xl shadow-md transition inline-flex items-center gap-1.5"
              >
                <AlertTriangle size={14} />
                <span>SOS Distress Queue</span>
              </Link>
            </div>
          </div>
        </div>

        {/* DUTY TOGGLE STATUS BAR */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-4 h-4 rounded-full ${dutyStatus === "ON_DUTY"
                ? "bg-blue-600 animate-pulse ring-4 ring-blue-100"
                : dutyStatus === "AVAILABLE"
                  ? "bg-emerald-600 ring-4 ring-emerald-100"
                  : "bg-slate-400 ring-4 ring-slate-100"
                }`}
            />
            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Field Readiness Telemetry
              </span>
              <div className="text-base font-black text-slate-900 flex items-center gap-2">
                <span>
                  {dutyStatus === "ON_DUTY"
                    ? "ON DUTY (Active Field Response)"
                    : dutyStatus === "AVAILABLE"
                      ? "AVAILABLE (Standby for SOS Dispatch)"
                      : "OFF DUTY (Shift Inactive)"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs">
            <button
              onClick={() => handleDutyToggle("AVAILABLE")}
              className={`px-3.5 py-2 rounded-lg font-bold transition-all flex items-center gap-1.5 ${dutyStatus === "AVAILABLE"
                ? "bg-emerald-700 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-200"
                }`}
            >
              <CheckCircle2 size={13} />
              <span>Standby Available</span>
            </button>

            <button
              onClick={() => handleDutyToggle("ON_DUTY")}
              className={`px-3.5 py-2 rounded-lg font-bold transition-all flex items-center gap-1.5 ${dutyStatus === "ON_DUTY"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-200"
                }`}
            >
              <Activity size={13} />
              <span>On Duty</span>
            </button>

            <button
              onClick={() => handleDutyToggle("INACTIVE")}
              className={`px-3.5 py-2 rounded-lg font-bold transition-all flex items-center gap-1.5 ${dutyStatus === "INACTIVE"
                ? "bg-slate-700 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-200"
                }`}
            >
              <span>Off Duty</span>
            </button>
          </div>
        </div>

        {/* METRICS ROW */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card p-4 border-l-4 border-l-blue-600 bg-white">
            <div className="text-xs font-bold text-slate-500 uppercase">Active Assigned Rescues</div>
            <div className="metric mt-1 text-blue-700 font-mono">{activeTaskCount} Tasks</div>
            <div className="text-[11px] text-slate-500 mt-1">Directly dispatched to your unit</div>
          </div>

          <div className="card p-4 border-l-4 border-l-amber-500 bg-white">
            <div className="text-xs font-bold text-slate-500 uppercase">Unclaimed Area SOS</div>
            <div className="metric mt-1 text-amber-700 font-mono">{openRequests.length} Waiting</div>
            <div className="text-[11px] text-slate-500 mt-1">Pending dispatch in {district}</div>
          </div>

          <div className="card p-4 border-l-4 border-l-emerald-600 bg-white">
            <div className="text-xs font-bold text-slate-500 uppercase">Field Communication</div>
            <div className="metric mt-1 text-emerald-700 text-sm font-bold truncate">{volunteerPhone}</div>
            <div className="text-[11px] text-slate-500 mt-1">Connected to EOC Hotline</div>
          </div>
        </div>

        {/* DISASTER DEPLOYMENT CALLOUTS (OPT-IN BEFORE APPEARING IN DISASTER / SHELTER ROSTERS) */}
        {disasterInvitations.length > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  Disaster Deployment Callouts (Opt-In Required)
                </h3>
                <p className="text-xs text-slate-500">
                  Accept a nearby disaster callout to appear in that disaster&apos;s shelter &amp; field deployment rosters.
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                {disasterInvitations.filter((i) => i.status === "INVITED").length} Pending Invite(s)
              </span>
            </div>

            <div className="space-y-2.5">
              {disasterInvitations.map((inv) => (
                <div
                  key={inv.id}
                  className={`rounded-xl border p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${inv.status === "ACCEPTED"
                    ? "border-emerald-200 bg-emerald-50/50"
                    : inv.status === "DECLINED"
                      ? "border-slate-200 bg-slate-50 opacity-75"
                      : "border-amber-200 bg-amber-50/40"
                    }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{inv.disaster_name}</span>
                      <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 font-bold text-[10px]">
                        {inv.disaster_type} · {inv.disaster_severity}
                      </span>
                      {inv.distance_km !== null && inv.distance_km !== undefined && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px]">
                          {inv.distance_km} km away
                        </span>
                      )}
                    </div>
                    <div className="text-slate-600">{inv.message}</div>
                    <div className="text-[11px] text-slate-500">
                      Area: <strong>{inv.disaster_district}, {inv.disaster_state}</strong> · From: {inv.sender_name || "Disaster Officer"}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {inv.status === "INVITED" ? (
                      <>
                        <button
                          onClick={async () => {
                            await fetch(`/api/disasters/${inv.disaster_id}/volunteer-response`, {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ volunteer_id: volunteerId || "v1", decision: "DECLINE" }),
                            });
                            loadData();
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-bold hover:bg-slate-100"
                        >
                          Decline
                        </button>
                        <button
                          onClick={async () => {
                            const res = await fetch(`/api/disasters/${inv.disaster_id}/volunteer-response`, {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ volunteer_id: volunteerId || "v1", decision: "ACCEPT" }),
                            });
                            if (!res.ok) {
                              const err = await res.json().catch(() => ({}));
                              alert(err.detail || "Already deployed on an active disaster.");
                              return;
                            }
                            setDutyStatus("ON_DUTY");
                            loadData();
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                        >
                          Accept &amp; Join Disaster
                        </button>
                      </>
                    ) : (
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${inv.status === "ACCEPTED"
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200 text-slate-700"
                          }`}
                      >
                        {inv.status === "ACCEPTED" ? "DEPLOYED TO DISASTER" : "DECLINED"}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ASSIGNED SHELTER ROOMS & STORAGE MATERIAL FLOW (LOCKED UNTIL DISASTER CLEARS) */}
        {roomLoadError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700 flex items-center justify-between">
            <span>{roomLoadError}</span>
            <button onClick={loadData} className="underline ml-3">Retry</button>
          </div>
        )}
        {assignedRooms.length > 0 && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    My Assigned Shelter Room(s) &amp; Storage Access
                  </h3>
                  <p className="text-xs text-slate-500">
                    Your room assignment stays active until the shelter&apos;s disaster operation is cleared.
                  </p>
                </div>
                {hasStorageAccess && (
                  <span className="px-3 py-1 rounded-full bg-indigo-600 text-white text-[11px] font-extrabold">
                    STORAGE ROOM ACCESS GRANTED
                  </span>
                )}
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                {assignedRooms.map((rm) => {
                  const isStorage = rm.room_type === "STORAGE";
                  const freeBeds = Math.max(0, (rm.total_beds || 0) - (rm.filled_beds || 0));
                  const sh = assignedShelters.find((s) => s.id === rm.shelter_id);
                  const isDisasterActive = sh?.disaster_activation_status === "ACTIVE_FOR_DISASTER" && sh?.active_disaster_name;
                  return (
                    <div key={rm.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold">
                            {rm.floor_name} · {rm.room_type}
                          </span>
                          <div className="font-bold text-sm text-slate-900 mt-1">{rm.room_name}</div>
                          <div className="text-[11px] text-slate-600 font-semibold mt-0.5">
                            {sh ? sh.name : `Shelter ${rm.shelter_id}`}
                          </div>
                        </div>
                        {!isStorage && (
                          <div className="text-right shrink-0">
                            <div className="font-bold text-slate-900">
                              {rm.filled_beds} / {rm.total_beds} beds occupied
                            </div>
                            <div className="text-emerald-700 font-bold">{freeBeds} free beds</div>
                          </div>
                        )}
                      </div>

                      <div>
                        {isDisasterActive ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-red-50 border border-red-200 text-[10px] font-extrabold text-red-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-red-600 animate-ping" />
                            ACTIVE DISASTER: {sh.active_disaster_name} ({sh.active_disaster_severity || "HIGH"})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-600">
                            SHELTER STATUS: STANDBY / NORMAL OPS
                          </span>
                        )}
                      </div>

                      {!isStorage && (
                        <div className="space-y-3 pt-2 border-t border-slate-200/70">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={rm.total_beds || 0}
                                value={bedInputs[rm.id] ?? String(rm.filled_beds || 0)}
                                onChange={(e) => setBedInputs((prev) => ({ ...prev, [rm.id]: e.target.value }))}
                                className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900"
                                aria-label="Occupied beds"
                              />
                              <button
                                onClick={async () => {
                                  const targetBeds = Math.max(0, Math.min(rm.total_beds || 0, Number(bedInputs[rm.id] ?? rm.filled_beds) || 0));
                                  await fetch(`/api/shelters/${rm.shelter_id}/rooms/${rm.id}`, {
                                    method: "PATCH",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ filled_beds: targetBeds }),
                                  });
                                  loadData();
                                }}
                                className="px-2.5 py-1 rounded bg-slate-900 text-white font-bold hover:bg-slate-800"
                              >
                                Set Beds
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                onClick={async () => {
                                  await fetch(`/api/shelters/${rm.shelter_id}/rooms/${rm.id}/add-beds`, {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ add_beds: 1 }),
                                  });
                                  loadData();
                                }}
                                className="px-2 py-1 rounded border border-indigo-300 bg-indigo-50 text-indigo-800 font-bold hover:bg-indigo-100"
                              >
                                +1 Bed Cap
                              </button>
                              <button
                                onClick={async () => {
                                  await fetch(`/api/shelters/${rm.shelter_id}/rooms/${rm.id}/add-beds`, {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ add_beds: 5 }),
                                  });
                                  loadData();
                                }}
                                className="px-2 py-1 rounded border border-indigo-300 bg-indigo-50 text-indigo-800 font-bold hover:bg-indigo-100"
                              >
                                +5 Beds Cap
                              </button>
                            </div>
                          </div>

                          {/* PATIENT / REFUGEE BED ASSIGNMENT FORM */}
                          <form
                            onSubmit={async (e) => {
                              e.preventDefault();
                              if (!patientName.trim()) return;
                              const res = await fetch(`/api/shelters/${rm.shelter_id}/rooms/${rm.id}/beds`, {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  bed_number: patientBedNo || undefined,
                                  patient_name: patientName,
                                  age: patientAge ? Number(patientAge) : undefined,
                                  gender: patientGender,
                                  phone_or_contact: patientContact || undefined,
                                  condition: patientCondition,
                                  recorded_by_id: volunteerId || "v1",
                                  recorded_by_name: volunteerName,
                                }),
                              });
                              const data = await res.json().catch(() => ({}));
                              if (!res.ok) {
                                alert(data.detail || "Failed to assign patient to bed");
                                return;
                              }
                              if (data.potential_missing_match) {
                                alert(`MISSING PERSON MATCHED! ${patientName} was reported missing and is now recorded in ${rm.room_name} (${data.data?.bed_number}).`);
                              }
                              setPatientName("");
                              setPatientBedNo("");
                              setPatientAge("");
                              setPatientContact("");
                              loadData();
                            }}
                            className="rounded-lg border border-emerald-200 bg-white p-2.5 space-y-2"
                          >
                            <div className="font-bold text-[11px] text-emerald-900">
                              Admit / Assign Patient or Refugee to Bed
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                              <input
                                type="text"
                                required
                                value={patientName}
                                onChange={(e) => setPatientName(e.target.value)}
                                placeholder="Patient / Refugee Name *"
                                className="rounded border border-slate-300 px-2 py-1 text-[11px] col-span-2 sm:col-span-1"
                              />
                              <input
                                type="text"
                                value={patientBedNo}
                                onChange={(e) => setPatientBedNo(e.target.value)}
                                placeholder="Bed # (e.g. B-01)"
                                className="rounded border border-slate-300 px-2 py-1 text-[11px]"
                              />
                              <input
                                type="number"
                                min={0}
                                max={120}
                                value={patientAge}
                                onChange={(e) => setPatientAge(e.target.value)}
                                placeholder="Age"
                                className="rounded border border-slate-300 px-2 py-1 text-[11px]"
                              />
                              <select
                                value={patientGender}
                                onChange={(e) => setPatientGender(e.target.value)}
                                className="rounded border border-slate-300 px-2 py-1 text-[11px]"
                              >
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                                <option value="Other">Other</option>
                              </select>
                              <input
                                type="text"
                                value={patientContact}
                                onChange={(e) => setPatientContact(e.target.value)}
                                placeholder="Family Phone"
                                className="rounded border border-slate-300 px-2 py-1 text-[11px]"
                              />
                              <select
                                value={patientCondition}
                                onChange={(e) => setPatientCondition(e.target.value)}
                                className="rounded border border-slate-300 px-2 py-1 text-[11px]"
                              >
                                <option value="STABLE">STABLE</option>
                                <option value="REFUGEE">REFUGEE (Displaced)</option>
                                <option value="INJURED">INJURED</option>
                                <option value="CRITICAL">CRITICAL</option>
                                <option value="RECOVERING">RECOVERING</option>
                              </select>
                            </div>
                            <button
                              type="submit"
                              className="w-full rounded bg-emerald-600 text-white font-bold py-1.5 text-[11px] hover:bg-emerald-700"
                            >
                              + Assign Patient to Bed (Sync to Shelter Manager)
                            </button>
                          </form>

                          {/* VISUAL BED-BY-BED MAP (SHOWS WHICH BED IS OCCUPIED BY WHICH PATIENT) */}
                          {(() => {
                            const myRoomBeds = roomBeds.filter((b) => b.room_id === rm.id);
                            const occupiedList = myRoomBeds.filter((b) => b.status === "OCCUPIED");
                            const occupiedByNo = new Map<string, any>();
                            occupiedList.forEach((b) => occupiedByNo.set(String(b.bed_number).toUpperCase(), b));

                            // Show up to 24 numbered bed slots (or all total_beds if <= 24) + any extra named beds
                            const displayCount = Math.min(24, Math.max(rm.total_beds || 0, occupiedList.length));
                            const slots = Array.from({ length: displayCount }, (_, idx) => {
                              const bedNo = `B-${String(idx + 1).padStart(2, "0")}`;
                              return { bedNo, record: occupiedByNo.get(bedNo) || null };
                            });
                            // Include custom-named occupied beds (not B-01..B-24)
                            occupiedList.forEach((b) => {
                              const code = String(b.bed_number).toUpperCase();
                              if (!slots.some((s) => s.bedNo === code)) {
                                slots.unshift({ bedNo: b.bed_number, record: b });
                              }
                            });

                            return (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="font-bold text-slate-700">
                                    Room Bed Map ({occupiedList.length} Named / {rm.filled_beds || 0} Occupied of {rm.total_beds || 0} Beds)
                                  </span>
                                  {(rm.total_beds || 0) > 24 && (
                                    <span className="text-slate-500">Showing first 24 beds</span>
                                  )}
                                </div>
                                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-48 overflow-y-auto pr-1">
                                  {slots.map(({ bedNo, record }) => (
                                    <div
                                      key={bedNo}
                                      onClick={() => {
                                        if (!record) setPatientBedNo(bedNo);
                                      }}
                                      className={`rounded-lg border p-2 text-[10px] transition ${record
                                        ? "border-indigo-300 bg-indigo-50/80 text-slate-900"
                                        : "border-emerald-200 bg-emerald-50/50 text-emerald-800 cursor-pointer hover:bg-emerald-100/70"
                                        }`}
                                      title={record ? `${bedNo}: ${record.patient_name} (${record.condition})` : `Click to assign ${bedNo}`}
                                    >
                                      <div className="flex items-center justify-between font-mono font-bold">
                                        <span>{bedNo}</span>
                                        <span className={record ? "text-indigo-700" : "text-emerald-700"}>
                                          {record ? "OCC" : "FREE"}
                                        </span>
                                      </div>
                                      {record ? (
                                        <div className="mt-1 space-y-0.5">
                                          <div className="font-bold truncate text-slate-900">{record.patient_name}</div>
                                          <div className="flex items-center justify-between gap-1">
                                            <span className="text-[9px] font-semibold text-indigo-700">{record.condition}</span>
                                            <button
                                              type="button"
                                              onClick={async (e) => {
                                                e.stopPropagation();
                                                await fetch(`/api/shelters/${rm.shelter_id}/beds/${record.id}`, {
                                                  method: "PATCH",
                                                  headers: { "Content-Type": "application/json" },
                                                  body: JSON.stringify({ status: "AVAILABLE" }),
                                                });
                                                loadData();
                                              }}
                                              className="text-[9px] font-bold text-red-600 hover:underline"
                                            >
                                              Free
                                            </button>
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="mt-1 text-[9px] text-emerald-700">Click to admit</div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* REQUEST GOODS / MEDICINES FROM STORAGE ROOM */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const rm = assignedRooms.find((r) => r.id === reqRoomId) || assignedRooms[0];
                  if (!rm) return;
                  const res = await fetch(`/api/shelters/${rm.shelter_id}/material-requests`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      room_id: rm.id,
                      room_name: rm.room_name,
                      requested_by_id: volunteerId || "v1",
                      requested_by_name: volunteerName,
                      item_name: reqItemName,
                      quantity: Number(reqQty) || 1,
                      unit: storageItems.find((s) => s.item_name === reqItemName)?.unit || "Units",
                      notes: reqNotes,
                    }),
                  });
                  if (res.ok) {
                    setReqNotes("");
                    loadData();
                  } else {
                    const err = await res.json().catch(() => ({}));
                    alert(err.detail || "Failed to send material request");
                  }
                }}
                className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-2.5 text-xs"
              >
                <div className="font-bold text-amber-950">
                  Request Relief Goods / Medicines from Storage Room
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  <select
                    value={reqItemName}
                    onChange={(e) => setReqItemName(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white p-2 text-xs sm:col-span-2"
                  >
                    {storageItems.length > 0 ? (
                      storageItems.map((st) => (
                        <option key={st.id} value={st.item_name}>
                          {st.item_name} ({st.quantity} {st.unit} in Storage)
                        </option>
                      ))
                    ) : (
                      <option value="Food Ration Kits">Food Ration Kits</option>
                    )}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={reqQty}
                    onChange={(e) => setReqQty(Number(e.target.value))}
                    className="rounded-lg border border-slate-300 bg-white p-2 text-xs"
                  />
                  <input
                    type="text"
                    value={reqNotes}
                    onChange={(e) => setReqNotes(e.target.value)}
                    placeholder="Reason / Room note (optional)"
                    className="rounded-lg border border-slate-300 bg-white p-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-amber-600 text-white font-bold px-3 py-2 hover:bg-amber-700"
                  >
                    Send Request
                  </button>
                </div>
              </form>

              {/* STORAGE VOLUNTEER: APPROVE / REJECT ROOM REQUESTS */}
              {hasStorageAccess && (
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="font-bold text-xs text-indigo-900">
                    Incoming Material Requests from Shelter Rooms ({materialRequests.filter((m) => m.status === "PENDING").length} pending)
                  </div>
                  <div className="space-y-2">
                    {materialRequests.map((mr) => (
                      <div key={mr.id} className="rounded-xl border border-slate-200 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900">{mr.item_name}</span>{" "}
                          <span className="font-mono font-bold text-indigo-700">({mr.quantity} {mr.unit})</span>
                          <div className="text-[11px] text-slate-500">
                            Requested by <strong>{mr.room_name}</strong> ({mr.requested_by_name})
                          </div>
                        </div>
                        {mr.status === "PENDING" ? (
                          <div className="flex gap-2">
                            <button
                              onClick={async () => {
                                await fetch(`/api/shelters/${mr.shelter_id}/material-requests/${mr.id}`, {
                                  method: "PATCH",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    decision: "REJECT",
                                    actor_id: volunteerId,
                                    actor_name: volunteerName,
                                  }),
                                });
                                loadData();
                              }}
                              className="px-2.5 py-1 rounded-lg border border-red-200 text-red-700 font-bold"
                            >
                              Reject
                            </button>
                            <button
                              onClick={async () => {
                                const res = await fetch(`/api/shelters/${mr.shelter_id}/material-requests/${mr.id}`, {
                                  method: "PATCH",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    decision: "APPROVE",
                                    actor_id: volunteerId,
                                    actor_name: volunteerName,
                                  }),
                                });
                                if (!res.ok) {
                                  const err = await res.json().catch(() => ({}));
                                  alert(err.detail || "Failed");
                                }
                                loadData();
                              }}
                              className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                            >
                              Approve &amp; Issue
                            </button>
                          </div>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded bg-slate-100 font-bold text-slate-700">
                            {mr.status}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ACTIVE ASSIGNED TASKS */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
              <Briefcase size={20} className="text-blue-600" />
              <span>Active Distress Tasks Assigned to You</span>
              <span className="bg-blue-100 text-blue-800 text-xs font-bold px-2 py-0.5 rounded-full">
                {tasks.length}
              </span>
            </h3>
          </div>

          {loading ? (
            <div className="card p-8 text-center text-slate-400 text-sm">
              <RefreshCw size={20} className="animate-spin mx-auto mb-2 text-blue-600" />
              Loading your field dispatch queue...
            </div>
          ) : tasks.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500 shadow-sm">
              <ShieldCheck size={40} className="mx-auto text-emerald-600 mb-2" />
              <div className="font-bold text-slate-800 text-base">All clear! No active tasks assigned.</div>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                You are currently on standby. You can claim open distress calls from the list below or wait for EOC dispatch.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {tasks.map((task) => {
                const isInProgress = task.status === "IN_PROGRESS";
                const isResolved = task.status === "RESOLVED";

                return (
                  <div
                    key={task.id}
                    className={`rounded-2xl border-2 bg-white p-6 shadow-md space-y-4 transition-all ${isResolved
                      ? "border-emerald-200 bg-emerald-50/20"
                      : isInProgress
                        ? "border-blue-300 ring-2 ring-blue-100"
                        : "border-amber-200"
                      }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                            {task.id}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${task.severity === "CRITICAL"
                              ? "bg-red-100 text-red-800 border border-red-200"
                              : "bg-amber-100 text-amber-800 border border-amber-200"
                              }`}
                          >
                            {task.severity}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                            {task.category}
                          </span>
                        </div>
                        <h4 className="font-black text-slate-900 text-lg mt-2">{task.citizen_name}</h4>
                      </div>

                      <span
                        className={`px-3 py-1 rounded-xl text-xs font-extrabold border ${isResolved
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : isInProgress
                            ? "bg-blue-50 text-blue-700 border-blue-200 animate-pulse"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                      >
                        {task.status}
                      </span>
                    </div>

                    <div className="grid md:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-slate-700 font-semibold">
                          <MapPin size={15} className="text-red-500 shrink-0" />
                          <span>{task.location?.address || "Thane Coastal Sector"}</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-700">
                          <Phone size={14} className="text-emerald-600 shrink-0" />
                          <span>Citizen Contact: </span>
                          <a href={`tel:${task.phone}`} className="font-bold text-emerald-700 hover:underline">
                            {task.phone}
                          </a>
                        </div>
                      </div>

                      <div className="space-y-1 text-slate-500 md:border-l md:border-slate-200 md:pl-4">
                        <div>
                          People in distress: <b className="text-slate-800">{task.people_affected} individuals</b>
                        </div>
                        {task.notes && (
                          <div>
                            Report: <i className="text-slate-700">"{task.notes}"</i>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* FIELD WORKFLOW BUTTONS */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          task.location?.address || "Thane"
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 flex items-center gap-1.5 transition"
                      >
                        <Navigation size={13} className="text-blue-600" />
                        <span>Open GPS Navigation</span>
                      </a>

                      <div className="flex items-center gap-2">
                        {(task.status === "VERIFIED" || task.status === "PENDING") && (
                          <button
                            onClick={() => handleTaskAction(task.id, "IN_PROGRESS")}
                            disabled={actionLoading === task.id}
                            className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-extrabold hover:bg-blue-700 flex items-center gap-1.5 shadow-md shadow-blue-600/30 transition"
                          >
                            <Play size={13} />
                            <span>{actionLoading === task.id ? "Updating..." : "Start Task (En Route)"}</span>
                          </button>
                        )}

                        {task.status === "IN_PROGRESS" && (
                          <button
                            onClick={() => handleTaskAction(task.id, "RESOLVED")}
                            disabled={actionLoading === task.id}
                            className="px-5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold hover:bg-emerald-800 flex items-center gap-1.5 shadow-md shadow-emerald-700/30 transition"
                          >
                            <CheckCircle2 size={14} />
                            <span>{actionLoading === task.id ? "Saving..." : "Complete Task (Victims Safe)"}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* DUTY & WILLINGNESS PREFERENCE BAR */}
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <span className="font-bold text-slate-800">Deployment Willingness: </span>
            <span className="text-slate-500">
              {volWillingness === "SHELTER_OR_INVENTORY"
                ? "Indoor / Women Safety & Inventory Depot only (No Field SOS)"
                : "Willing for On-Field Rescue & SOS"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await fetch(`/api/volunteers/${volunteerId || "v1"}/preferences`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ willingness: "ON_FIELD" }),
                });
                setVolWillingness("ON_FIELD");
                loadData();
              }}
              className={`px-3 py-1 rounded-lg font-bold border ${volWillingness !== "SHELTER_OR_INVENTORY"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-slate-50 text-slate-700 border-slate-200"
                }`}
            >
              On-Field Willing
            </button>
            <button
              type="button"
              onClick={async () => {
                await fetch(`/api/volunteers/${volunteerId || "v1"}/preferences`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ willingness: "SHELTER_OR_INVENTORY" }),
                });
                setVolWillingness("SHELTER_OR_INVENTORY");
                loadData();
              }}
              className={`px-3 py-1 rounded-lg font-bold border ${volWillingness === "SHELTER_OR_INVENTORY"
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-slate-50 text-slate-700 border-slate-200"
                }`}
            >
              Indoor / Inventory Safety
            </button>
          </div>
        </div>

        {/* OPEN DISTRESS INCIDENTS QUEUE (ONLY FOR ON-FIELD & ACTIVE VOLUNTEERS) */}
        {dutyStatus === "INACTIVE" ? (
          <div className="rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 text-xs text-slate-700 font-semibold">
            OFF DUTY Mode — All room, storage, disaster callout, and SOS operational accesses are suspended. Switch to On Duty or Standby Available to resume.
          </div>
        ) : isShelterOrInventoryDeployed ? (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-900 font-semibold">
            Field SOS Queue Hidden — You are currently deployed at a Shelter / Inventory Depot. Citizen SOS alerts are routed only to On-Field volunteers.
          </div>
        ) : openRequests.length > 0 && (
          <div className="space-y-4 pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                  <Flame size={18} className="text-red-500" />
                  <span>Unassigned Emergency SOS Calls (Available to Claim)</span>
                  <span className="bg-amber-100 text-amber-800 text-xs font-bold px-2 py-0.5 rounded-full">
                    {openRequests.length} Open
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Citizens waiting for field responder dispatch in your district. Click to claim and self-dispatch.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {openRequests.map((req) => (
                <div key={req.id} className="card p-5 border-amber-200 bg-white hover:shadow-md transition">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                          {req.id}
                        </span>
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-red-100 text-red-800">
                          {req.severity}
                        </span>
                        <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                          {req.category}
                        </span>
                      </div>
                      <h4 className="font-bold text-slate-900 mt-2">{req.citizen_name}</h4>
                    </div>

                    <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      Unassigned
                    </span>
                  </div>

                  <div className="mt-3 text-xs text-slate-600 space-y-1 bg-slate-50 p-3 rounded-lg">
                    <div className="flex items-center gap-1.5 text-slate-700">
                      <MapPin size={13} className="text-slate-400 shrink-0" />
                      <span className="truncate">{req.location?.address || "Thane Area"}</span>
                    </div>
                    <div>
                      People: <b className="text-slate-800">{req.people_affected} affected</b>
                    </div>
                    {req.notes && <div className="italic text-slate-500 truncate">"{req.notes}"</div>}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <a href={`tel:${req.phone}`} className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                      <Phone size={13} />
                      <span>{req.phone}</span>
                    </a>

                    <button
                      onClick={() => handleAcceptSOS(req)}
                      disabled={actionLoading === req.id}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold px-3.5 py-1.5 rounded-lg shadow-sm transition flex items-center gap-1.5"
                    >
                      <UserCheck size={14} />
                      <span>{actionLoading === req.id ? "Assigning..." : "Accept & Dispatch Me"}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ASSIGNED SHELTER ROOMS MOVED ABOVE TASKS */}

        {/* PASSWORD-VERIFIED DEPLOYMENT EXIT MODAL */}
        {pendingExitStatus && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
              <div className="border-b pb-3">
                <h3 className="font-bold text-base text-slate-900">
                  Confirm Exit from Active Deployment
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Are you sure you want to switch to{" "}
                  <strong>{pendingExitStatus === "INACTIVE" ? "Off Duty" : "Standby Available"}</strong>?
                  Exiting will revoke your assigned shelter room, storage access, disaster deployment, and active SOS queue access.
                </p>
              </div>
              <form onSubmit={confirmDeploymentExit} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Enter Your Account Password to Confirm *
                  </label>
                  <input
                    type="password"
                    required
                    autoFocus
                    value={exitPassword}
                    onChange={(e) => setExitPassword(e.target.value)}
                    placeholder="Enter password (e.g. reliefsync123)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                {exitError && (
                  <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-red-700 font-bold">
                    {exitError}
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingExitStatus(null);
                      setExitPassword("");
                      setExitError("");
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700"
                  >
                    Stay On Duty
                  </button>
                  <button
                    type="submit"
                    disabled={exitingDeployment}
                    className="px-4 py-2 rounded-xl bg-red-600 text-white font-bold hover:bg-red-700 disabled:opacity-50"
                  >
                    {exitingDeployment ? "Verifying..." : "Verify Password & Exit"}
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
