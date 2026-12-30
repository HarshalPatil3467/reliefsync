"use client";

import { useEffect, useState } from "react";
import { Shell } from "../../../components/Shell";
import { MessageSquare, Send, RefreshCw, ShieldAlert, FileText, Camera } from "lucide-react";

export default function MessagingHubPage() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [shelters, setShelters] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<string[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [disasters, setDisasters] = useState<any[]>([]);
  const [selectedDisasterId, setSelectedDisasterId] = useState("");
  const [sitreps, setSitreps] = useState<any[]>([]);
  const [activeDisasterObj, setActiveDisasterObj] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  // Dynamic messaging state
  const [targetType, setTargetType] = useState("ALL_SHELTERS");
  const [targetId, setTargetId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [msgPhoto, setMsgPhoto] = useState("");
  const [selectedMessage, setSelectedMessage] = useState<any>(null);

  // Real-Time Disaster Situation Report (Side Report — what happened & current status, NO rescued counts)
  const [repSummary, setRepSummary] = useState("");
  const [repStatus, setRepStatus] = useState("ACTIVE");
  const [repRoad, setRepRoad] = useState("OPEN");
  const [repNeeds, setRepNeeds] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("reliefsync_user");
        if (raw) {
          const u = JSON.parse(raw);
          setCurrentUser(u);
          const r = (u.role || "").toLowerCase();
          if (r === "volunteer") setTargetType("SHELTER_MANAGER");
          else if (r === "shelter_manager") setTargetType("INVENTORY");
          else if (r === "inventory_manager") setTargetType("ALL_SHELTERS");
          else setTargetType("ALL");
          loadData(u);
          return;
        }
      } catch {}
    }
    loadData(null);
  }, []);

  async function loadDisasterReport(dId: string) {
    if (!dId) return;
    try {
      const r = await fetch(`/api/disasters/${dId}/ground-report?radius_km=50`);
      if (r.ok) {
        const j = await r.json();
        setSitreps(j.sitreps || []);
        setActiveDisasterObj(j.disaster || null);
        if (j.disaster?.status) setRepStatus(j.disaster.status);
      }
    } catch {}
  }

  async function loadData(u = currentUser) {
    setLoading(true);
    try {
      const role = (u?.role || "admin").toLowerCase();
      const userId = u?.volunteer_id || u?.id || "";
      const shelterId = u?.shelter_id || (role === "shelter_manager" ? "s1" : "");

      const [shRes, invRes, msgRes, disRes, bpRes] = await Promise.all([
        fetch("/api/shelters").catch(() => null),
        fetch("/api/inventory").catch(() => null),
        fetch(`/api/messages?role=${encodeURIComponent(role)}&user_id=${encodeURIComponent(userId)}&shelter_id=${encodeURIComponent(shelterId)}`).catch(() => null),
        fetch("/api/disasters").catch(() => null),
        role === "shelter_manager" && shelterId
          ? fetch(`/api/shelters/${shelterId}/blueprint`).catch(() => null)
          : Promise.resolve(null),
      ]);

      if (shRes && shRes.ok) {
        const sj = await shRes.json();
        setShelters(sj.items || sj.data || []);
      }
      if (invRes && invRes.ok) {
        const ij = await invRes.json();
        const invItems: any[] = ij.items || ij.data || [];
        const whSet = Array.from(new Set(invItems.map((i) => i.warehouse_location).filter(Boolean))) as string[];
        setWarehouses(whSet);
      }
      if (msgRes && msgRes.ok) {
        const mj = await msgRes.json();
        setMessages(mj.items || []);
      }
      if (disRes && disRes.ok) {
        const dj = await disRes.json();
        const dList: any[] = (dj.items || dj.data || []).filter((d: any) => d.status !== "TERMINATED");
        setDisasters(dList);
        const targetDisId = selectedDisasterId || dList[0]?.id || "";
        if (targetDisId) {
          setSelectedDisasterId(targetDisId);
          await loadDisasterReport(targetDisId);
        }
      }
      if (bpRes && bpRes.ok) {
        const bj = await bpRes.json();
        setRooms(bj.rooms || []);
      }
    } finally {
      setLoading(false);
    }
  }

  const role = (currentUser?.role || "admin").toLowerCase();
  const isCitizen = role === "citizen";
  const isVolunteer = role === "volunteer";
  const isShelterManager = role === "shelter_manager";
  const isNgo = role === "ngo";
  const canSubmitLiveReport = role === "incident_officer" || role === "admin" || role === "super_admin";

  const targetOptions = isVolunteer
    ? [
        { value: "SHELTER_MANAGER", label: "Shelter Manager" },
        { value: "VOLUNTEER", label: "All Volunteers" },
      ]
    : isNgo
    ? [
        { value: "INCIDENT_OFFICER", label: "Disaster Manager" },
        { value: "SHELTER", label: "Particular Shelter" },
        { value: "ALL_SHELTERS", label: "All Shelters" },
        { value: "INVENTORY", label: "Particular Inventory Warehouse" },
      ]
    : isShelterManager
    ? [
        { value: "INVENTORY", label: "Inventory Warehouse (Particular / All)" },
        { value: "SHELTER", label: "Particular Shelter" },
        { value: "ALL_SHELTERS", label: "All Shelters" },
        { value: "ROOM", label: "Particular Room" },
        { value: "VOLUNTEER", label: "All Volunteers" },
        { value: "INCIDENT_OFFICER", label: "Disaster Manager" },
      ]
    : [
        { value: "ALL", label: "All (Shelters + Inventory + All Volunteers)" },
        { value: "ALL_SHELTERS", label: "All Shelters" },
        { value: "SHELTER", label: "Particular Shelter" },
        { value: "INVENTORY", label: "Particular Inventory Warehouse" },
        { value: "VOLUNTEER", label: "All Volunteers" },
        ...(role !== "incident_officer"
          ? [{ value: "INCIDENT_OFFICER", label: "Disaster Manager" }]
          : []),
      ];

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() || isCitizen) return;

    let resolvedTargetName = targetOptions.find((o) => o.value === targetType)?.label || targetType;
    let resolvedTargetId: string | undefined = undefined;

    if (targetType === "SHELTER") {
      const sh = shelters.find((s) => s.id === targetId) || shelters[0];
      resolvedTargetId = sh?.id;
      resolvedTargetName = sh?.name || "Particular Shelter";
    } else if (targetType === "INVENTORY") {
      resolvedTargetId = targetId || "ALL_INVENTORY";
      resolvedTargetName = targetId ? targetId : "All Inventory Warehouses";
    } else if (targetType === "ROOM") {
      const rm = rooms.find((r) => r.id === targetId) || rooms[0];
      resolvedTargetId = rm?.id;
      resolvedTargetName = rm?.room_name || "Particular Room";
    }

    setSending(true);
    try {
      const res = await fetch("/api/messages/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sender_id: currentUser?.volunteer_id || currentUser?.id || role,
          sender_name: currentUser?.name || role.toUpperCase(),
          sender_role: role,
          sender_shelter_id: currentUser?.shelter_id || (isShelterManager ? "s1" : undefined),
          target_type: targetType,
          target_id: resolvedTargetId,
          target_name: resolvedTargetName,
          disaster_id: selectedDisasterId || undefined,
          title: title.trim() || undefined,
          message: body.trim(),
          photo: msgPhoto || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || "Failed to send message");
        return;
      }
      setTitle("");
      setBody("");
      setMsgPhoto("");
      await loadData();
      setBody("");
      await loadData();
    } finally {
      setSending(false);
    }
  }

  async function handleSubmitSideReport(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDisasterId || !repSummary.trim()) return;
    setSubmittingReport(true);
    try {
      const res = await fetch(`/api/disasters/${selectedDisasterId}/ground-report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          officer_id: currentUser?.id || "officer",
          officer_name: currentUser?.name || "Disaster Manager",
          actor_role: role,
          summary: repSummary.trim(),
          people_rescued: 0,
          people_in_shelters: 0,
          volunteers_on_ground: 0,
          road_accessibility: repRoad,
          urgent_needs: repNeeds.trim(),
          new_disaster_status: repStatus,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || "Failed to log live situation report");
        return;
      }
      setRepSummary("");
      setRepNeeds("");
      await loadDisasterReport(selectedDisasterId);
    } finally {
      setSubmittingReport(false);
    }
  }

  return (
    <Shell
      title="Messaging & Live Situation Report"
      subtitle="Centralized coordination messaging and real-time incident status reporting."
    >
      <div className="max-w-6xl mx-auto space-y-6">
        {isCitizen ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-xs text-amber-900 flex items-center gap-3">
            <ShieldAlert size={20} className="shrink-0" />
            <span>Messaging is restricted to operational responders and authorities. Citizens can use SOS Emergency Help.</span>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-6">
            {/* LEFT: REAL-TIME DISASTER SIDE REPORT (STATUS + WHAT HAPPENED IN THE INCIDENT) */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b pb-2.5">
                <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <FileText size={16} className="text-red-600" />
                  Real-Time Incident Side Report
                </div>
                {activeDisasterObj && (
                  <span className="px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 text-[10px] font-extrabold">
                    STATUS: {activeDisasterObj.status}
                  </span>
                )}
              </div>

              {disasters.length > 0 && (
                <div>
                  <label className="font-bold text-slate-700 text-xs block mb-1">Active Disaster Incident</label>
                  <select
                    value={selectedDisasterId}
                    onChange={(e) => {
                      setSelectedDisasterId(e.target.value);
                      loadDisasterReport(e.target.value);
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                  >
                    {disasters.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.district} · {d.status})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {canSubmitLiveReport && selectedDisasterId && (
                <form onSubmit={handleSubmitSideReport} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3 text-xs">
                  <div className="font-bold text-slate-800">Log Official Incident Update</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="font-bold text-slate-600 text-[11px] block mb-1">Current Disaster Status</label>
                      <select
                        value={repStatus}
                        onChange={(e) => setRepStatus(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                      >
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="CONTAINED">CONTAINED</option>
                        <option value="RESOLVED">RESOLVED</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-bold text-slate-600 text-[11px] block mb-1">Road Accessibility</label>
                      <select
                        value={repRoad}
                        onChange={(e) => setRepRoad(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="PARTIAL">PARTIAL</option>
                        <option value="BLOCKED">BLOCKED</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 text-[11px] block mb-1">
                      What Happened / Current Ground Situation *
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={repSummary}
                      onChange={(e) => setRepSummary(e.target.value)}
                      placeholder="Describe what actually happened in this incident and current on-ground situation..."
                      className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    value={repNeeds}
                    onChange={(e) => setRepNeeds(e.target.value)}
                    placeholder="Critical incident notes / urgent requirements (optional)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={submittingReport}
                    className="w-full rounded-xl bg-slate-900 py-2 font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {submittingReport ? "Publishing..." : "Publish Official Side Report"}
                  </button>
                </form>
              )}

              {/* OFFICIAL SIDE REPORT BRIEFING FEED (NO RESCUED COUNTS) */}
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1 text-xs">
                <div className="text-[11px] font-bold uppercase text-slate-500">
                  Official Incident Status Briefings ({sitreps.length})
                </div>
                {sitreps.length === 0 ? (
                  <div className="text-slate-400 py-6 text-center border border-dashed rounded-xl">
                    No incident situation reports logged yet.
                  </div>
                ) : (
                  sitreps.map((rep) => (
                    <div key={rep.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">{rep.officer_name}</span>
                        <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold text-[10px]">
                          {rep.new_disaster_status || activeDisasterObj?.status || "ACTIVE"}
                        </span>
                      </div>
                      <p className="text-slate-800 font-medium">{rep.summary}</p>
                      <div className="flex flex-wrap items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-200/70">
                        <span>Roads: <strong>{rep.road_accessibility}</strong></span>
                        <span className="font-mono">{new Date(rep.created_at).toLocaleString("en-IN")}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* RIGHT: DYNAMIC ROLE-BASED MESSAGING */}
            <div className="lg:col-span-7 space-y-5">
              <form
                onSubmit={handleSend}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3 text-xs"
              >
                <div className="flex items-center justify-between border-b pb-2.5">
                  <span className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <MessageSquare size={16} className="text-indigo-600" />
                    Dynamic Role Messaging
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold uppercase text-slate-600">
                    {role.replace("_", " ")}
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Recipient Group</label>
                    <select
                      value={targetType}
                      onChange={(e) => {
                        const v = e.target.value;
                        setTargetType(v);
                        if (v === "SHELTER" && shelters.length > 0) setTargetId(shelters[0].id);
                        else if (v === "INVENTORY") setTargetId(warehouses[0] || "");
                        else if (v === "ROOM" && rooms.length > 0) setTargetId(rooms[0].id);
                        else setTargetId("");
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      {targetOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {targetType === "SHELTER" && (
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Particular Shelter</label>
                      <select
                        value={targetId || shelters[0]?.id || ""}
                        onChange={(e) => setTargetId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        {shelters.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.district})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {targetType === "INVENTORY" && (
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Particular Inventory Warehouse</label>
                      <select
                        value={targetId}
                        onChange={(e) => setTargetId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="">All Inventory Warehouses</option>
                        {warehouses.map((w) => (
                          <option key={w} value={w}>{w}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {targetType === "ROOM" && isShelterManager && (
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Particular Room</label>
                      <select
                        value={targetId || rooms[0]?.id || ""}
                        onChange={(e) => setTargetId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        {rooms.map((rm) => (
                          <option key={rm.id} value={rm.id}>{rm.room_name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Subject (Optional)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <textarea
                  rows={3}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write coordination directive..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700 flex items-center gap-1.5 text-[11px]">
                    <Camera size={13} /> Attach Patient / Situation Photo (Optional, &lt; 1 MB)
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 1024 * 1024) {
                        alert("Photo must be under 1 MB");
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === "string") setMsgPhoto(reader.result);
                      };
                      reader.readAsDataURL(f);
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 p-1.5 text-xs"
                  />
                  {msgPhoto && (
                    <div className="flex items-center gap-2">
                      <img src={msgPhoto} alt="Attachment preview" className="h-14 w-20 object-cover rounded-lg border" />
                      <button
                        type="button"
                        onClick={() => setMsgPhoto("")}
                        className="text-[11px] font-bold text-red-600 hover:underline"
                      >
                        Remove Photo
                      </button>
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={sending}
                  className="w-full rounded-xl bg-indigo-600 py-2.5 font-bold text-white hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  <Send size={13} />
                  {sending ? "Sending..." : "Send Coordination Message"}
                </button>
              </form>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b pb-2.5">
                  <h3 className="font-bold text-sm text-slate-900">
                    Your Private &amp; Role Messages ({messages.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => loadData()}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                  >
                    <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
                    Refresh
                  </button>
                </div>

                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 text-xs">
                  {messages.length === 0 ? (
                    <div className="text-slate-400 py-8 text-center border border-dashed rounded-xl">
                      No coordination messages in your role scope yet.
                    </div>
                  ) : (
                    messages.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMessage(m)}
                        className="w-full text-left rounded-xl border border-slate-200 bg-slate-50 hover:bg-indigo-50/40 hover:border-indigo-300 p-3 space-y-1 transition cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-bold text-slate-900">
                            {m.sender_name}{" "}
                            <span className="text-indigo-700">→ {m.target_name}</span>
                          </div>
                          <span className="text-[10px] font-mono text-slate-400">
                            {new Date(m.created_at).toLocaleString("en-IN")}
                          </span>
                        </div>
                        {m.title && <div className="font-semibold text-slate-800">{m.title}</div>}
                        <p className="text-slate-700 line-clamp-2">{m.message}</p>
                        <div className="flex items-center justify-between pt-0.5">
                          {m.photo ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                              <Camera size={10} /> Photo Attached
                            </span>
                          ) : <span />}
                          <span className="text-[10px] font-bold text-indigo-600">Click to expand →</span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MEDIUM / LARGE MESSAGE DETAIL MODAL */}
        {selectedMessage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between border-b pb-3">
                <div>
                  <span className="px-2.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold uppercase">
                    {selectedMessage.sender_name} → {selectedMessage.target_name}
                  </span>
                  <h3 className="font-bold text-lg text-slate-900 mt-1.5">
                    {selectedMessage.title || "Coordination Message"}
                  </h3>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                    {new Date(selectedMessage.created_at).toLocaleString("en-IN")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMessage(null)}
                  className="text-slate-400 hover:text-slate-700 font-bold text-base"
                >
                  ✕
                </button>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-800 whitespace-pre-wrap">
                {selectedMessage.message}
              </div>

              {selectedMessage.photo && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-600">Attached Situation / Patient Photo:</div>
                  <img
                    src={selectedMessage.photo}
                    alt="Attached situation"
                    className="w-full max-h-96 object-contain rounded-xl border border-slate-200 bg-slate-100"
                  />
                </div>
              )}

              <div className="flex justify-end pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setSelectedMessage(null)}
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}
