"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Users,
  Heart,
  UserCheck,
  Building2,
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Mail,
  Phone,
  MapPin,
  Clock,
  Radio,
  Activity,
  Layers,
  X,
} from "lucide-react";

type PublicRole = "citizen" | "donor" | "volunteer" | "ngo";

export default function RegisterPage() {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<PublicRole>("citizen");

  // Google OAuth State
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [customGoogleEmail, setCustomGoogleEmail] = useState("");
  const [customGoogleName, setCustomGoogleName] = useState("");

  // Common Fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("reliefsync123");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("Thane");

  // Volunteer Fields
  const [selectedSkills, setSelectedSkills] = useState<string[]>([
    "First Aid",
    "Food Distribution",
  ]);
  const [availability, setAvailability] = useState("IMMEDIATE");
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [aadhaarDoc, setAadhaarDoc] = useState("");
  const [aadhaarFilename, setAadhaarFilename] = useState("");
  const [volSpecialization, setVolSpecialization] = useState("General Relief");
  const [customVolSpecialization, setCustomVolSpecialization] = useState("");
  const [specDoc, setSpecDoc] = useState("");
  const [specFilename, setSpecFilename] = useState("");

  function handleDocUpload(
    file: File | undefined,
    onDone: (dataUrl: string, name: string) => void,
    inputEl?: HTMLInputElement | null
  ) {
    if (!file) return;
    const allowed = ["image/jpeg", "image/jpg", "image/png", "application/pdf"];
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (!allowed.includes(file.type) && !["jpg", "jpeg", "png", "pdf"].includes(ext)) {
      alert("Only JPG, JPEG, PNG image or PDF format is allowed.");
      if (inputEl) inputEl.value = "";
      return;
    }
    if (file.size > 1024 * 1024) {
      alert(`File "${file.name}" is ${(file.size / (1024 * 1024)).toFixed(2)} MB. Max size is 1 MB.`);
      if (inputEl) inputEl.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onDone(reader.result, `${file.name} (${Math.round(file.size / 1024)} KB)`);
      }
    };
    reader.readAsDataURL(file);
  }

  // NGO Fields
  const [orgName, setOrgName] = useState("");
  const [darpanId, setDarpanId] = useState("");
  const [specialization, setSpecialization] = useState("Emergency Relief & Food Logistics");

  // Geolocation for 5km emergency alerts
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationStatus, setLocationStatus] = useState<string>("");

  function handleDetectLocation() {
    if (!navigator.geolocation) {
      setLocationStatus("Geolocation not supported by your browser");
      return;
    }
    setLocating(true);
    setLocationStatus("Acquiring GPS coordinates...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = parseFloat(pos.coords.latitude.toFixed(4));
        const lng = parseFloat(pos.coords.longitude.toFixed(4));
        setUserLat(lat);
        setUserLng(lng);
        setLocating(false);
        setLocationStatus(`GPS Locked: ${lat}° N, ${lng}° E`);
      },
      (err) => {
        setLocating(false);
        // Default to Thane coords if denied
        setUserLat(19.2183);
        setUserLng(72.9781);
        setLocationStatus("GPS access denied. Defaulted to Thane Regional Coordinates (19.2183° N, 72.9781° E)");
      },
      { timeout: 8000 }
    );
  }

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successData, setSuccessData] = useState<{
    message: string;
    status: string;
    redirect_to?: string;
  } | null>(null);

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
  }, [selectedRole]);

  async function executeGoogleLogin(googleEmail: string, googleName?: string, credential?: string) {
    setGoogleLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credential: credential || undefined,
          email: googleEmail ? googleEmail.trim() : undefined,
          name: googleName ? googleName.trim() : undefined,
          role: selectedRole,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || data.message || "Google authentication rejected");
      }

      if (data.status === "PENDING_VERIFICATION") {
        setSuccessData({
          status: "PENDING_VERIFICATION",
          message: data.message || "Account status: Pending Verification.",
          redirect_to: "/login?pending=1",
        });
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
      setError(err?.message || "Google enrollment failed.");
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

  const volunteerSkillOptions = [
    "First Aid",
    "Swift Boat Rescue",
    "Paramedic",
    "Food Distribution",
    "Emergency Comms / HAM Radio",
    "Heavy Vehicle Driving",
    "Logistics & Warehousing",
    "Child Care & Counseling",
  ];

  function toggleSkill(skill: string) {
    if (selectedSkills.includes(skill)) {
      setSelectedSkills(selectedSkills.filter((s) => s !== skill));
    } else {
      setSelectedSkills([...selectedSkills, skill]);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      setError("Please fill in all required operational fields.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const payload: any = {
        name: name.trim(),
        email: email.trim(),
        password,
        role: selectedRole,
        phone: phone.trim() || undefined,
        district: district.trim(),
        state: "Maharashtra",
        lat: userLat !== null ? userLat : undefined,
        lng: userLng !== null ? userLng : undefined,
      };

      if (selectedRole === "volunteer") {
        if (aadhaarNumber.replace(/\D/g, "").length !== 12) {
          throw new Error("Please enter a valid 12-digit Aadhaar Number.");
        }
        if (!aadhaarDoc) {
          throw new Error("Please upload your Aadhaar Card photo (JPG/PNG/PDF, < 1 MB).");
        }
        payload.skills = selectedSkills;
        payload.availability = availability;
        payload.aadhaar_number = aadhaarNumber.replace(/\D/g, "");
        payload.aadhaar_document = aadhaarDoc;
        payload.aadhaar_filename = aadhaarFilename;
        payload.specialization =
          volSpecialization === "Other"
            ? customVolSpecialization.trim() || "Other"
            : volSpecialization;
        payload.specialization_document = specDoc || undefined;
        payload.specialization_filename = specFilename || undefined;
      } else if (selectedRole === "ngo") {
        payload.organization_name = orgName.trim() || name.trim();
        payload.darpan_id = darpanId.trim() || "MH/2026/APPLIED";
        payload.specialization = specialization;
      }

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || data.message || "Registration failed");
      }

      setSuccessData(data);

      if (data.status === "ACTIVE") {
        if (typeof window !== "undefined") {
          localStorage.setItem("reliefsync_user", JSON.stringify(data.user));
        }
        setTimeout(() => {
          router.push(data.redirect_to || "/dashboard");
        }, 1500);
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to submit clearance registration");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F8FAFC] py-10 px-4 sm:px-6 lg:px-8 flex flex-col justify-between text-slate-900">
      <div className="max-w-3xl mx-auto w-full">
        {/* Header Branding (Authoritative Civic-Tech Emblem) */}
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-md bg-[#0B1120] text-orange-500 border border-slate-800 grid place-items-center shadow-xs">
              <ShieldAlert size={20} strokeWidth={2} />
            </div>
            <div className="text-xl font-black tracking-tight text-slate-900 flex items-center gap-2">
              RELIEFSYNC
              <span className="text-[10px] font-mono font-bold text-orange-600 bg-orange-100 border border-orange-300 px-1.5 py-0.2 rounded">
                REGISTRY
              </span>
            </div>
          </Link>

          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-4">
            Authorized Personnel & Citizen Enrollment
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-lg mx-auto">
            Enroll into the disaster response command network. Operational permissions are enforced via strict 3-Tier Security Architecture.
          </p>
        </div>

        {/* SECURITY ARCHITECTURE NOTICE */}
        <div className="mt-6 p-3 rounded-md bg-[#0B1120] border border-slate-800 text-white text-xs flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2">
            <ShieldAlert size={15} className="text-orange-500 shrink-0" />
            <span className="text-slate-300">
              <b className="text-white">Central Authority Notice:</b> Official Shelter Manager and Command Admin accounts are provisioned strictly by the Central Disaster Operations Center.
            </span>
          </div>
          <span className="hidden sm:inline text-orange-400 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-orange-950 border border-orange-800 shrink-0">
            RBAC-TIER-3
          </span>
        </div>

        {/* SUCCESS NOTIFICATION */}
        {successData && (
          <div className="mt-6 p-6 rounded-lg bg-white border border-emerald-300 shadow-xs text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 mx-auto grid place-items-center">
              <CheckCircle2 size={22} />
            </div>
            <h2 className="text-lg font-black text-slate-900">
              {successData.status === "ACTIVE"
                ? "Account Clearance Approved & Active"
                : "Application Logged in Verification Queue"}
            </h2>
            <p className="text-xs text-slate-600 max-w-lg mx-auto">
              {successData.message}
            </p>
            {successData.status === "ACTIVE" ? (
              <div className="text-xs font-mono font-bold text-emerald-700">
                Redirecting to authorized dashboard...
              </div>
            ) : (
              <div className="pt-2">
                <Link
                  href="/login?pending=1"
                  className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-md font-bold text-xs shadow-xs transition"
                >
                  <span>Proceed to Command Login</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            )}
          </div>
        )}

        {!successData && (
          <div className="mt-6 bg-white rounded-lg border border-slate-200 shadow-xs p-6 sm:p-8">
            {error && (
              <div className="mb-5 p-3 rounded-md bg-red-50 border border-red-300 text-red-900 text-xs flex items-center gap-2">
                <AlertTriangle className="text-red-700 shrink-0" size={15} />
                <span>{error}</span>
              </div>
            )}

            {/* QUICK GOOGLE ENROLLMENT */}
            <div className="mb-6 pb-6 border-b border-slate-200">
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
                <span>{googleLoading ? "Connecting with Google..." : "Fast 1-Click Enrollment with Google"}</span>
              </button>

              <div className="relative flex items-center justify-center mt-4">
                <div className="border-t border-slate-200 w-full" />
                <span className="bg-white px-2 text-[10px] font-mono text-slate-400 uppercase tracking-wider shrink-0">
                  Or select role and register manually below
                </span>
                <div className="border-t border-slate-200 w-full" />
              </div>
            </div>

            {/* 1. 4-CARD ROLE SELECTOR GRID */}
            <div>
              <div className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wider mb-2.5">
                SELECT OPERATIONAL ROLE (4 ELIGIBLE CATEGORIES)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* 1. Citizen */}
                <button
                  type="button"
                  onClick={() => setSelectedRole("citizen")}
                  className={`p-3.5 rounded-md border text-left transition cursor-pointer ${selectedRole === "citizen"
                      ? "border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-600/30 border-l-4 border-l-emerald-600"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-7 h-7 rounded bg-emerald-100 text-emerald-800 grid place-items-center">
                      <Users size={15} />
                    </div>
                    <span className="text-[9px] font-mono font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded border border-emerald-300">
                      INSTANT
                    </span>
                  </div>
                  <div className="font-extrabold text-xs text-slate-900">Citizen</div>
                  <div className="text-[11px] text-slate-500 mt-1 leading-snug">
                    Request Emergency SOS & Receive 5km Alerts.
                  </div>
                </button>

                {/* 2. Volunteer */}
                <button
                  type="button"
                  onClick={() => setSelectedRole("volunteer")}
                  className={`p-3.5 rounded-md border text-left transition cursor-pointer ${selectedRole === "volunteer"
                      ? "border-orange-600 bg-orange-50/50 ring-2 ring-orange-600/30 border-l-4 border-l-orange-600"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-7 h-7 rounded bg-orange-100 text-orange-800 grid place-items-center">
                      <UserCheck size={15} />
                    </div>
                    <span className="text-[9px] font-mono font-bold bg-orange-100 text-orange-800 px-1.5 py-0.2 rounded border border-orange-300">
                      ADMIN VERIFY
                    </span>
                  </div>
                  <div className="font-extrabold text-xs text-slate-900">Volunteer</div>
                  <div className="text-[11px] text-slate-500 mt-1 leading-snug">
                    Join Field Rescue & Relief Operations.
                  </div>
                </button>

                {/* 3. NGO Partner */}
                <button
                  type="button"
                  onClick={() => setSelectedRole("ngo")}
                  className={`p-3.5 rounded-md border text-left transition cursor-pointer ${selectedRole === "ngo"
                      ? "border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-600/30 border-l-4 border-l-indigo-600"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-7 h-7 rounded bg-indigo-100 text-indigo-800 grid place-items-center">
                      <Building2 size={15} />
                    </div>
                    <span className="text-[9px] font-mono font-bold bg-indigo-100 text-indigo-800 px-1.5 py-0.2 rounded border border-indigo-300">
                      DARPAN VERIFY
                    </span>
                  </div>
                  <div className="font-extrabold text-xs text-slate-900">NGO Partner</div>
                  <div className="text-[11px] text-slate-500 mt-1 leading-snug">
                    Coordinate Bulk Relief & Supply Teams.
                  </div>
                </button>

                {/* 4. Donor */}
                <button
                  type="button"
                  onClick={() => setSelectedRole("donor")}
                  className={`p-3.5 rounded-md border text-left transition cursor-pointer ${selectedRole === "donor"
                      ? "border-amber-600 bg-amber-50/50 ring-2 ring-amber-600/30 border-l-4 border-l-amber-600"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-7 h-7 rounded bg-amber-100 text-amber-800 grid place-items-center">
                      <Heart size={15} />
                    </div>
                    <span className="text-[9px] font-mono font-bold bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded border border-amber-300">
                      INSTANT
                    </span>
                  </div>
                  <div className="font-extrabold text-xs text-slate-900">Donor</div>
                  <div className="text-[11px] text-slate-500 mt-1 leading-snug">
                    Contribute Supplies & Track Impact.
                  </div>
                </button>
              </div>
            </div>

            {/* DYNAMIC REGISTRATION FORM */}
            <form onSubmit={handleRegister} className="mt-6 space-y-4 pt-4 border-t border-slate-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                    {selectedRole === "ngo" ? "Lead Coordinator Name" : "Full Name"} *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rahul Patil"
                    className="w-full px-3 py-2 rounded-md border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                    Official Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3 py-2 rounded-md border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                    Contact Indian Phone Number (SMS Dispatch)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 87673 69835"
                    className="w-full px-3 py-2 rounded-md border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-3 py-2 rounded-md border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                    Operational District
                  </label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                  >
                    <option value="Thane">Thane (EOC Unit-01)</option>
                    <option value="Mumbai City">Mumbai City</option>
                    <option value="Mumbai Suburban">Mumbai Suburban</option>
                    <option value="Raigad">Raigad</option>
                    <option value="Palghar">Palghar</option>
                    <option value="Pune">Pune</option>
                    <option value="Nashik">Nashik</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1 flex items-center justify-between">
                    <span>GPS Coordinates (5 km SMS Geofence)</span>
                    {userLat && (
                      <span className="text-emerald-600 font-mono text-[10px] font-bold">
                        ACTIVE RADAR
                      </span>
                    )}
                  </label>
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    disabled={locating}
                    className={`w-full px-3 py-2 rounded-md border text-xs font-semibold flex items-center justify-center gap-2 transition ${userLat
                        ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                        : "bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100"
                      }`}
                  >
                    <MapPin size={14} className={locating ? "animate-bounce text-orange-500" : "text-emerald-600"} />
                    <span>
                      {locating
                        ? "Acquiring GPS Fix..."
                        : userLat
                          ? `GPS Linked (${userLat}° N, ${userLng}° E)`
                          : "Detect My GPS Location"}
                    </span>
                  </button>
                  {locationStatus && (
                    <span className="text-[10px] text-slate-500 mt-1 block font-mono">
                      {locationStatus}
                    </span>
                  )}
                </div>

                {selectedRole === "volunteer" && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                      Availability Status
                    </label>
                    <select
                      value={availability}
                      onChange={(e) => setAvailability(e.target.value)}
                      className="w-full px-3 py-2 rounded-md border border-slate-300 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                    >
                      <option value="IMMEDIATE">Immediate Deployment (On-Call)</option>
                      <option value="WEEKENDS">Weekends Only</option>
                      <option value="REMOTE">Remote Operations & Comm Support</option>
                    </select>
                  </div>
                )}

                {selectedRole === "ngo" && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                      NGO Darpan ID / Registration No. *
                    </label>
                    <input
                      type="text"
                      required
                      value={darpanId}
                      onChange={(e) => setDarpanId(e.target.value)}
                      placeholder="e.g. MH/2026/0319482"
                      className="w-full px-3 py-2 rounded-md border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                    />
                  </div>
                )}
              </div>

              {/* VOLUNTEER SKILLS MATRIX & KYC */}
              {selectedRole === "volunteer" && (
                <div className="space-y-4 pt-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1.5">
                      Field Response Capabilities (Select applicable)
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {volunteerSkillOptions.map((sk) => {
                        const isChecked = selectedSkills.includes(sk);
                        return (
                          <button
                            key={sk}
                            type="button"
                            onClick={() => toggleSkill(sk)}
                            className={`p-2 rounded-md text-[11px] font-medium text-left border transition cursor-pointer ${isChecked
                                ? "bg-orange-50 border-orange-600 text-orange-950 font-semibold"
                                : "border-slate-200 text-slate-600 hover:bg-slate-50"
                              }`}
                          >
                            <span className="font-mono text-orange-600 mr-1.5">
                              {isChecked ? "●" : "+"}
                            </span>
                            {sk}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-3">
                    <div className="text-[11px] font-bold text-slate-800 uppercase">
                      Aadhaar KYC &amp; Specialization Certificate (Reviewed by Verification Authority)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Aadhaar Number (12 Digits) *
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={14}
                          value={aadhaarNumber}
                          onChange={(e) => setAadhaarNumber(e.target.value)}
                          placeholder="XXXX XXXX XXXX"
                          className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Upload Aadhaar Photo (JPG/PNG/PDF, &lt; 1 MB) *
                        </label>
                        <input
                          type="file"
                          accept="image/jpeg,image/jpg,image/png,.pdf"
                          required
                          onChange={(e) =>
                            handleDocUpload(
                              e.target.files?.[0],
                              (url, fname) => {
                                setAadhaarDoc(url);
                                setAadhaarFilename(fname);
                              },
                              e.target
                            )
                          }
                          className="w-full px-2 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
                        />
                        {aadhaarFilename && (
                          <div className="mt-1 text-[10px] text-emerald-700 font-semibold">
                            Attached: {aadhaarFilename}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Specialization (Doctor / Paramedic / Rescue)
                        </label>
                        <select
                          value={volSpecialization}
                          onChange={(e) => setVolSpecialization(e.target.value)}
                          className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white text-xs"
                        >
                          <option value="General Relief">General Relief Volunteer</option>
                          <option value="Doctor (MBBS / MD)">Doctor (MBBS / MD)</option>
                          <option value="Paramedic / EMT">Paramedic / EMT</option>
                          <option value="Registered Nurse">Registered Nurse</option>
                          <option value="Search & Rescue / Swimmer">Search &amp; Rescue / Swimmer</option>
                          <option value="Civil / Structural Engineer">Civil / Structural Engineer</option>
                          <option value="Trauma Counselor">Trauma Counselor</option>
                          <option value="Other">Other (Specify Manually)</option>
                        </select>
                        {volSpecialization === "Other" && (
                          <input
                            type="text"
                            required
                            value={customVolSpecialization}
                            onChange={(e) => setCustomVolSpecialization(e.target.value)}
                            placeholder="Enter your specialization (e.g. Drone Operator, Electrician)"
                            className="mt-2 w-full px-3 py-2 rounded-md border border-slate-300 bg-white text-xs"
                          />
                        )}
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Specialization Certificate (JPG/PNG/PDF, &lt; 1 MB)
                        </label>
                        <input
                          type="file"
                          accept="image/jpeg,image/jpg,image/png,.pdf"
                          onChange={(e) =>
                            handleDocUpload(
                              e.target.files?.[0],
                              (url, fname) => {
                                setSpecDoc(url);
                                setSpecFilename(fname);
                              },
                              e.target
                            )
                          }
                          className="w-full px-2 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
                        />
                        {specFilename && (
                          <div className="mt-1 text-[10px] text-emerald-700 font-semibold">
                            Attached: {specFilename}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* NGO SPECIALIZATION */}
              {selectedRole === "ngo" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                      Registered Organization / Trust Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      placeholder="e.g. Rotary Club Disaster Wing"
                      className="w-full px-3 py-2 rounded-md border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                      Relief Specialization
                    </label>
                    <input
                      type="text"
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      placeholder="e.g. Potable Water & Dry Rations"
                      className="w-full px-3 py-2 rounded-md border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-4 py-3 rounded-md bg-orange-600 hover:bg-orange-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-xs transition cursor-pointer disabled:opacity-50"
              >
                <span>{loading ? "Transmitting Enrollment..." : `Submit Clearance Request (${selectedRole.toUpperCase()})`}</span>
                <ArrowRight size={15} />
              </button>
            </form>
          </div>
        )}

        <div className="text-center text-xs text-slate-500 mt-6">
          Already cleared for access?{" "}
          <Link href="/login" className="text-orange-600 font-extrabold hover:text-orange-700 hover:underline">
            Proceed to Command Login
          </Link>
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
                    Enroll with Google
                  </h3>
                  <p className="text-[11px] text-slate-500">as {selectedRole.toUpperCase()} on ReliefSync</p>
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
                  Select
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
                  Select
                </span>
              </button>
            </div>

            {/* Custom Google Account Input */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 text-xs space-y-2">
              <span className="text-[11px] font-bold text-slate-700 block">
                Or enter another Google account email:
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
                {googleLoading ? "Enrolling..." : "Enroll with this Account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
