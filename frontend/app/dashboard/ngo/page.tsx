"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Shell } from "../../../components/Shell";
import { Building2, Users, ShieldCheck, RefreshCw, Plus, Trash2, CheckCircle2, Receipt, HeartHandshake, ClipboardList, Printer, X } from "lucide-react";

export default function NGODashboardPage() {
  const [ngoId, setNgoId] = useState("u_ngo");
  const [ngoName, setNgoName] = useState("Rotary Club Disaster Wing");
  const [darpanId, setDarpanId] = useState("MH/2021/0284711");
  const [district, setDistrict] = useState("Thane");

  const [activeDisasters, setActiveDisasters] = useState<any[]>([]);
  const [privateTeam, setPrivateTeam] = useState<any[]>([]);
  const [aidRequests, setAidRequests] = useState<any[]>([]);
  const [donationReceipts, setDonationReceipts] = useState<any[]>([]);
  const [activeReceipt, setActiveReceipt] = useState<any>(null);
  const [respondingReqId, setRespondingReqId] = useState("");
  const [loading, setLoading] = useState(true);

  // Join disaster form state per disaster
  const [teamSizeByDis, setTeamSizeByDis] = useState<Record<string, number>>({});
  const [supportTypeByDis, setSupportTypeByDis] = useState<Record<string, string>>({});
  const [pledgeByDis, setPledgeByDis] = useState<Record<string, string>>({});

  // Private NGO team member form
  const [memberName, setMemberName] = useState("");
  const [memberPhone, setMemberPhone] = useState("");
  const [memberRole, setMemberRole] = useState("Field Relief");

  useEffect(() => {
    let resolvedId = "u_ngo";
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("reliefsync_user");
        if (raw) {
          const u = JSON.parse(raw);
          if (u.id) {
            resolvedId = u.id;
            setNgoId(u.id);
          }
          if (u.organization_name) setNgoName(u.organization_name);
          else if (u.name) setNgoName(u.name);
          if (u.darpan_id) setDarpanId(u.darpan_id);
          if (u.district) setDistrict(u.district);
        }
      } catch { }
    }
    loadHub(resolvedId);
  }, []);

  async function loadHub(targetId = ngoId) {
    setLoading(true);
    try {
      const res = await fetch(`/api/ngo/${targetId}/hub`);
      if (res.ok) {
        const json = await res.json();
        setActiveDisasters(json.active_disasters || []);
        setPrivateTeam(json.private_team || []);
        setAidRequests(json.aid_requests || []);
        setDonationReceipts(json.donation_receipts || []);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleJoinDisaster(d: any) {
    const teamSize = teamSizeByDis[d.id] ?? Math.max(5, privateTeam.length || 10);
    const supportType = supportTypeByDis[d.id] || "FIELD_AID";
    const supplyPledge = pledgeByDis[d.id] || "";
    const res = await fetch(`/api/disasters/${d.id}/ngo-join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ngo_id: ngoId,
        ngo_name: ngoName,
        darpan_id: darpanId,
        team_size: Number(teamSize) || 10,
        support_type: supportType,
        supply_pledge: supplyPledge,
      }),
    });
    if (res.ok) {
      loadHub();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.detail || "Failed to join disaster");
    }
  }

  async function handleRespondRequest(reqId: string, action: "ACCEPT" | "DELIVERED") {
    setRespondingReqId(reqId);
    try {
      const res = await fetch(`/api/ngo-requests/${reqId}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ngo_id: ngoId,
          ngo_name: ngoName,
          darpan_id: darpanId,
          action,
        }),
      });
      if (res.ok) {
        await loadHub();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || "Failed to update request");
      }
    } finally {
      setRespondingReqId("");
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!memberName.trim()) return;
    const res = await fetch(`/api/ngo/${ngoId}/team`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: memberName.trim(),
        phone: memberPhone.trim() || undefined,
        role_in_team: memberRole,
      }),
    });
    if (res.ok) {
      setMemberName("");
      setMemberPhone("");
      loadHub();
    }
  }

  return (
    <Shell
      title="NGO Partner Relief Unit Hub"
      subtitle="Opt into active disasters as a unified relief partner, pledge supplies, and manage your private NGO team."
    >
      <div className="max-w-6xl mx-auto space-y-6">
        {/* TOP NGO BANNER */}
        <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white p-6 flex flex-wrap items-center justify-between gap-4 shadow-lg">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-emerald-300">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/30">
                <ShieldCheck size={13} /> DARPAN VERIFIED: {darpanId}
              </span>
              <span className="px-2.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 font-mono">
                BASE: {district.toUpperCase()}
              </span>
            </div>
            <h2 className="text-2xl font-black flex items-center gap-2">
              <Building2 size={22} className="text-indigo-300" />
              {ngoName}
            </h2>
            <p className="text-xs text-slate-300">
              Your private volunteers stay under your NGO command; Disaster Officers assign sectors/shelters to your NGO as a unit.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/donations"
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <HeartHandshake size={14} />
              Donate Funds / Supplies
            </Link>
            <button
              onClick={() => loadHub()}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold flex items-center gap-1.5"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              Refresh Hub
            </button>
          </div>
        </div>

        {/* GOVERNMENT AID REQUESTS TO PARTNER NGOS */}
        <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <ClipboardList size={17} className="text-indigo-600" />
                Government Aid Requests ({aidRequests.length})
              </h3>
              <p className="text-xs text-slate-500">
                Direct material or NGO unit support requests from Disaster Officers.
              </p>
            </div>
          </div>

          {aidRequests.length === 0 ? (
            <div className="text-xs text-slate-400 py-6 text-center border border-dashed rounded-xl">
              No open Government Aid Requests right now.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-3">
              {aidRequests.map((r) => {
                const isMine = r.accepted_by_ngo_id === ngoId;
                const statusBadge =
                  r.status === "FULFILLED"
                    ? "bg-emerald-100 text-emerald-700"
                    : r.status === "DELIVERED"
                      ? "bg-amber-100 text-amber-800"
                      : r.status === "ACCEPTED"
                        ? "bg-blue-100 text-blue-700"
                        : "bg-slate-100 text-slate-700";

                return (
                  <div key={r.id} className="rounded-xl border border-slate-200 p-4 space-y-2 bg-slate-50/60">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600">
                          {r.request_type === "NGO_VOLUNTEERS" ? "NGO Support Team" : "Relief Material"} · {r.disaster_name}
                        </span>
                        <h4 className="font-bold text-sm text-slate-900">
                          {r.quantity}x {r.title}
                        </h4>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${statusBadge}`}>
                        {r.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      Target Sector / Shelter: <span className="font-semibold text-slate-800">{r.target_sector_or_shelter}</span>
                    </div>
                    {r.notes && <p className="text-[11px] text-slate-500">{r.notes}</p>}

                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                      {r.status === "OPEN" && (
                        <button
                          type="button"
                          disabled={respondingReqId === r.id}
                          onClick={() => handleRespondRequest(r.id, "ACCEPT")}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
                        >
                          {respondingReqId === r.id ? "Processing..." : "Accept & Fulfill"}
                        </button>
                      )}
                      {r.status === "ACCEPTED" && isMine && (
                        <button
                          type="button"
                          disabled={respondingReqId === r.id}
                          onClick={() => handleRespondRequest(r.id, "DELIVERED")}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                        >
                          {respondingReqId === r.id ? "Updating..." : "Mark Delivered / Deployed"}
                        </button>
                      )}
                      {r.status === "DELIVERED" && isMine && (
                        <span className="text-[11px] font-semibold text-amber-700">
                          Awaiting Disaster Officer confirmation...
                        </span>
                      )}
                      {r.status === "FULFILLED" && isMine && (
                        <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 size={13} /> Confirmed &amp; Fulfilled
                        </span>
                      )}
                      {!isMine && r.accepted_by_ngo_name && (
                        <span className="text-[11px] text-slate-500">
                          Claimed by {r.accepted_by_ngo_name}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          {/* LEFT: ACTIVE DISASTERS OPT-IN & OFFICER TASK ASSIGNMENTS */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="border-b pb-3">
                <h3 className="font-bold text-base text-slate-900">
                  Active Disasters — Join &amp; Pledge NGO Support ({activeDisasters.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Opt into a specific disaster with your private team capacity and relief supplies.
                </p>
              </div>

              {activeDisasters.length === 0 ? (
                <div className="text-xs text-slate-400 py-8 text-center border border-dashed rounded-xl">
                  No active disasters right now.
                </div>
              ) : (
                <div className="space-y-3">
                  {activeDisasters.map((d) => {
                    const comm = d.ngo_commitment;
                    return (
                      <div
                        key={d.id}
                        className={`rounded-xl border p-4 text-xs space-y-3 ${d.ngo_joined ? "border-emerald-300 bg-emerald-50/40" : "border-slate-200 bg-slate-50/60"
                          }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-slate-900">{d.name}</span>
                              <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 font-bold text-[10px]">
                                {d.type} · {d.severity}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {d.district}, {d.state} · Officer-in-Charge: <strong>{d.assigned_officer_name || "Command HQ"}</strong>
                            </div>
                          </div>
                          {d.ngo_joined && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                              <CheckCircle2 size={11} /> {comm?.status || "OPTED IN"}
                            </span>
                          )}
                        </div>

                        {d.ngo_joined && comm ? (
                          <div className="rounded-lg bg-white border border-emerald-200 p-3 space-y-1">
                            <div>
                              Pledged: <strong>{comm.team_size} Private Volunteers</strong> · Mode:{" "}
                              <strong>{comm.support_type}</strong>
                              {comm.supply_pledge ? ` · Supplies: ${comm.supply_pledge}` : ""}
                            </div>
                            {comm.assigned_sector ? (
                              <div className="text-indigo-800 font-bold pt-1 border-t border-slate-100">
                                Assigned Sector / Shelter: {comm.assigned_sector}
                                {comm.officer_instructions ? ` — "${comm.officer_instructions}"` : ""}
                              </div>
                            ) : (
                              <div className="text-slate-500 text-[11px]">
                                Awaiting Sector / Shelter assignment from Disaster Officer.
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                            <input
                              type="number"
                              min={1}
                              value={teamSizeByDis[d.id] ?? (privateTeam.length || 10)}
                              onChange={(e) => setTeamSizeByDis((p) => ({ ...p, [d.id]: Number(e.target.value) }))}
                              placeholder="Team size"
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <select
                              value={supportTypeByDis[d.id] || "FIELD_AID"}
                              onChange={(e) => setSupportTypeByDis((p) => ({ ...p, [d.id]: e.target.value }))}
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                            >
                              <option value="FIELD_AID">Field Aid Camp</option>
                              <option value="SHELTER_SUPPORT">Support Shelter</option>
                              <option value="INVENTORY_SUPPLY">Supply Inventory</option>
                            </select>
                            <input
                              type="text"
                              value={pledgeByDis[d.id] || ""}
                              onChange={(e) => setPledgeByDis((p) => ({ ...p, [d.id]: e.target.value }))}
                              placeholder="Supply pledge (e.g. 500 kits)"
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleJoinDisaster(d)}
                              className="rounded-lg bg-indigo-600 text-white font-bold px-3 py-1.5 hover:bg-indigo-700"
                            >
                              Join Disaster
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: PRIVATE NGO VOLUNTEER ROSTER (ISOLATED FROM PUBLIC VOLUNTEER POOL) */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="border-b pb-3">
                <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                  <Users size={17} className="text-indigo-600" />
                  My Private NGO Team ({privateTeam.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Managed privately by your NGO — never mixed into public SOS or Shelter room lists.
                </p>
              </div>

              <form onSubmit={handleAddMember} className="space-y-2 text-xs bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="Member Name *"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={memberPhone}
                    onChange={(e) => setMemberPhone(e.target.value)}
                    placeholder="Phone"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="flex gap-2">
                  <select
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="Field Relief">Field Relief</option>
                    <option value="Medical Aid">Medical Aid</option>
                    <option value="Food & Logistics">Food &amp; Logistics</option>
                    <option value="Search & Rescue">Search &amp; Rescue</option>
                  </select>
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 text-white font-bold px-3.5 py-1.5 hover:bg-slate-800 flex items-center gap-1"
                  >
                    <Plus size={13} /> Add
                  </button>
                </div>
              </form>

              <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
                {privateTeam.length === 0 ? (
                  <div className="text-slate-400 py-6 text-center border border-dashed rounded-xl">
                    No private NGO members added yet.
                  </div>
                ) : (
                  privateTeam.map((m) => (
                    <div key={m.id} className="rounded-xl border border-slate-200 p-2.5 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900">{m.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {m.role_in_team} {m.phone ? `· ${m.phone}` : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch(`/api/ngo/${ngoId}/team/${m.id}`, { method: "DELETE" });
                          loadHub();
                        }}
                        className="text-red-500 hover:text-red-700 p-1"
                        title="Remove member"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* DONATION RECEIPTS */}
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <Receipt size={17} className="text-emerald-600" />
                NGO Donation Receipts ({donationReceipts.length})
              </h3>
              <p className="text-xs text-slate-500">
                Payment and relief supply receipts generated for donations made by your NGO.
              </p>
            </div>
          </div>

          {donationReceipts.length === 0 ? (
            <div className="text-xs text-slate-400 py-6 text-center border border-dashed rounded-xl">
              No donation receipts yet. Use &quot;Donate Funds / Supplies&quot; above to record a donation and generate a receipt.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-3">
              {donationReceipts.map((r) => (
                <div key={r.id || r.receipt_number} className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono font-bold text-emerald-700">{r.receipt_number}</div>
                    <div className="font-bold text-sm text-slate-900 truncate">
                      {r.donation_type === "monetary"
                        ? `₹${Number(r.amount_inr || 0).toLocaleString("en-IN")} Monetary Donation`
                        : `Material Donation (${(r.items || []).length} item group${(r.items || []).length === 1 ? "" : "s"})`}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5 truncate">
                      {r.disaster_name || "General Relief Fund"}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      Date: {new Date(r.created_at).toLocaleDateString()} · Status: {(r.status || "received").toUpperCase()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveReceipt(r)}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Printer size={13} /> View Receipt
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* DONATION RECEIPT MODAL */}
      {activeReceipt && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 p-6 space-y-4 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setActiveReceipt(null)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 print:hidden"
            >
              <X size={18} />
            </button>
            <div className="border-b border-slate-200 pb-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                ReliefSync Donation Receipt
              </div>
              <h2 className="text-lg font-black text-slate-900">
                Receipt #{activeReceipt.receipt_number}
              </h2>
            </div>

            <div className="space-y-2 text-xs text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-500">Donor Organization:</span>
                <span className="font-bold text-slate-900">{activeReceipt.donor_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Campaign / Disaster:</span>
                <span className="font-semibold text-slate-900">{activeReceipt.disaster_name || "General Relief Fund"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Type:</span>
                <span className="font-semibold uppercase">{activeReceipt.donation_type}</span>
              </div>
              {activeReceipt.donation_type === "monetary" ? (
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount:</span>
                  <span className="font-bold text-emerald-700">₹{Number(activeReceipt.amount_inr || 0).toLocaleString("en-IN")}</span>
                </div>
              ) : (
                <div className="pt-1">
                  <div className="text-slate-500 mb-1">Donated Items:</div>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {(activeReceipt.items || []).map((it: any, idx: number) => (
                      <li key={idx}>
                        {it.quantity} {it.unit} — {it.name}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-slate-100">
                <span className="text-slate-500">Recorded At:</span>
                <span>{new Date(activeReceipt.created_at).toLocaleString()}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 print:hidden pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Printer size={14} /> Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </Shell>
  );
}
