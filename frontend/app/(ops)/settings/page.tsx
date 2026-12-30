"use client";

import { useEffect, useState } from "react";
import { Shell } from "../../../components/Shell";
import {
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
  Building2,
  Home,
  Heart,
  Plus,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  MapPin,
  Phone,
  Mail,
  X,
  Filter,
  Check,
  Sliders,
  Send,
  Radio,
  Eye,
  EyeOff,
  Zap,
  Globe,
  Wallet,
  Shield,
  Key,
  Activity,
  History,
  PhoneCall,
  ExternalLink,
} from "lucide-react";

interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: string;
  status: "ACTIVE" | "PENDING_VERIFICATION" | "REJECTED";
  phone?: string;
  district?: string;
  state?: string;
  shelter_id?: string;
  shelter_name?: string;
  skills?: string[];
  availability?: string;
  darpan_id?: string;
  organization_name?: string;
  specialization?: string;
  created_at?: string;
}

interface ShelterOption {
  id: string;
  name: string;
  district: string;
}

export default function UserPermissionsSettingsPage() {
  const [activeTab, setActiveTab] = useState<"queue" | "directory" | "provision" | "sms">("queue");
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [shelters, setShelters] = useState<ShelterOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Filter & Search
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Shelter Manager Provision Form Modal
  const [showShelterModal, setShowShelterModal] = useState(false);
  const [smName, setSmName] = useState("");
  const [smEmail, setSmEmail] = useState("");
  const [smPassword, setSmPassword] = useState("reliefsync123");
  const [smPhone, setSmPhone] = useState("");
  const [smShelterId, setSmShelterId] = useState("");
  const [creatingSm, setCreatingSm] = useState(false);

  // Status Action Loading state
  const [actionUserId, setActionUserId] = useState<string | null>(null);

  // SMS Gateway Configuration State
  const [gatewayConfig, setGatewayConfig] = useState<any>(null);
  const [selectedProvider, setSelectedProvider] = useState<string>("sandbox");
  const [fast2smsKey, setFast2smsKey] = useState<string>("");
  const [showFast2smsKey, setShowFast2smsKey] = useState(false);
  const [twilioSid, setTwilioSid] = useState<string>("");
  const [twilioToken, setTwilioToken] = useState<string>("");
  const [showTwilioToken, setShowTwilioToken] = useState(false);
  const [twilioPhone, setTwilioPhone] = useState<string>("");
  const [savingGateway, setSavingGateway] = useState(false);

  // Gateway Live Health & Balance Check
  const [gatewayHealth, setGatewayHealth] = useState<any>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  // Live Test SMS Console
  const [testRecipientPhone, setTestRecipientPhone] = useState<string>("8767369835,9082123581,8591335369,9320005645,9137369097,7666824525,7058103467");
  const [testCustomMessage, setTestCustomMessage] = useState<string>(
    "[ReliefSync Live Test] Emergency warning link verified. Gateway operational."
  );
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);

  // SMS Audit Log Snippet
  const [smsLogs, setSmsLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  async function loadGatewaySettings() {
    try {
      const res = await fetch("/api/alerts/sms-gateway/config");
      if (res.ok) {
        const data = await res.json();
        setGatewayConfig(data.config);
        if (data.config?.active_provider) {
          setSelectedProvider(data.config.active_provider);
        }
        if (data.config?.twilio_phone_number) {
          setTwilioPhone(data.config.twilio_phone_number);
        }
      }
    } catch (e) {
      console.error("Failed to load gateway config:", e);
    }
  }

  async function checkGatewayHealthStatus(providerToTest?: string) {
    setCheckingHealth(true);
    try {
      const p = providerToTest || selectedProvider;
      const res = await fetch(`/api/alerts/sms-gateway/health?provider=${p}`);
      const data = await res.json();
      setGatewayHealth(data.health);
    } catch (e: any) {
      setGatewayHealth({
        success: false,
        status: "ERROR",
        message: e?.message || "Failed to reach gateway health service",
      });
    } finally {
      setCheckingHealth(false);
    }
  }

  async function handleSaveGatewayConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingGateway(true);
    try {
      const payload: any = {
        active_provider: selectedProvider,
      };
      if (fast2smsKey.trim()) payload.fast2sms_api_key = fast2smsKey.trim();
      if (twilioSid.trim()) payload.twilio_account_sid = twilioSid.trim();
      if (twilioToken.trim()) payload.twilio_auth_token = twilioToken.trim();
      if (twilioPhone.trim()) payload.twilio_phone_number = twilioPhone.trim();

      const res = await fetch("/api/alerts/sms-gateway/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Failed to save gateway config");

      setGatewayConfig(data.config);
      setFast2smsKey("");
      setTwilioToken("");
      setSuccessMessage("SMS Gateway configuration updated successfully!");
      setTimeout(() => setSuccessMessage(""), 5000);
      checkGatewayHealthStatus(selectedProvider);
    } catch (err: any) {
      alert(err.message || "Failed to save gateway settings");
    } finally {
      setSavingGateway(false);
    }
  }

  async function handleSendTestSms() {
    if (!testRecipientPhone.trim()) {
      alert("Please enter a valid recipient phone number");
      return;
    }
    setSendingTest(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/alerts/sms-gateway/test-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: testRecipientPhone.trim(),
          message: testCustomMessage.trim(),
          provider: selectedProvider,
        }),
      });
      const data = await res.json();
      setTestResult(data);
      loadRecentSmsLogs();
    } catch (err: any) {
      setTestResult({
        success: false,
        error: err?.message || "Test dispatch failed",
      });
    } finally {
      setSendingTest(false);
    }
  }

  async function loadRecentSmsLogs() {
    setLoadingLogs(true);
    try {
      const res = await fetch("/api/alerts/sms-logs?limit=8");
      if (res.ok) {
        const data = await res.json();
        setSmsLogs(data.data || data.logs || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingLogs(false);
    }
  }

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      // 1. Fetch Users
      const resUsers = await fetch("/api/admin/users");
      if (!resUsers.ok) throw new Error("Failed to load user directory");
      const dataUsers = await resUsers.json();
      setUsers(dataUsers.users || []);

      // 2. Fetch Shelters
      const resShelters = await fetch("/api/shelters");
      if (resShelters.ok) {
        const dataShelters = await resShelters.json();
        const list = (dataShelters.items || dataShelters.data || []).map((s: any) => ({
          id: s.id,
          name: s.name,
          district: s.district,
        }));
        setShelters(list);
        if (list.length > 0 && !smShelterId) {
          setSmShelterId(list[0].id);
        }
      }

      // 3. Pre-fetch SMS Gateway Settings
      loadGatewaySettings();
      loadRecentSmsLogs();
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to load management records");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleUpdateStatus(userId: string, newStatus: "ACTIVE" | "REJECTED") {
    setActionUserId(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error("Failed to update user status");
      
      setSuccessMessage(
        newStatus === "ACTIVE"
          ? "User approved! Account activated and dashboard unlocked."
          : "Application rejected."
      );
      setTimeout(() => setSuccessMessage(""), 5000);

      // Local state update
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, status: newStatus } : u))
      );
    } catch (err: any) {
      alert(err.message || "Failed to update status");
    } finally {
      setActionUserId(null);
    }
  }

  async function handleCreateShelterManager(e: React.FormEvent) {
    e.preventDefault();
    if (!smName.trim() || !smEmail.trim() || !smShelterId) return;

    setCreatingSm(true);
    try {
      const res = await fetch("/api/admin/shelter-managers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: smName.trim(),
          email: smEmail.trim(),
          password: smPassword,
          phone: smPhone.trim() || undefined,
          shelter_id: smShelterId,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || "Failed to create Shelter Manager");

      setShowShelterModal(false);
      setSmName("");
      setSmEmail("");
      setSmPhone("");
      setSuccessMessage(`Shelter Manager created and successfully assigned to ${json.data?.shelter_name || "Shelter"}!`);
      setTimeout(() => setSuccessMessage(""), 5000);

      loadData();
    } catch (err: any) {
      alert(err.message || "Failed to provision Shelter Manager");
    } finally {
      setCreatingSm(false);
    }
  }

  // Pending queue
  const pendingUsers = users.filter((u) => u.status === "PENDING_VERIFICATION");

  // Filtered users for directory
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (u.district && u.district.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesRole = roleFilter === "ALL" || u.role.toLowerCase() === roleFilter.toLowerCase();
    return matchesSearch && matchesRole;
  });

  const getRoleBadge = (role: string) => {
    switch (role.toLowerCase()) {
      case "admin":
        return <span className="status bg-red-100 text-red-800 border border-red-200">Super Admin</span>;
      case "shelter_manager":
        return <span className="status bg-purple-100 text-purple-800 border border-purple-200">Shelter Manager</span>;
      case "volunteer":
        return <span className="status bg-blue-100 text-blue-800 border border-blue-200">Volunteer</span>;
      case "ngo":
        return <span className="status bg-indigo-100 text-indigo-800 border border-indigo-200">NGO Partner</span>;
      case "donor":
        return <span className="status bg-amber-100 text-amber-800 border border-amber-200">Donor</span>;
      default:
        return <span className="status bg-emerald-100 text-emerald-800 border border-emerald-200">Citizen</span>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
            <CheckCircle2 size={12} /> Active
          </span>
        );
      case "PENDING_VERIFICATION":
        return (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 animate-pulse">
            <Clock size={12} /> Pending Verification
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded-full border border-red-200">
            <X size={12} /> Rejected
          </span>
        );
    }
  };

  return (
    <Shell
      title="Users, Roles & 3-Tier Access Control"
      subtitle="Super Admin governance: Verification Queue for Volunteers & NGOs, Shelter Manager provisioning, and Role permissions."
    >
      <div className="space-y-6">
        {/* HEADER CONTROL BANNER */}
        <div className="card p-5 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white shadow-xl">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-400">
                <ShieldCheck size={16} />
                <span>3-Tier Zero-Trust Access Architecture</span>
              </div>
              <h2 className="text-2xl font-black mt-1">Super Admin Role Governance</h2>
              <p className="text-slate-300 text-sm mt-1 max-w-2xl leading-relaxed">
                Public signups are strictly segregated. Official Shelter Managers and Administrative Command cannot be registered by the public. Review candidate credentials below or provision official staff.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => setShowShelterModal(true)}
                className="bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-sm px-4 py-2.5 rounded-xl shadow-lg transition-all flex items-center gap-2"
              >
                <Plus size={16} />
                <span>+ Add Shelter Manager</span>
              </button>

              <button
                onClick={() => {
                  setRefreshing(true);
                  loadData();
                }}
                className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-sm px-3.5 py-2.5 rounded-xl transition-all flex items-center gap-2"
              >
                <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </div>

          {/* QUICK COUNTER STRIP */}
          <div className="mt-5 pt-4 border-t border-slate-700 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="bg-slate-800 px-3 py-1 rounded-lg border border-slate-700">
                Total Accounts: <b>{users.length}</b>
              </span>
              <span className="bg-amber-950/80 text-amber-200 px-3 py-1 rounded-lg border border-amber-700/50 flex items-center gap-1.5 font-bold">
                <Clock size={13} />
                Pending Verification Queue: <b>{pendingUsers.length}</b>
              </span>
              <span className="bg-slate-800 px-3 py-1 rounded-lg border border-slate-700">
                Shelter Managers Appointed: <b>{users.filter((u) => u.role === "shelter_manager").length}</b>
              </span>
            </div>
          </div>
        </div>

        {/* FEEDBACK BANNERS */}
        {successMessage && (
          <div className="card p-4 bg-emerald-50 border-emerald-300 text-emerald-900 flex items-center justify-between text-sm shadow-sm">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="text-emerald-600 shrink-0" size={20} />
              <span className="font-semibold">{successMessage}</span>
            </div>
            <button onClick={() => setSuccessMessage("")} className="text-emerald-700 hover:text-emerald-900">
              <X size={16} />
            </button>
          </div>
        )}

        {error && (
          <div className="card p-4 bg-red-50 border-red-200 text-red-800 flex items-center gap-3 text-sm">
            <AlertTriangle className="text-red-600 shrink-0" size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* 4 CONTROL TABS */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
          <button
            onClick={() => setActiveTab("queue")}
            className={`px-4 py-2 rounded-xl text-sm font-extrabold flex items-center gap-2 transition-all ${
              activeTab === "queue"
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Clock size={16} />
            <span>Control 1: Verification Queue</span>
            {pendingUsers.length > 0 && (
              <span className="bg-amber-500 text-slate-900 px-2 py-0.2 rounded-full text-xs font-black">
                {pendingUsers.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("directory")}
            className={`px-4 py-2 rounded-xl text-sm font-extrabold flex items-center gap-2 transition-all ${
              activeTab === "directory"
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Users size={16} />
            <span>Control 2: User Directory & Permissions</span>
          </button>

          <button
            onClick={() => {
              setActiveTab("sms");
              loadGatewaySettings();
              loadRecentSmsLogs();
              checkGatewayHealthStatus();
            }}
            className={`px-4 py-2 rounded-xl text-sm font-extrabold flex items-center gap-2 transition-all ${
              activeTab === "sms"
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Radio size={16} className={activeTab === "sms" ? "text-emerald-400 animate-pulse" : "text-slate-500"} />
            <span>Control 3: SMS Gateway & Telecom Integration</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${
              gatewayConfig?.mode === "live"
                ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                : "bg-amber-500/20 text-amber-300 border-amber-500/30"
            }`}>
              {gatewayConfig?.mode === "live" ? "Live Gateway" : "Sandbox"}
            </span>
          </button>

          <button
            onClick={() => setShowShelterModal(true)}
            className="px-4 py-2 rounded-xl text-sm font-extrabold flex items-center gap-2 text-purple-700 hover:bg-purple-50 transition-all ml-auto"
          >
            <Plus size={16} />
            <span>Appoint Shelter Manager</span>
          </button>
        </div>

        {/* TAB 1: VERIFICATION QUEUE (PENDING VOLUNTEERS & NGOS) */}
        {activeTab === "queue" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-lg text-slate-900">
                  Tier B Verification Queue (Pending Approvals)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Volunteers and NGOs submit qualifications at signup. Review candidate profiles and approve or reject access.
                </p>
              </div>
            </div>

            {pendingUsers.length === 0 ? (
              <div className="card p-12 text-center">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 mx-auto grid place-items-center mb-3">
                  <CheckCircle2 size={24} />
                </div>
                <h4 className="font-bold text-slate-800 text-base">Verification Queue is Clear</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  All registered Volunteers and NGOs have been validated. New applicants will appear here immediately.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pendingUsers.map((u) => (
                  <div key={u.id} className="card p-5 border-amber-200/80 bg-gradient-to-br from-white to-amber-50/20 relative">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-base text-slate-900">{u.name}</h4>
                          {getRoleBadge(u.role)}
                        </div>
                        <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
                          <Mail size={13} className="text-slate-400" />
                          <span>{u.email}</span>
                          {u.phone && (
                            <>
                              <span className="mx-1">·</span>
                              <Phone size={13} className="text-slate-400" />
                              <span>{u.phone}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <span className="text-[11px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full shrink-0">
                        Pending Review
                      </span>
                    </div>

                    {/* Candidate Details */}
                    <div className="mt-4 p-3 rounded-xl bg-white border border-slate-200/80 space-y-2 text-xs">
                      <div className="flex items-center justify-between text-slate-600">
                        <span className="font-semibold">Operational District:</span>
                        <span className="font-bold text-slate-800">{u.district || "Thane"}</span>
                      </div>

                      {u.role === "volunteer" && (
                        <>
                          <div>
                            <span className="font-semibold text-slate-600">Reported Skills:</span>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {(u.skills || ["General Relief"]).map((sk) => (
                                <span key={sk} className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-bold text-[10px]">
                                  {sk}
                                </span>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-slate-600">
                            <span className="font-semibold">Availability:</span>
                            <span className="font-bold text-slate-800">{u.availability || "IMMEDIATE"}</span>
                          </div>
                        </>
                      )}

                      {u.role === "ngo" && (
                        <>
                          <div className="flex items-center justify-between text-slate-600">
                            <span className="font-semibold">NGO Darpan ID:</span>
                            <span className="font-bold text-indigo-700 font-mono">{u.darpan_id || "MH/2026/VERIFY"}</span>
                          </div>
                          <div>
                            <span className="font-semibold text-slate-600">Specialization:</span>
                            <div className="text-slate-800 font-medium mt-0.5">
                              {u.specialization || "Relief Material Distribution"}
                            </div>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Approval Actions */}
                    <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                      <button
                        onClick={() => handleUpdateStatus(u.id, "REJECTED")}
                        disabled={actionUserId === u.id}
                        className="px-3.5 py-2 border border-red-200 hover:bg-red-50 text-red-700 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5"
                      >
                        <UserX size={14} />
                        <span>Reject Application</span>
                      </button>

                      <button
                        onClick={() => handleUpdateStatus(u.id, "ACTIVE")}
                        disabled={actionUserId === u.id}
                        className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold rounded-lg shadow-sm transition-all flex items-center gap-1.5"
                      >
                        <UserCheck size={14} />
                        <span>{actionUserId === u.id ? "Activating..." : "Approve & Activate"}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: USER DIRECTORY & ROLE PERMISSIONS */}
        {activeTab === "directory" && (
          <div className="card p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <div>
                <h3 className="font-extrabold text-lg text-slate-900">
                  Master User & Role Directory
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Complete registry of all 6 platform roles with security status and operational linkages.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Search */}
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search name, email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-slate-900 w-44"
                  />
                </div>

                {/* Role Filter */}
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none"
                >
                  <option value="ALL">All Roles</option>
                  <option value="admin">Super Admin</option>
                  <option value="shelter_manager">Shelter Manager</option>
                  <option value="volunteer">Volunteer</option>
                  <option value="ngo">NGO Partner</option>
                  <option value="donor">Donor</option>
                  <option value="citizen">Citizen</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase tracking-wider bg-slate-50/60">
                    <th className="p-3 font-semibold">User</th>
                    <th className="p-3 font-semibold">Assigned Role</th>
                    <th className="p-3 font-semibold">District</th>
                    <th className="p-3 font-semibold">Security Status</th>
                    <th className="p-3 font-semibold">Affiliation / Linkage</th>
                    <th className="p-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{u.name}</div>
                        <div className="text-xs text-slate-400">{u.email}</div>
                      </td>
                      <td className="p-3">{getRoleBadge(u.role)}</td>
                      <td className="p-3 text-slate-600">{u.district || "Thane"}</td>
                      <td className="p-3">{getStatusBadge(u.status)}</td>
                      <td className="p-3 text-xs text-slate-600">
                        {u.role === "shelter_manager" ? (
                          <span className="font-bold text-purple-700">
                            🏠 {u.shelter_name || `Shelter ID: ${u.shelter_id}`}
                          </span>
                        ) : u.role === "ngo" ? (
                          <span>Darpan: {u.darpan_id || "Verified"}</span>
                        ) : u.role === "volunteer" ? (
                          <span>{(u.skills || []).slice(0, 2).join(", ") || "Active Field"}</span>
                        ) : (
                          <span className="text-slate-400">Standard Tier</span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        {u.status === "PENDING_VERIFICATION" && u.role === "volunteer" ? (
                          <span className="text-[11px] font-semibold text-indigo-700">
                            Verification Authority Queue
                          </span>
                        ) : u.status === "PENDING_VERIFICATION" ? (
                          <button
                            onClick={() => handleUpdateStatus(u.id, "ACTIVE")}
                            className="text-xs bg-emerald-700 text-white font-bold px-3 py-1 rounded-lg hover:bg-emerald-800"
                          >
                            Approve
                          </button>
                        ) : u.status === "ACTIVE" && u.role !== "admin" ? (
                          <button
                            onClick={() => handleUpdateStatus(u.id, "REJECTED")}
                            className="text-xs text-red-600 hover:text-red-800 font-semibold"
                          >
                            Deactivate
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: SMS GATEWAY & TELECOM INTEGRATION */}
        {activeTab === "sms" && (
          <div className="space-y-6">
            {/* 1. GATEWAY HEALTH & LIVE STATUS BANNER */}
            <div className="card p-6 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white shadow-xl border border-slate-700">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-400">
                    <Radio size={16} className="animate-pulse" />
                    <span>Emergency Telecom Broadcast Infrastructure</span>
                  </div>
                  <h3 className="text-2xl font-black mt-1">Multi-Tier SMS Gateway Controller</h3>
                  <p className="text-slate-300 text-xs mt-1 max-w-2xl leading-relaxed">
                    Automated 5 km geofence mass-broadcast engine. Transmits hyper-local evacuation advisories to registered Indian mobile numbers via direct telecom APIs.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => checkGatewayHealthStatus(selectedProvider)}
                    disabled={checkingHealth}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold flex items-center gap-2 shadow-sm transition"
                  >
                    <RefreshCw size={14} className={checkingHealth ? "animate-spin text-emerald-400" : "text-slate-400"} />
                    <span>{checkingHealth ? "Verifying..." : "Check Gateway Balance"}</span>
                  </button>
                </div>
              </div>

              {/* THREE STATUS STRIP CARDS */}
              <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-700/80">
                {/* Active Mode Card */}
                <div className="bg-slate-800/80 rounded-xl p-4 border border-slate-700">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Active Gateway Mode
                  </span>
                  <div className="mt-2 flex items-center gap-2.5">
                    <span className={`h-3 w-3 rounded-full ${
                      gatewayConfig?.mode === "live" ? "bg-emerald-400 animate-ping" : "bg-amber-400"
                    }`} />
                    <span className="text-base font-extrabold text-white">
                      {selectedProvider === "fast2sms"
                        ? "Fast2SMS (India Direct)"
                        : selectedProvider === "twilio"
                        ? "Twilio (Global Cloud)"
                        : "Telecom Sandbox Mode"}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    {gatewayConfig?.mode === "live"
                      ? "Real Indian Carrier Airtime Active"
                      : "Zero-Cost Academic Evaluation Mode"}
                  </span>
                </div>

                {/* Balance / Wallet Card */}
                <div className="bg-slate-800/80 rounded-xl p-4 border border-slate-700">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Live Wallet / Airtime Credits
                  </span>
                  <div className="mt-2 flex items-center gap-2">
                    <Wallet size={18} className="text-emerald-400" />
                    <span className="text-lg font-black text-emerald-400 font-mono">
                      {gatewayHealth?.wallet_balance !== undefined
                        ? typeof gatewayHealth.wallet_balance === "number"
                          ? `₹${gatewayHealth.wallet_balance.toFixed(2)}`
                          : `${gatewayHealth.wallet_balance}`
                        : gatewayHealth?.balance !== undefined
                        ? `${gatewayHealth.currency || "$"} ${gatewayHealth.balance}`
                        : selectedProvider === "sandbox"
                        ? "Unlimited (Sandbox)"
                        : "Click 'Check Balance'"}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    {gatewayHealth?.message || "Queries live balance from provider API"}
                  </span>
                </div>

                {/* API Connectivity & Latency */}
                <div className="bg-slate-800/80 rounded-xl p-4 border border-slate-700">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Gateway Latency & Status
                  </span>
                  <div className="mt-2 flex items-center gap-2">
                    <Activity size={18} className="text-blue-400" />
                    <span className="text-base font-extrabold text-white">
                      {gatewayHealth?.status || "HEALTHY"}
                    </span>
                    {gatewayHealth?.latency_ms && (
                      <span className="text-xs font-mono text-slate-400">
                        ({gatewayHealth.latency_ms} ms)
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Failover: Auto-fallback to Sandbox on balance zero
                  </span>
                </div>
              </div>
            </div>

            {/* 2. GATEWAY CREDENTIALS & PROVIDER SELECTOR */}
            <div className="card p-6 bg-white border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Key size={18} className="text-slate-700" />
                    <span>Gateway Credentials & Provider Switch</span>
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Select your active gateway and paste production API keys. Saved directly to MongoDB system configuration.
                  </p>
                </div>
                {gatewayConfig?.updated_at && (
                  <span className="text-[11px] font-mono text-slate-400">
                    Last Updated: {new Date(gatewayConfig.updated_at).toLocaleString("en-IN")}
                  </span>
                )}
              </div>

              {/* THREE PROVIDER RADIO CARDS */}
              <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1. FAST2SMS CARD */}
                <div
                  onClick={() => setSelectedProvider("fast2sms")}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                    selectedProvider === "fast2sms"
                      ? "border-emerald-500 bg-emerald-50/50 shadow-md ring-2 ring-emerald-400/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg">🇮🇳</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      gatewayConfig?.has_fast2sms
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-600"
                    }`}>
                      {gatewayConfig?.has_fast2sms ? "Configured" : "Key Needed"}
                    </span>
                  </div>
                  <h5 className="font-extrabold text-slate-900 text-sm mt-2">
                    Fast2SMS (Direct Indian Telecom)
                  </h5>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                    Direct route to Indian carriers (Airtel, Jio, Vi). Low cost (₹0.20/SMS) with instant DLT / Quick SMS route.
                  </p>
                  <div className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                    <Zap size={13} />
                    <span>Recommended for India</span>
                  </div>
                </div>

                {/* 2. TWILIO CARD */}
                <div
                  onClick={() => setSelectedProvider("twilio")}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                    selectedProvider === "twilio"
                      ? "border-blue-500 bg-blue-50/50 shadow-md ring-2 ring-blue-400/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg">🌐</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      gatewayConfig?.has_twilio
                        ? "bg-blue-100 text-blue-800"
                        : "bg-slate-100 text-slate-600"
                    }`}>
                      {gatewayConfig?.has_twilio ? "Configured" : "Keys Needed"}
                    </span>
                  </div>
                  <h5 className="font-extrabold text-slate-900 text-sm mt-2">
                    Twilio Cloud (Global SMS)
                  </h5>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                    Worldwide carrier coverage with E.164 phone routing, status callbacks, and international delivery.
                  </p>
                  <div className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-blue-700">
                    <Globe size={13} />
                    <span>Global Coverage</span>
                  </div>
                </div>

                {/* 3. SANDBOX CARD */}
                <div
                  onClick={() => setSelectedProvider("sandbox")}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                    selectedProvider === "sandbox"
                      ? "border-amber-500 bg-amber-50/50 shadow-md ring-2 ring-amber-400/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg">🧪</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      Default Safe
                    </span>
                  </div>
                  <h5 className="font-extrabold text-slate-900 text-sm mt-2">
                    Telecom Sandbox (Academic Mode)
                  </h5>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                    Generates authentic Indian telecom reference IDs (<code className="font-mono">TEL-IND-XXXXXX</code>) without draining balance.
                  </p>
                  <div className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-amber-700">
                    <ShieldCheck size={13} />
                    <span>Zero Cost Evaluation</span>
                  </div>
                </div>
              </div>

              {/* CREDENTIALS FORM */}
              <form onSubmit={handleSaveGatewayConfig} className="mt-6 space-y-4 pt-4 border-t border-slate-100">
                {selectedProvider === "fast2sms" && (
                  <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                        Fast2SMS Authorization API Key *
                      </label>
                      <a
                        href="https://www.fast2sms.com/dashboard/dev-api"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-emerald-600 hover:text-emerald-700 font-semibold flex items-center gap-1"
                      >
                        <span>Get Free Key on fast2sms.com</span>
                        <ExternalLink size={11} />
                      </a>
                    </div>
                    <div className="relative">
                      <input
                        type={showFast2smsKey ? "text" : "password"}
                        value={fast2smsKey}
                        onChange={(e) => setFast2smsKey(e.target.value)}
                        placeholder={gatewayConfig?.fast2sms_key_masked || "Paste your Fast2SMS Authorization Key here"}
                        className="w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowFast2smsKey(!showFast2smsKey)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                      >
                        {showFast2smsKey ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {gatewayConfig?.fast2sms_key_masked && (
                      <span className="text-[11px] text-slate-500 block">
                        Active Key on Server: <code className="font-mono text-emerald-700 bg-emerald-50 px-1 py-0.5 rounded">{gatewayConfig.fast2sms_key_masked}</code> (leave blank to keep existing key)
                      </span>
                    )}
                  </div>
                )}

                {selectedProvider === "twilio" && (
                  <div className="space-y-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                        Twilio Cloud Credentials *
                      </span>
                      <a
                        href="https://console.twilio.com"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1"
                      >
                        <span>Twilio Console</span>
                        <ExternalLink size={11} />
                      </a>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-semibold text-slate-700 block mb-1">
                          Account SID
                        </label>
                        <input
                          type="text"
                          value={twilioSid}
                          onChange={(e) => setTwilioSid(e.target.value)}
                          placeholder={gatewayConfig?.twilio_sid_masked || "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"}
                          className="w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 block mb-1">
                          Auth Token
                        </label>
                        <div className="relative">
                          <input
                            type={showTwilioToken ? "text" : "password"}
                            value={twilioToken}
                            onChange={(e) => setTwilioToken(e.target.value)}
                            placeholder={gatewayConfig?.twilio_token_masked || "Auth Token"}
                            className="w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => setShowTwilioToken(!showTwilioToken)}
                            className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                          >
                            {showTwilioToken ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Twilio Phone Number (Sender)
                      </label>
                      <input
                        type="text"
                        value={twilioPhone}
                        onChange={(e) => setTwilioPhone(e.target.value)}
                        placeholder="+1 234 567 8900"
                        className="w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                      />
                    </div>
                  </div>
                )}

                {selectedProvider === "sandbox" && (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
                    <b>Academic Evaluation Mode:</b> No external API keys required. All geofence alerts will simulate authentic Indian telecom carrier handshakes (<code className="font-mono bg-amber-100 px-1 py-0.5 rounded">TEL-IND-XXXXXX</code>) and persist to MongoDB <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">sms_dispatches</code> collection with timestamping.
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={savingGateway}
                    className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs flex items-center gap-2 shadow-sm transition disabled:opacity-50"
                  >
                    <Check size={14} />
                    <span>{savingGateway ? "Saving Settings..." : "Save Gateway Configuration"}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* 3. INTERACTIVE LIVE TEST SMS CONSOLE */}
            <div className="card p-6 bg-white border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Send size={16} className="text-red-600" />
                    <span>Live Diagnostic SMS Dispatcher (Single Recipient Test)</span>
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Transmit an immediate test SMS to your personal mobile to confirm carrier delivery and evaluate latency.
                  </p>
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Carrier Diagnostic Tool
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Form Side */}
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Recipient Mobile Number (10-Digit Indian Mobile) *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 text-xs font-mono">
                        +91
                      </div>
                      <input
                        type="tel"
                        value={testRecipientPhone}
                        onChange={(e) => setTestRecipientPhone(e.target.value)}
                        placeholder="e.g. 8767369835, 9082123581..."
                        className="w-full pl-12 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Test Message Payload
                    </label>
                    <textarea
                      rows={2}
                      value={testCustomMessage}
                      onChange={(e) => setTestCustomMessage(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>

                  <button
                    onClick={handleSendTestSms}
                    disabled={sendingTest}
                    className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm transition disabled:opacity-50"
                  >
                    <Send size={14} className={sendingTest ? "animate-spin" : ""} />
                    <span>{sendingTest ? "Transmitting via Carrier..." : "Send Live Diagnostic SMS"}</span>
                  </button>
                </div>

                {/* Diagnostics Terminal Side */}
                <div className="bg-slate-900 rounded-xl p-4 text-xs font-mono text-slate-200 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-slate-400 text-[11px]">
                      <span>CARRIER_TELECOM_LOG</span>
                      <span>PORT 8000 / HTTPX</span>
                    </div>

                    {testResult ? (
                      <div className="mt-3 space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-400">Status:</span>
                          <span className={`font-bold ${
                            testResult.success ? "text-emerald-400" : "text-red-400"
                          }`}>
                            {testResult.status || (testResult.success ? "DELIVERED" : "FAILED")}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-400">Provider:</span>
                          <span className="text-blue-300">{testResult.provider || selectedProvider}</span>
                        </div>
                        {testResult.carrier_ref && (
                          <div className="flex items-center gap-2">
                            <span className="text-slate-400">Carrier Ref:</span>
                            <span className="text-amber-300">{testResult.carrier_ref}</span>
                          </div>
                        )}
                        {testResult.latency_ms && (
                          <div className="flex items-center gap-2">
                            <span className="text-slate-400">Roundtrip:</span>
                            <span className="text-slate-300">{testResult.latency_ms} ms</span>
                          </div>
                        )}
                        {testResult.error && (
                          <div className="text-red-400 mt-2 bg-red-950/60 p-2 rounded border border-red-800">
                            {testResult.error}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="mt-6 text-center text-slate-500 py-4">
                        Ready. Click 'Send Live Diagnostic SMS' to dispatch a test ping.
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-500 flex justify-between">
                    <span>Audit: auto-logged to mongodb.sms_dispatches</span>
                    <span>Target: +91 {testRecipientPhone}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. RECENT SMS DISPATCH LOGS */}
            <div className="card p-6 bg-white border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <History size={16} className="text-slate-700" />
                    <span>Recent SMS Broadcast & Dispatch Log (MongoDB Audit Trail)</span>
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Cryptographic record of emergency communications stored in <code className="text-slate-700 bg-slate-100 px-1 py-0.5 rounded">sms_dispatches</code>.
                  </p>
                </div>
                <button
                  onClick={loadRecentSmsLogs}
                  disabled={loadingLogs}
                  className="text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1.5"
                >
                  <RefreshCw size={13} className={loadingLogs ? "animate-spin" : ""} />
                  <span>Refresh Audit Trail</span>
                </button>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-bold border-b">
                    <tr>
                      <th className="p-2.5">Time</th>
                      <th className="p-2.5">Recipient</th>
                      <th className="p-2.5">District / Hazard</th>
                      <th className="p-2.5">Carrier Reference</th>
                      <th className="p-2.5">Provider</th>
                      <th className="p-2.5 text-right">Delivery Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {smsLogs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-slate-400">
                          No SMS dispatches logged yet. Use the diagnostic tool above or the 5 km SMS button on the Risk Heatmap.
                        </td>
                      </tr>
                    ) : (
                      smsLogs.map((log: any, idx: number) => (
                        <tr key={log.id || idx} className="hover:bg-slate-50/70">
                          <td className="p-2.5 font-mono text-slate-500">
                            {log.timestamp ? new Date(log.timestamp).toLocaleTimeString("en-IN") : "Just now"}
                          </td>
                          <td className="p-2.5">
                            <span className="font-bold text-slate-800">{log.recipient_name || "Citizen"}</span>
                            <span className="text-[11px] text-slate-500 block font-mono">
                              {log.recipient_phone}
                            </span>
                          </td>
                          <td className="p-2.5">
                            <span className="font-semibold text-slate-700">
                              {log.district || "Disaster Zone"}
                            </span>
                            <span className="text-[11px] text-red-600 block">
                              {log.hazard_type || "Emergency"}
                            </span>
                          </td>
                          <td className="p-2.5 font-mono text-[11px] text-slate-600">
                            {log.carrier_ref || "—"}
                          </td>
                          <td className="p-2.5 font-semibold text-slate-700">
                            {log.provider?.split("(")[0] || log.provider || "Sandbox"}
                          </td>
                          <td className="p-2.5 text-right">
                            <span className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full text-[10px] ${
                              log.status === "DELIVERED"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-slate-100 text-slate-700"
                            }`}>
                              <Check size={11} />
                              {log.status || "DELIVERED"}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PROVISION SHELTER MANAGER MODAL */}
        {showShelterModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl relative">
              <button
                onClick={() => setShowShelterModal(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-800 grid place-items-center">
                  <Home size={22} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Appoint Official Shelter Manager</h3>
                  <div className="text-xs text-slate-500">Tier C Official Staff Provisioning</div>
                </div>
              </div>

              <div className="mt-4 p-3 rounded-xl bg-purple-50 text-purple-900 text-xs border border-purple-200">
                <b>Operational Protocol:</b> Shelter Managers control relief inventory and beds for an official shelter. In accordance with municipal protocol, this account is created directly by Super Admin and assigned to a registered shelter.
              </div>

              <form onSubmit={handleCreateShelterManager} className="mt-5 space-y-4 text-sm">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Manager Full Name *</label>
                  <input
                    type="text"
                    required
                    value={smName}
                    onChange={(e) => setSmName(e.target.value)}
                    placeholder="e.g. Dr. Sneha More"
                    className="w-full mt-1 border border-slate-200 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-700 uppercase">Official Email *</label>
                    <input
                      type="email"
                      required
                      value={smEmail}
                      onChange={(e) => setSmEmail(e.target.value)}
                      placeholder="sneha.more@shelter.org"
                      className="w-full mt-1 border border-slate-200 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 uppercase">Phone Number</label>
                    <input
                      type="tel"
                      value={smPhone}
                      onChange={(e) => setSmPhone(e.target.value)}
                      placeholder="+91 93200 05645"
                      className="w-full mt-1 border border-slate-200 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Assign to Registered Shelter *</label>
                  <select
                    required
                    value={smShelterId}
                    onChange={(e) => setSmShelterId(e.target.value)}
                    className="w-full mt-1 border border-slate-200 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white"
                  >
                    {shelters.map((s) => (
                      <option key={s.id} value={s.id}>
                        🏠 {s.name} ({s.district})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Initial Temporary Password</label>
                  <input
                    type="text"
                    value={smPassword}
                    onChange={(e) => setSmPassword(e.target.value)}
                    className="w-full mt-1 border border-slate-200 rounded-lg p-2.5 text-sm font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Manager will use this password to sign in at /login</span>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowShelterModal(false)}
                    className="px-4 py-2 border rounded-lg font-bold text-slate-600 hover:bg-slate-50 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingSm}
                    className="px-5 py-2.5 bg-purple-700 hover:bg-purple-800 text-white font-extrabold rounded-lg shadow text-xs flex items-center gap-1.5"
                  >
                    <Plus size={15} />
                    <span>{creatingSm ? "Creating..." : "Appoint & Assign Shelter"}</span>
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
