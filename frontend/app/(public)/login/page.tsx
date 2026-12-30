"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ShieldAlert,
  ShieldCheck,
  Lock,
  Mail,
  ArrowRight,
  Clock,
  UserCheck,
  Users,
  Building2,
  Heart,
  Home,
  AlertTriangle,
  Radio,
  Activity,
  Layers,
  Terminal,
  X,
  Check,
} from "lucide-react";
import { useEffect } from "react";

const DEMO_PERSONAS = [
  {
    role: "Super Admin",
    email: "admin@reliefsync.org",
    badge: "Full Command",
    borderClass: "border-l-4 border-l-red-600",
    icon: ShieldAlert,
    note: "Command Center Lead",
  },
  {
    role: "Volunteer Mgmt",
    email: "verifier@reliefsync.org",
    badge: "KYC Authority",
    borderClass: "border-l-4 border-l-teal-600",
    icon: ShieldCheck,
    note: "Aadhaar & Doc Approval",
  },
  {
    role: "Citizen",
    email: "rahul.patil@example.com",
    badge: "Instant Access",
    borderClass: "border-l-4 border-l-emerald-600",
    icon: Users,
    note: "SOS & 5km Alerts",
  },
  {
    role: "Volunteer",
    email: "priya.shinde@example.com",
    badge: "Field Verified",
    borderClass: "border-l-4 border-l-orange-500",
    icon: UserCheck,
    note: "Field Task Force",
  },
  {
    role: "Vol. (Pending)",
    email: "kunal.verma@example.com",
    badge: "Approval Test",
    borderClass: "border-l-4 border-l-amber-500",
    icon: Clock,
    note: "Paramedic Verification",
  },
  {
    role: "Shelter Manager",
    email: "anand.kadam@example.com",
    badge: "Facility Staff",
    borderClass: "border-l-4 border-l-sky-600",
    icon: Home,
    note: "Majiwada Shelter",
  },
  {
    role: "Inventory Mgmt",
    email: "inventory@reliefsync.org",
    badge: "Warehouse Ops",
    borderClass: "border-l-4 border-l-purple-600",
    icon: Building2,
    note: "Stock & Convoys",
  },
  {
    role: "NGO Partner",
    email: "rotary.thane@example.com",
    badge: "Darpan Verified",
    borderClass: "border-l-4 border-l-indigo-600",
    icon: Building2,
    note: "Relief Supply Logistics",
  },
  {
    role: "NGO (Pending)",
    email: "relief@goonj-sample.org",
    badge: "Approval Test",
    borderClass: "border-l-4 border-l-amber-600",
    icon: Clock,
    note: "Pending Admin Review",
  },
  {
    role: "Donor",
    email: "tata.relief@example.com",
    badge: "Instant Access",
    borderClass: "border-l-4 border-l-amber-500",
    icon: Heart,
    note: "Material & Funds",
  },
];

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isPendingParam = searchParams.get("pending");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("reliefsync123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pendingWarning, setPendingWarning] = useState(
    isPendingParam
      ? "Profile verification pending. Volunteer and NGO credentials undergo authority review prior to dispatch clearance."
      : ""
  );
  // Google OAuth State
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [customGoogleEmail, setCustomGoogleEmail] = useState("");
  const [customGoogleName, setCustomGoogleName] = useState("");

  // Initialize official Google Identity Services if client ID is provided
  useEffect(() => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) return;

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if ((window as any).google?.accounts?.id) {
        (window as any).google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response: any) => {
            if (response.credential) {
              await executeGoogleLogin("", "", response.credential);
            }
          },
        });
      }
    };
    document.body.appendChild(script);
  }, []);

  async function executeGoogleLogin(googleEmail: string, googleName?: string, credential?: string) {
    setGoogleLoading(true);
    setError("");
    setPendingWarning("");
    try {
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credential: credential || undefined,
          email: googleEmail ? googleEmail.trim() : undefined,
          name: googleName ? googleName.trim() : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || data.message || "Google authentication rejected");
      }

      if (data.status === "PENDING_VERIFICATION") {
        setPendingWarning(data.message || "Account status: Pending Verification.");
        setShowGoogleModal(false);
        return;
      }

      if (data.status === "REJECTED") {
        setError("Account clearance was denied by System Command.");
        setShowGoogleModal(false);
        return;
      }

      if (typeof window !== "undefined") {
        localStorage.setItem("reliefsync_token", data.token || "session_token");
        localStorage.setItem("reliefsync_user", JSON.stringify(data.user));
      }

      const targetDashboard = data.redirect_to || "/dashboard";
      router.push(targetDashboard);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Google Sign-In failed.");
    } finally {
      setGoogleLoading(false);
      setShowGoogleModal(false);
    }
  }

  function handleGoogleButtonClick() {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (clientId && typeof window !== "undefined" && (window as any).google?.accounts?.id) {
      try {
        (window as any).google.accounts.id.prompt();
        return;
      } catch (e) {
        console.warn("GSI Prompt failed, falling back to Google account chooser:", e);
      }
    }
    setShowGoogleModal(true);
  }

  async function handleLogin(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!email.trim()) {
      setError("Enter operational email identifier.");
      return;
    }

    setLoading(true);
    setError("");
    setPendingWarning("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || data.message || "Authentication rejected");
      }

      if (data.status === "PENDING_VERIFICATION") {
        setPendingWarning(
          data.message ||
            "Account status: Pending Verification. Field volunteers and NGO operators require manual administrative approval."
        );
        return;
      }

      if (data.status === "REJECTED") {
        setError("Account clearance was denied by System Command.");
        return;
      }

      if (typeof window !== "undefined") {
        localStorage.setItem("reliefsync_token", data.token || "session_token");
        localStorage.setItem("reliefsync_user", JSON.stringify(data.user));
      }

      const targetDashboard = data.redirect_to || "/dashboard";
      router.push(targetDashboard);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Invalid credentials. Verify username and password.");
    } finally {
      setLoading(false);
    }
  }

  function handleSelectPersona(personaEmail: string) {
    setEmail(personaEmail);
    setPassword("reliefsync123");
    setError("");
    setPendingWarning("");
  }

  return (
    <main className="min-h-screen grid lg:grid-cols-12 bg-[#0B1120]">
      {/* LEFT PANEL (5 COLUMNS: TACTICAL COMMAND OVERVIEW) */}
      <div className="lg:col-span-5 bg-[#070D18] border-r border-slate-800 p-8 sm:p-12 flex flex-col justify-between tactical-grid text-white relative">
        <div className="relative z-10">
          {/* Emblem Header */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-orange-600/15 border border-orange-500/30 text-orange-500 grid place-items-center shadow-xs">
              <ShieldAlert size={20} strokeWidth={2} />
            </div>
            <div>
              <div className="text-base font-black tracking-tight text-white flex items-center gap-2">
                RELIEFSYNC
                <span className="text-[10px] font-mono font-bold text-orange-400 bg-orange-950 border border-orange-800 px-1.5 py-0.2 rounded">
                  EOC-01
                </span>
              </div>
              <div className="text-[10px] font-mono text-slate-400 tracking-wider">
                EMERGENCY COMMAND NETWORK
              </div>
            </div>
          </div>

          {/* Mission Scope & Capabilities */}
          <div className="mt-12">
            <div className="text-[11px] font-mono font-bold text-orange-400 uppercase tracking-widest">
              MISSION CAPABILITIES
            </div>
            <h2 className="text-2xl font-black text-slate-100 tracking-tight mt-2 leading-snug">
              National Disaster Response & Resource Coordination System
            </h2>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Tactical incident control connecting citizens, field volunteers, relief shelters, and command authorities across 5 km geofenced risk zones.
            </p>
          </div>

          {/* Operational Capability List */}
          <div className="mt-8 space-y-3.5">
            <div className="p-3.5 rounded-md bg-slate-900/90 border border-slate-800 text-xs flex items-start gap-3">
              <div className="p-1 rounded bg-orange-950 text-orange-400 border border-orange-800 shrink-0 mt-0.5">
                <Radio size={13} strokeWidth={2} />
              </div>
              <div>
                <div className="font-bold text-slate-200">
                  Multi-Hazard 5km Geofenced Alerts
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Automated Indian telecom SMS broadcast (Jio, Airtel, Vi) triggered at danger thresholds.
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-md bg-slate-900/90 border border-slate-800 text-xs flex items-start gap-3">
              <div className="p-1 rounded bg-red-950 text-red-400 border border-red-800 shrink-0 mt-0.5">
                <Activity size={13} strokeWidth={2} />
              </div>
              <div>
                <div className="font-bold text-slate-200">
                  Real-Time Citizen SOS & Dispatch
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Automated volunteer routing with nearest-responder geo-triangulation.
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-md bg-slate-900/90 border border-slate-800 text-xs flex items-start gap-3">
              <div className="p-1 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 shrink-0 mt-0.5">
                <Layers size={13} strokeWidth={2} />
              </div>
              <div>
                <div className="font-bold text-slate-200">
                  Shelter Network & Supply Chain
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Dynamic occupancy telemetry and AI demand forecasting across districts.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Telemetry Status Footer */}
        <div className="mt-12 pt-4 border-t border-slate-800/80 text-[11px] font-mono text-slate-500 flex flex-col gap-1">
          <div className="flex items-center justify-between text-slate-400">
            <span>● SYSTEM STATUS: OPERATIONAL</span>
            <span className="text-emerald-400 font-bold">100% HEALTH</span>
          </div>
          <div className="text-[10px] text-slate-600">
            FEEDS: IMD · CWC · INCOIS · USGS · OPEN-METEO
          </div>
        </div>
      </div>

      {/* RIGHT PANEL (7 COLUMNS: CLEAN AUTHORITATIVE AUTHENTICATION CANVAS) */}
      <div className="lg:col-span-7 bg-[#F8FAFC] p-6 sm:p-12 lg:p-16 flex flex-col justify-center overflow-y-auto">
        <div className="max-w-md w-full mx-auto">
          {/* Section Header */}
          <div>
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500">
              OPERATIONAL ACCESS PORTAL
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
              Command Authentication
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Enter registered credentials. The platform routes authenticated sessions based on verified RBAC security tiers.
            </p>
          </div>

          {/* Pending Warning */}
          {pendingWarning && (
            <div className="mt-4 p-3.5 rounded-md bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2.5 shadow-xs">
              <Clock className="text-amber-700 shrink-0 mt-0.5" size={15} />
              <div>
                <div className="font-bold">Verification Pending (Tier B)</div>
                <div className="text-[11px] text-amber-800 mt-0.5">{pendingWarning}</div>
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="mt-4 p-3 rounded-md bg-red-50 border border-red-300 text-red-900 text-xs flex items-center gap-2 shadow-xs">
              <AlertTriangle className="text-red-700 shrink-0" size={15} />
              <span className="font-medium">{error}</span>
            </div>
          )}

          {/* CONTINUE WITH GOOGLE BUTTON */}
          <div className="mt-5 space-y-3">
            <button
              type="button"
              onClick={handleGoogleButtonClick}
              disabled={googleLoading}
              className="w-full py-2.5 px-4 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center justify-center gap-3 shadow-2xs transition cursor-pointer hover:border-slate-400 disabled:opacity-50"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>{googleLoading ? "Signing in with Google..." : "Continue with Google"}</span>
            </button>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-slate-200 w-full" />
              <span className="bg-[#F8FAFC] px-2 text-[10px] font-mono text-slate-400 uppercase tracking-wider shrink-0">
                Or continue with password
              </span>
              <div className="border-t border-slate-200 w-full" />
            </div>
          </div>

          {/* Authentication Form */}
          <form onSubmit={handleLogin} className="mt-3.5 space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Operator Email / Identifier
              </label>
              <div className="relative">
                <Mail
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={15}
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@reliefsync.org"
                  className="w-full pl-9 pr-3 py-2.5 rounded-md border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                  Password
                </label>
                <span className="text-[10px] font-mono text-slate-400">
                  Demo: reliefsync123
                </span>
              </div>
              <div className="relative">
                <Lock
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={15}
                />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-9 pr-3 py-2.5 rounded-md border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 rounded-md bg-orange-600 hover:bg-orange-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              <span>{loading ? "Authenticating Session..." : "Establish Command Session"}</span>
              <ArrowRight size={14} />
            </button>
          </form>

          {/* DEMO QUICK-ACCESS PANEL */}
          <div className="mt-8 pt-6 border-t border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Terminal size={14} className="text-orange-600" />
                <span>Demo Accounts (1-Click Fill)</span>
              </span>
              <span className="text-[11px] text-slate-400">Password: reliefsync123</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DEMO_PERSONAS.map((p) => {
                const Icon = p.icon;
                const isSelected = email === p.email;
                return (
                  <button
                    key={p.role}
                    type="button"
                    onClick={() => handleSelectPersona(p.email)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? "bg-orange-50/80 border-orange-300 text-orange-950 shadow-2xs"
                        : "bg-white border-slate-200/90 text-slate-700 hover:border-slate-300 hover:bg-slate-50/80 shadow-2xs"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs text-slate-900 truncate">{p.role}</span>
                      <Icon size={12} className={isSelected ? "text-orange-600 shrink-0" : "text-slate-400 shrink-0"} />
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                      {p.note}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Registration Link */}
          <div className="mt-6 pt-4 border-t border-slate-200 text-center text-xs text-slate-600">
            Need field or citizen registration?{" "}
            <Link
              href="/register"
              className="text-orange-600 font-extrabold hover:text-orange-700 hover:underline"
            >
              Apply for Access (Citizen, Volunteer, NGO, Donor)
            </Link>
          </div>
        </div>
      </div>

      {/* GOOGLE ACCOUNT CHOOSER MODAL */}
      {showGoogleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-900">
            {/* Modal Header */}
            <div className="p-5 pb-3 border-b border-slate-100 flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <div>
                  <h3 className="font-bold text-sm text-slate-900 leading-tight">
                    Choose a Google Account
                  </h3>
                  <p className="text-[11px] text-slate-500">to sign in to ReliefSync</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowGoogleModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md"
              >
                <X size={16} />
              </button>
            </div>

            {/* Account List */}
            <div className="p-3 divide-y divide-slate-100 text-xs">
              {/* Account 1: Harshal Patil */}
              <button
                type="button"
                onClick={() => executeGoogleLogin("hp0198349@gmail.com", "Harshal Patil")}
                className="w-full p-2.5 rounded-xl hover:bg-slate-50 text-left flex items-center justify-between transition group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold text-xs grid place-items-center shrink-0">
                    H
                  </div>
                  <div>
                    <span className="font-bold text-slate-900 block group-hover:text-orange-600">
                      Harshal Patil
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      hp0198349@gmail.com
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Citizen
                </span>
              </button>

              {/* Account 2: PATIL HARSHAL DEEPAK */}
              <button
                type="button"
                onClick={() => executeGoogleLogin("hp019834@gmail.com", "PATIL HARSHAL DEEPAK")}
                className="w-full p-2.5 rounded-xl hover:bg-slate-50 text-left flex items-center justify-between transition group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold text-xs grid place-items-center shrink-0">
                    P
                  </div>
                  <div>
                    <span className="font-bold text-slate-900 block group-hover:text-orange-600">
                      PATIL HARSHAL DEEPAK
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      hp019834@gmail.com
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  Citizen
                </span>
              </button>

              {/* Account 3: Super Admin */}
              <button
                type="button"
                onClick={() => executeGoogleLogin("admin@reliefsync.org", "Super Admin")}
                className="w-full p-2.5 rounded-xl hover:bg-slate-50 text-left flex items-center justify-between transition group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-red-600 text-white font-bold text-xs grid place-items-center shrink-0">
                    A
                  </div>
                  <div>
                    <span className="font-bold text-slate-900 block group-hover:text-orange-600">
                      Super Admin (Relief Command)
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      admin@reliefsync.org
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-200">
                  Superadmin
                </span>
              </button>
            </div>

            {/* Custom Google Account Input */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 text-xs space-y-2">
              <span className="text-[11px] font-bold text-slate-700 block">
                Or sign in with another Google account:
              </span>
              <input
                type="email"
                value={customGoogleEmail}
                onChange={(e) => setCustomGoogleEmail(e.target.value)}
                placeholder="your.google@gmail.com"
                className="w-full p-2 rounded-lg border border-slate-300 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <input
                type="text"
                value={customGoogleName}
                onChange={(e) => setCustomGoogleName(e.target.value)}
                placeholder="Your Display Name (Optional)"
                className="w-full p-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <button
                type="button"
                disabled={!customGoogleEmail.trim() || googleLoading}
                onClick={() => executeGoogleLogin(customGoogleEmail, customGoogleName)}
                className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition disabled:opacity-50"
              >
                {googleLoading ? "Signing in..." : "Continue with this Account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0B1120] flex items-center justify-center text-orange-500 font-mono text-xs">
          INITIALIZING RELIEFSYNC COMMAND PORTAL...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
