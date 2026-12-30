"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Shell } from "../../../components/Shell";
import {
  ShieldCheck,
  FileText,
  CheckCircle2,
  XCircle,
  RefreshCw,
  UserPlus,
  Eye,
  Award,
  CreditCard,
  ShieldAlert,
  MapPin,
  Search,
} from "lucide-react";

const VolunteerHeatmap = dynamic(() => import("../../../components/VolunteerHeatmap"), {
  ssr: false,
  loading: () => (
    <div className="h-[380px] w-full rounded-2xl border border-slate-200 bg-slate-100 flex items-center justify-center text-xs text-slate-500">
      Loading volunteer geographic heatmap...
    </div>
  ),
});

type VolunteerApp = {
  id: string;
  user_id?: string;
  name: string;
  email?: string;
  phone?: string;
  district?: string;
  state?: string;
  skills?: string[];
  specialization?: string;
  aadhaar_number?: string;
  aadhaar_document?: string | null;
  aadhaar_filename?: string | null;
  specialization_document?: string | null;
  specialization_filename?: string | null;
  verification_status?: string;
  status: string;
  verified_by?: string;
  verification_notes?: string;
  location?: { lat?: number; lng?: number };
  lat?: number;
  lng?: number;
  created_at?: string;
};

export default function VolunteerVerificationPage() {
  const [volunteers, setVolunteers] = useState<VolunteerApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [areaFilter, setAreaFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string } | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Super Admin: Provision Verification Authority Login
  const [showCreateAuth, setShowCreateAuth] = useState(false);
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPhone, setAuthPhone] = useState("");
  const [authPassword, setAuthPassword] = useState("verifier123");
  const [createdAuthCreds, setCreatedAuthCreds] = useState<{ name: string; email: string; password: string } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const u = localStorage.getItem("reliefsync_user");
        if (u) setCurrentUser(JSON.parse(u));
      } catch {}
    }
    loadVolunteers();
  }, []);

  const isVerificationAuthority = currentUser?.role === "verification_authority";
  const isSuperAdmin = currentUser?.role === "super_admin" || currentUser?.role === "admin";

  async function loadVolunteers() {
    setLoading(true);
    try {
      const res = await fetch("/api/verification/volunteers");
      if (res.ok) {
        const data = await res.json();
        setVolunteers(data.items || []);
      }
    } catch {}
    finally {
      setLoading(false);
    }
  }

  async function handleDecision(volId: string, decision: "APPROVE" | "REJECT") {
    let notes = "";
    if (decision === "REJECT") {
      const r = window.prompt("Enter rejection reason (e.g. Blurry Aadhaar / Invalid certificate):", "Document verification failed");
      if (r === null) return;
      notes = r;
    } else {
      notes = "Aadhaar & specialization documents verified.";
    }

    setProcessingId(volId);
    try {
      const res = await fetch(`/api/verification/volunteers/${volId}/decision`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          verifier_id: currentUser?.id,
          verifier_name: currentUser?.name || "Verification Authority",
          actor_role: currentUser?.role,
          notes,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Action failed");
      }
      loadVolunteers();
    } catch (err: any) {
      alert(err.message || "Failed to process verification");
    } finally {
      setProcessingId(null);
    }
  }

  async function handleCreateAuthority(e: React.FormEvent) {
    e.preventDefault();
    if (!authName.trim() || !authEmail.trim()) return;
    try {
      const res = await fetch("/api/admin/verification-authorities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: authName.trim(),
          email: authEmail.trim(),
          phone: authPhone.trim() || undefined,
          password: authPassword || "verifier123",
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Failed to create Verification Authority");
      }
      setCreatedAuthCreds({
        name: authName.trim(),
        email: authEmail.trim(),
        password: authPassword || "verifier123",
      });
      setShowCreateAuth(false);
      setAuthName("");
      setAuthEmail("");
      setAuthPhone("");
    } catch (err: any) {
      alert(err.message || "Failed to create account");
    }
  }

  const filtered = volunteers.filter((v) => {
    const matchesStatus = filterStatus === "ALL" || (v.status || "").toUpperCase() === filterStatus;
    const matchesArea = areaFilter === "ALL" || (v.district || "Unknown") === areaFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (v.name || "").toLowerCase().includes(q) ||
      (v.district || "").toLowerCase().includes(q) ||
      (v.specialization || "").toLowerCase().includes(q) ||
      (v.phone || "").includes(q);
    return matchesStatus && matchesArea && matchesSearch;
  });

  const pendingCount = volunteers.filter((v) => v.status === "PENDING_VERIFICATION").length;
  const activeCount = volunteers.filter((v) => v.status === "AVAILABLE").length;
  const onDutyCount = volunteers.filter((v) => v.status === "ON_DUTY").length;
  const inactiveCount = volunteers.filter((v) => v.status === "INACTIVE").length;
  const specialistCount = volunteers.filter((v) => v.specialization && v.specialization !== "General Relief").length;

  return (
    <Shell
      title="Volunteer Verification Authority (KYC & Credentials)"
      subtitle="Dedicated authority portal to verify volunteer Aadhaar identity, medical/rescue specializations, and approve field deployment."
    >
      <div className="space-y-6">
        {/* ROLE BANNER */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {isVerificationAuthority ? (
            <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
              <ShieldCheck size={16} />
              Authorized Verification Officer: {currentUser?.name} — Full KYC Approval Authority Active
            </div>
          ) : (
            <div className="px-3.5 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 flex items-center gap-2">
              <ShieldAlert size={16} className="text-amber-600" />
              {isSuperAdmin
                ? "Super Admin Oversight (Read-Only): Volunteer approvals are handled exclusively by the Volunteer Verification Authority."
                : "Read-Only View: Login as Volunteer Verification Authority to approve or reject applications."}
            </div>
          )}

          <div className="flex items-center gap-2">
            {isSuperAdmin && (
              <button
                onClick={() => setShowCreateAuth(true)}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 flex items-center gap-1.5"
              >
                <UserPlus size={14} />
                Create Verification Authority Login
              </button>
            )}
            <button
              onClick={loadVolunteers}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>
        </div>

        {createdAuthCreds && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 flex items-center justify-between">
            <div>
              <strong>Verification Authority Login Created:</strong>{" "}
              <span className="font-mono">
                {createdAuthCreds.name} · {createdAuthCreds.email} · Password: {createdAuthCreds.password}
              </span>
            </div>
            <button onClick={() => setCreatedAuthCreds(null)} className="font-bold underline">
              Dismiss
            </button>
          </div>
        )}

        {/* KPI CARDS */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Overall Volunteers</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{volunteers.length}</div>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="text-xs text-emerald-800 font-semibold">Active (Standby)</div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1">{activeCount}</div>
          </div>
          <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
            <div className="text-xs text-blue-800 font-semibold">On Duty</div>
            <div className="text-2xl font-extrabold text-blue-700 mt-1">{onDutyCount}</div>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
            <div className="text-xs text-amber-800 font-semibold">Pending KYC</div>
            <div className="text-2xl font-extrabold text-amber-700 mt-1">{pendingCount}</div>
          </div>
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
            <div className="text-xs text-indigo-800 font-semibold">Specialists / Inactive</div>
            <div className="text-2xl font-extrabold text-indigo-700 mt-1">
              {specialistCount} <span className="text-xs font-semibold text-slate-500">/ {inactiveCount}</span>
            </div>
          </div>
        </div>

        {/* FILTER TABS & SEARCH */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200">
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: "ALL", label: `Overall (${volunteers.length})` },
              { key: "AVAILABLE", label: `Active (${activeCount})` },
              { key: "ON_DUTY", label: `On Duty (${onDutyCount})` },
              { key: "INACTIVE", label: `Inactive (${inactiveCount})` },
              { key: "PENDING_VERIFICATION", label: `Pending KYC (${pendingCount})` },
              { key: "REJECTED", label: "Rejected" },
            ].map((st) => (
              <button
                key={st.key}
                onClick={() => setFilterStatus(st.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  filterStatus === st.key
                    ? "bg-slate-900 text-white"
                    : "bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[220px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, area, specialization..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        {/* VOLUNTEER GEOGRAPHIC HEATMAP + AREA BREAKDOWN */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <MapPin size={16} className="text-orange-600" />
                Volunteer Geographic Heatmap &amp; Area Distribution ({filtered.length} shown)
              </h3>
              <p className="text-xs text-slate-500">
                Visualize where volunteers are located across districts. Click any area pill or status tab to filter the heatmap.
              </p>
            </div>
          </div>

          {(() => {
            const areaCounts: Record<string, number> = {};
            volunteers.forEach((v) => {
              const d = (v.district || "Unknown").trim();
              areaCounts[d] = (areaCounts[d] || 0) + 1;
            });
            const entries = Object.entries(areaCounts).sort((a, b) => b[1] - a[1]);
            return (
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setAreaFilter("ALL")}
                  className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                    areaFilter === "ALL"
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  All Areas ({volunteers.length})
                </button>
                {entries.map(([areaName, cnt]) => (
                  <button
                    key={areaName}
                    onClick={() => setAreaFilter(areaName)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                      areaFilter === areaName
                        ? "bg-orange-600 text-white border-orange-600"
                        : "bg-orange-50 text-orange-900 border-orange-200 hover:bg-orange-100"
                    }`}
                  >
                    {areaName}: {cnt}
                  </button>
                ))}
              </div>
            );
          })()}

          <VolunteerHeatmap volunteers={filtered} />
        </div>

        {/* APPLICATIONS LIST */}
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((vol) => (
            <div key={vol.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">{vol.name}</h3>
                  <div className="text-xs text-slate-500">
                    {vol.district}, {vol.state} · {vol.phone} {vol.email ? `· ${vol.email}` : ""}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase border ${
                    vol.status === "PENDING_VERIFICATION"
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : vol.status === "REJECTED"
                      ? "bg-red-50 text-red-700 border-red-200"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200"
                  }`}
                >
                  {vol.status}
                </span>
              </div>

              {/* AADHAAR & SPECIALIZATION DETAILS */}
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <CreditCard size={14} className="text-slate-500" />
                    Aadhaar:{" "}
                    <strong className="font-mono text-slate-900">
                      {vol.aadhaar_number ? vol.aadhaar_number : "Not Provided"}
                    </strong>
                  </span>
                  {vol.aadhaar_document ? (
                    <button
                      onClick={() =>
                        setPreviewDoc({
                          title: `Aadhaar Card — ${vol.name}`,
                          url: vol.aadhaar_document!,
                        })
                      }
                      className="text-[11px] font-bold text-indigo-700 hover:underline flex items-center gap-1"
                    >
                      <Eye size={12} /> View Full Aadhaar
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-400">No Aadhaar file</span>
                  )}
                </div>

                {vol.aadhaar_document && !vol.aadhaar_document.startsWith("data:application/pdf") && (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewDoc({
                        title: `Aadhaar Card — ${vol.name}`,
                        url: vol.aadhaar_document!,
                      })
                    }
                    className="block w-full text-left"
                  >
                    <img
                      src={vol.aadhaar_document}
                      alt={`Aadhaar of ${vol.name}`}
                      className="h-24 w-auto rounded-lg border border-slate-200 object-contain bg-white hover:opacity-90"
                    />
                  </button>
                )}

                <div className="flex items-center justify-between pt-1 border-t border-slate-200/70">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <Award size={14} className="text-indigo-600" />
                    Specialization:{" "}
                    <strong className="text-slate-900">
                      {vol.specialization || "General Relief"}
                    </strong>
                  </span>
                  {vol.specialization_document ? (
                    <button
                      onClick={() =>
                        setPreviewDoc({
                          title: `Specialization Certificate (${vol.specialization}) — ${vol.name}`,
                          url: vol.specialization_document!,
                        })
                      }
                      className="text-[11px] font-bold text-indigo-700 hover:underline flex items-center gap-1"
                    >
                      <FileText size={12} /> View Full Certificate
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-400">No certificate</span>
                  )}
                </div>

                {vol.specialization_document && !vol.specialization_document.startsWith("data:application/pdf") && (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewDoc({
                        title: `Specialization Certificate (${vol.specialization}) — ${vol.name}`,
                        url: vol.specialization_document!,
                      })
                    }
                    className="block w-full text-left"
                  >
                    <img
                      src={vol.specialization_document}
                      alt={`Certificate of ${vol.name}`}
                      className="h-24 w-auto rounded-lg border border-slate-200 object-contain bg-white hover:opacity-90"
                    />
                  </button>
                )}

                {vol.skills && vol.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {vol.skills.map((sk) => (
                      <span key={sk} className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] text-slate-600">
                        {sk}
                      </span>
                    ))}
                  </div>
                )}

                {vol.verification_notes && (
                  <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                    Note: {vol.verification_notes}
                  </div>
                )}
              </div>

              {/* AUTHORITY ACTIONS */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-[11px] text-slate-400">
                  {vol.verified_by ? `Reviewed by: ${vol.verified_by}` : "Awaiting Verification Authority"}
                </span>

                {isVerificationAuthority && vol.status === "PENDING_VERIFICATION" && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleDecision(vol.id, "REJECT")}
                      disabled={processingId === vol.id}
                      className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 font-bold hover:bg-red-100 flex items-center gap-1"
                    >
                      <XCircle size={13} /> Reject
                    </button>
                    <button
                      onClick={() => handleDecision(vol.id, "APPROVE")}
                      disabled={processingId === vol.id}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 flex items-center gap-1"
                    >
                      <CheckCircle2 size={13} /> Approve &amp; Activate
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* DOCUMENT PREVIEW MODAL */}
        {previewDoc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-2xl space-y-3">
              <div className="flex items-center justify-between border-b pb-2">
                <h3 className="font-bold text-sm text-slate-900">{previewDoc.title}</h3>
                <button onClick={() => setPreviewDoc(null)} className="p-1 text-slate-400 hover:text-slate-700">
                  ✕
                </button>
              </div>
              {previewDoc.url.startsWith("data:application/pdf") ? (
                <iframe src={previewDoc.url} className="w-full h-[65vh] rounded-xl border" />
              ) : (
                <img src={previewDoc.url} alt={previewDoc.title} className="max-h-[65vh] mx-auto rounded-xl border object-contain" />
              )}
            </div>
          </div>
        )}

        {/* CREATE VERIFICATION AUTHORITY MODAL (SUPER ADMIN) */}
        {showCreateAuth && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="font-bold text-base text-slate-900">Provision Volunteer Verification Authority</h3>
                <button onClick={() => setShowCreateAuth(false)} className="text-slate-400 hover:text-slate-700">
                  ✕
                </button>
              </div>
              <form onSubmit={handleCreateAuthority} className="space-y-3 text-xs">
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Authority Officer Name"
                  className="w-full rounded-xl border border-slate-300 p-2.5"
                />
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="Login Email (e.g. verifier@reliefsync.org)"
                  className="w-full rounded-xl border border-slate-300 p-2.5"
                />
                <input
                  type="text"
                  value={authPhone}
                  onChange={(e) => setAuthPhone(e.target.value)}
                  placeholder="Phone Number"
                  className="w-full rounded-xl border border-slate-300 p-2.5"
                />
                <input
                  type="text"
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-xl border border-slate-300 p-2.5 font-mono"
                />
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateAuth(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700"
                  >
                    Create Login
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
