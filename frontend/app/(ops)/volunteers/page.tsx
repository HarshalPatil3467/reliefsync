"use client";

import { useEffect, useState, useMemo } from "react";
import dynamic from "next/dynamic";
import { Shell } from "../../../components/Shell";

const LocationPickerMap = dynamic(() => import("../../../components/LocationPickerMap"), {
  ssr: false,
  loading: () => <div className="h-44 w-full rounded-xl bg-slate-100 animate-pulse" />,
});
import {
  Users,
  RefreshCw,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Briefcase,
  Search,
  Filter,
  Check,
  UserCheck,
  Send,
  Plus,
  BedDouble,
  Package,
  Layers,
  ArrowRight,
  ShieldAlert,
  Compass,
} from "lucide-react";

type Volunteer = {
  id: string;
  user_id?: string;
  name: string;
  phone: string;
  email?: string;
  district: string;
  status: "AVAILABLE" | "ON_DUTY" | "INACTIVE";
  skills: string[];
  assigned_tasks: string[];
  assigned_shelter_id?: string | null;
  assigned_shelter_name?: string | null;
  location?: {
    lat: number;
    lng: number;
  };
};

type Shelter = {
  id: string;
  name: string;
  district: string;
  capacity: number;
  occupancy: number;
  available_beds: number;
  location: { address: string };
};

const SKILL_OPTIONS = [
  "First Aid & Paramedic",
  "Swift Boat Rescue",
  "Food Logistics & Cooking",
  "Emergency Comms & Radio",
  "Elderly & Child Assistance",
  "Heavy Vehicle Driving",
];

export default function VolunteersPage() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [areaFilter, setAreaFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Progressive Volunteer Form State (For Citizens)
  const [applyName, setApplyName] = useState("");
  const [applyPhone, setApplyPhone] = useState("+91 91373 69097");
  const [applyDistrict, setApplyDistrict] = useState("Thane");
  const [applySkills, setApplySkills] = useState<string[]>(["First Aid & Paramedic", "Food Logistics & Cooking"]);
  const [applyAvailability, setApplyAvailability] = useState("IMMEDIATE");
  const [applyLat, setApplyLat] = useState(19.2183);
  const [applyLng, setApplyLng] = useState(72.9781);
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [aadhaarDoc, setAadhaarDoc] = useState<string>("");
  const [aadhaarFilename, setAadhaarFilename] = useState<string>("");
  const [specialization, setSpecialization] = useState("General Relief");
  const [customSpecialization, setCustomSpecialization] = useState("");
  const [specDoc, setSpecDoc] = useState<string>("");
  const [specFilename, setSpecFilename] = useState<string>("");
  const [applying, setApplying] = useState(false);

  function handleFileRead(
    file: File | undefined,
    onDone: (dataUrl: string, name: string) => void,
    inputEl?: HTMLInputElement | null
  ) {
    if (!file) return;
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "application/pdf"];
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (!allowedTypes.includes(file.type) && !["jpg", "jpeg", "png", "pdf"].includes(ext)) {
      alert("Only JPG, JPEG, PNG image or PDF format is allowed.");
      if (inputEl) inputEl.value = "";
      return;
    }
    if (file.size > 1024 * 1024) {
      alert(`File "${file.name}" is ${(file.size / (1024 * 1024)).toFixed(2)} MB. Maximum allowed size is 1 MB.`);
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

  // Shelter assignment state for volunteer demo
  const [selectedShelterId, setSelectedShelterId] = useState("");
  const [assigningShelter, setAssigningShelter] = useState(false);
  const [headcountUpdating, setHeadcountUpdating] = useState(false);
  const [suppliesFlagged, setSuppliesFlagged] = useState(false);

  // Load Current User from Session
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const u = localStorage.getItem("reliefsync_user");
        if (u) {
          const parsed = JSON.parse(u);
          setCurrentUser(parsed);
          if (parsed.name) setApplyName(parsed.name);
          if (parsed.phone) setApplyPhone(parsed.phone);
        }
      } catch (e) { }
    }
  }, []);

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [vRes, sRes] = await Promise.all([
        fetch("/api/volunteers"),
        fetch("/api/shelters"),
      ]);
      if (!vRes.ok) throw new Error("Failed to load volunteers roster");
      const vData = await vRes.json();
      const sData = sRes.ok ? await sRes.json() : { items: [] };

      setVolunteers(vData.items || vData.data || []);
      setShelters(sData.items || sData.data || []);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to load volunteers data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const isCitizen = currentUser?.role === "citizen";

  // Match current user's volunteer record
  const myVolunteerRecord = useMemo(() => {
    if (!currentUser) return null;
    return (
      volunteers.find(
        (v) =>
          (v.email && v.email.toLowerCase() === currentUser.email?.toLowerCase()) ||
          (v.user_id && v.user_id === currentUser.id) ||
          (v.name && v.name.toLowerCase() === currentUser.name?.toLowerCase())
      ) || null
    );
  }, [volunteers, currentUser]);

  // Determine Citizen Volunteer Stage:
  // Stage 1: NOT_APPLIED
  // Stage 2: VERIFIED_AWAITING_SHELTER (assigned_shelter_id == null)
  // Stage 3: ASSIGNED_TO_SHELTER (assigned_shelter_id != null)
  const citizenStage = useMemo(() => {
    if (!myVolunteerRecord) return "NOT_APPLIED";
    if (myVolunteerRecord.assigned_shelter_id) return "ASSIGNED_TO_SHELTER";
    return "VERIFIED_AWAITING_SHELTER";
  }, [myVolunteerRecord]);

  // Get Assigned Shelter Details
  const assignedShelter = useMemo(() => {
    if (!myVolunteerRecord?.assigned_shelter_id) return null;
    return (
      shelters.find((s) => s.id === myVolunteerRecord.assigned_shelter_id) || {
        id: myVolunteerRecord.assigned_shelter_id,
        name: myVolunteerRecord.assigned_shelter_name || "Majiwada Central Relief Depot",
        district: "Thane",
        capacity: 250,
        occupancy: 142,
        available_beds: 108,
        location: { address: "Majiwada Junction, Thane West" },
      }
    );
  }, [shelters, myVolunteerRecord]);

  function toggleSkill(skill: string) {
    if (applySkills.includes(skill)) {
      setApplySkills(applySkills.filter((s) => s !== skill));
    } else {
      setApplySkills([...applySkills, skill]);
    }
  }

  // Handle Application Submit (Stage 1 -> Verification Authority Queue)
  async function handleApplyVolunteer(e: React.FormEvent) {
    e.preventDefault();
    if (aadhaarNumber.replace(/\D/g, "").length !== 12) {
      alert("Please enter a valid 12-digit Aadhaar Number.");
      return;
    }
    if (!aadhaarDoc) {
      alert("Please upload your Aadhaar Card document (image or PDF) for verification.");
      return;
    }
    setApplying(true);
    try {
      const payload = {
        user_id: currentUser?.id,
        name: applyName.trim() || currentUser?.name || "Citizen Volunteer",
        email: currentUser?.email || "citizen@reliefsync.org",
        phone: applyPhone.trim() || "+91 91373 69097",
        district: applyDistrict,
        skills: applySkills,
        availability: applyAvailability,
        location: { lat: applyLat, lng: applyLng },
        aadhaar_number: aadhaarNumber.replace(/\D/g, ""),
        aadhaar_document: aadhaarDoc,
        aadhaar_filename: aadhaarFilename,
        specialization:
          specialization === "Other"
            ? customSpecialization.trim() || "Other"
            : specialization,
        specialization_document: specDoc || null,
        specialization_filename: specFilename || null,
      };

      const res = await fetch("/api/volunteers/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Application submission failed");
      const result = await res.json();

      // Update local storage user profile as PENDING_VERIFICATION
      if (typeof window !== "undefined") {
        const updated = {
          ...currentUser,
          volunteer_status: "PENDING_VERIFICATION",
          volunteer_id: result.data?.id,
        };
        localStorage.setItem("reliefsync_user", JSON.stringify(updated));
        setCurrentUser(updated);
      }

      await loadData();
      alert("Application submitted! Your Aadhaar & Specialization documents have been sent to the Volunteer Verification Authority for approval.");
    } catch (err: any) {
      alert(err?.message || "Failed to submit application");
    } finally {
      setApplying(false);
    }
  }

  // Handle Shelter Assignment (Stage 2 -> Stage 3)
  async function handleAssignShelter(shelterId: string, shelterName: string) {
    if (!myVolunteerRecord) return;
    setAssigningShelter(true);
    try {
      const res = await fetch(`/api/volunteers/${myVolunteerRecord.id}/assign-shelter`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shelter_id: shelterId, shelter_name: shelterName }),
      });
      if (!res.ok) throw new Error("Failed to assign shelter");
      await loadData();
    } catch (err: any) {
      alert(err.message || "Shelter deployment assignment failed");
    } finally {
      setAssigningShelter(false);
    }
  }

  // Handle Evacuee Headcount Adjust (Stage 3 Capability 2)
  async function handleAdjustOccupancy(delta: number) {
    if (!assignedShelter) return;
    setHeadcountUpdating(true);
    try {
      const res = await fetch(`/api/shelters/${assignedShelter.id}/occupancy`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ occupancy_change: delta }),
      });
      if (!res.ok) throw new Error("Failed to update headcount");
      await loadData();
    } catch (err: any) {
      alert(err.message || "Failed to update headcount");
    } finally {
      setHeadcountUpdating(false);
    }
  }

  // Admin Duty Status Toggle
  async function handleDutyToggle(volunteerId: string, currentStatus: string) {
    setTogglingId(volunteerId);
    const newStatus =
      currentStatus === "AVAILABLE" ? "ON_DUTY" : currentStatus === "ON_DUTY" ? "INACTIVE" : "AVAILABLE";

    try {
      const res = await fetch(`/api/volunteers/${volunteerId}/duty`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error("Failed to update volunteer duty status");
      setVolunteers((prev) =>
        prev.map((v) => (v.id === volunteerId ? { ...v, status: newStatus as any } : v))
      );
    } catch (err: any) {
      alert(err.message || "Duty status toggle failed");
    } finally {
      setTogglingId(null);
    }
  }

  // Filtered Volunteers for Admin View
  const normalizeSkills = (sk: any): string[] =>
    Array.isArray(sk) ? sk : typeof sk === "string" ? sk.split(",").map((s) => s.trim()).filter(Boolean) : [];

  const filtered = volunteers.filter((v) => {
    const matchesStatus = statusFilter === "ALL" || v.status === statusFilter;
    const matchesArea = areaFilter === "ALL" || (v.district || "Unknown") === areaFilter;
    const vSkills = normalizeSkills(v.skills);
    const matchesSearch =
      v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (v.district || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      vSkills.some((s) => s.toLowerCase().includes(searchQuery.toLowerCase())) ||
      v.phone.includes(searchQuery);
    return matchesStatus && matchesArea && matchesSearch;
  });

  const onDutyCount = volunteers.filter((v) => v.status === "ON_DUTY").length;
  const availCount = volunteers.filter((v) => v.status === "AVAILABLE").length;

  return (
    <Shell
      title={isCitizen ? "Volunteer Emergency Response Portal" : "Field Volunteers & Response Corps"}
      subtitle={
        isCitizen
          ? "Progressive civic engagement: Apply as field volunteer, standby for dispatch, and unlock shelter management controls."
          : "Operational volunteer mobilization, skill-based readiness, and on-duty dispatch management."
      }
    >
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* ==========================================================
            CITIZEN VIEW: 3-STAGE PROGRESSIVE VOLUNTEER WORKFLOW
        ========================================================== */}
        {isCitizen && (
          <div className="space-y-6">
            {/* ----------------------------------------------------
                STATE 1: NOT APPLIED YET -> APPLICATION FORM
            ---------------------------------------------------- */}
            {citizenStage === "NOT_APPLIED" && (
              <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
                <div className="border-b border-slate-100 pb-4 mb-5">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-orange-600">
                    <UserCheck size={16} />
                    <span>Civic Response Application</span>
                  </div>
                  <h2 className="text-xl font-black text-slate-950 mt-1">
                    Apply for Volunteer Emergency Service
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Join the local disaster relief network. When an emergency flood or cyclone warning is
                    broadcast, verified volunteers are assigned to nearby shelters and relief convoys.
                  </p>
                </div>

                <form onSubmit={handleApplyVolunteer} className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Full Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={applyName}
                        onChange={(e) => setApplyName(e.target.value)}
                        placeholder="e.g. Rahul Patil"
                        className="w-full rounded-md border border-slate-300 p-2 text-xs focus:border-orange-500 focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Contact Phone <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={applyPhone}
                        onChange={(e) => setApplyPhone(e.target.value)}
                        placeholder="+91 98XXX XXXXX"
                        className="w-full rounded-md border border-slate-300 p-2 text-xs focus:border-orange-500 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Operational District</label>
                      <select
                        value={applyDistrict}
                        onChange={(e) => setApplyDistrict(e.target.value)}
                        className="w-full rounded-md border border-slate-300 p-2 text-xs bg-white text-slate-900"
                      >
                        <option value="Thane">Thane District</option>
                        <option value="Mumbai Suburban">Mumbai Suburban</option>
                        <option value="Palghar">Palghar Coastal Sector</option>
                        <option value="Raigad">Raigad Flood Belt</option>
                      </select>
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Deployment Availability</label>
                      <select
                        value={applyAvailability}
                        onChange={(e) => setApplyAvailability(e.target.value)}
                        className="w-full rounded-md border border-slate-300 p-2 text-xs bg-white text-slate-900"
                      >
                        <option value="IMMEDIATE">Immediate Deployment (24/7 Standby)</option>
                        <option value="ON_CALL">On-Call for High Alert Warnings</option>
                        <option value="WEEKENDS_ONLY">Weekends & Evening Shifts</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">
                      Pin Base Location ({applyLat.toFixed(4)}, {applyLng.toFixed(4)})
                    </label>
                    <LocationPickerMap
                      lat={applyLat}
                      lng={applyLng}
                      onSelectLocation={(la, ln) => {
                        setApplyLat(la);
                        setApplyLng(ln);
                      }}
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-2">
                      Relief Skills & Competencies (Select all that apply):
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {SKILL_OPTIONS.map((skill) => {
                        const isSelected = applySkills.includes(skill);
                        return (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => toggleSkill(skill)}
                            className={`p-2.5 rounded-md border text-left text-xs transition flex items-center justify-between ${isSelected
                              ? "bg-orange-50 border-orange-500 text-orange-950 font-bold"
                              : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                              }`}
                          >
                            <span>{skill}</span>
                            {isSelected && <Check size={14} className="text-orange-600" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* AADHAAR KYC & SPECIALIZATION DOCUMENTS */}
                  <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
                    <div className="font-bold text-slate-800 text-xs">
                      Identity &amp; Disaster Specialization Verification (Reviewed by Verification Authority)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">
                          Aadhaar Number (12 Digits) <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={14}
                          value={aadhaarNumber}
                          onChange={(e) => setAadhaarNumber(e.target.value)}
                          placeholder="XXXX XXXX XXXX"
                          className="w-full rounded-md border border-slate-300 bg-white p-2 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">
                          Upload Aadhaar Card (JPG / PNG / PDF, &lt; 1 MB) <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="file"
                          accept="image/jpeg,image/jpg,image/png,.pdf"
                          required
                          onChange={(e) =>
                            handleFileRead(
                              e.target.files?.[0],
                              (url, fname) => {
                                setAadhaarDoc(url);
                                setAadhaarFilename(fname);
                              },
                              e.target
                            )
                          }
                          className="w-full rounded-md border border-slate-300 bg-white p-1.5 text-xs"
                        />
                        {aadhaarFilename && (
                          <div className="mt-1.5 space-y-1">
                            <div className="text-[10px] text-emerald-700 font-semibold">
                              Attached: {aadhaarFilename}
                            </div>
                            {aadhaarDoc && !aadhaarDoc.startsWith("data:application/pdf") && (
                              <img
                                src={aadhaarDoc}
                                alt="Aadhaar Preview"
                                className="h-20 rounded border border-slate-200 object-contain bg-white"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">
                          Professional Specialization (Optional)
                        </label>
                        <select
                          value={specialization}
                          onChange={(e) => setSpecialization(e.target.value)}
                          className="w-full rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-900"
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
                        {specialization === "Other" && (
                          <input
                            type="text"
                            required
                            value={customSpecialization}
                            onChange={(e) => setCustomSpecialization(e.target.value)}
                            placeholder="Enter your specialization (e.g. Drone Operator, Electrician)"
                            className="mt-2 w-full rounded-md border border-slate-300 bg-white p-2 text-xs"
                          />
                        )}
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">
                          Specialization Certificate / License (JPG / PNG / PDF, &lt; 1 MB)
                        </label>
                        <input
                          type="file"
                          accept="image/jpeg,image/jpg,image/png,.pdf"
                          onChange={(e) =>
                            handleFileRead(
                              e.target.files?.[0],
                              (url, fname) => {
                                setSpecDoc(url);
                                setSpecFilename(fname);
                              },
                              e.target
                            )
                          }
                          className="w-full rounded-md border border-slate-300 bg-white p-1.5 text-xs"
                        />
                        {specFilename && (
                          <div className="mt-1.5 space-y-1">
                            <div className="text-[10px] text-emerald-700 font-semibold">
                              Attached: {specFilename}
                            </div>
                            {specDoc && !specDoc.startsWith("data:application/pdf") && (
                              <img
                                src={specDoc}
                                alt="Certificate Preview"
                                className="h-20 rounded border border-slate-200 object-contain bg-white"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex justify-end">
                    <button
                      type="submit"
                      disabled={applying}
                      className="px-6 py-2.5 rounded-md bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-xs transition flex items-center gap-2"
                    >
                      {applying ? (
                        <>
                          <RefreshCw size={14} className="animate-spin" /> Verifying Profile...
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={15} /> Submit Application & Join Standby
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* ----------------------------------------------------
                STATE 2: VERIFIED VOLUNTEER (AWAITING SHELTER ASSIGNMENT)
            ---------------------------------------------------- */}
            {citizenStage === "VERIFIED_AWAITING_SHELTER" && (
              <div className="space-y-5">
                {/* STATUS BANNER */}
                <div className="rounded-lg border-2 border-emerald-500 bg-emerald-50/70 p-5 shadow-xs">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-md bg-emerald-600 text-white grid place-items-center shrink-0">
                        <ShieldCheck size={22} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-emerald-800 uppercase tracking-wider">
                            VOLUNTEER STATUS: VERIFIED
                          </span>
                          <span className="px-2 py-0.2 rounded-full bg-emerald-200 text-emerald-900 text-[10px] font-bold">
                            STANDBY READY
                          </span>
                        </div>
                        <h3 className="text-base font-black text-slate-900 mt-0.5">
                          Awaiting Official Shelter / Field Deployment
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Your profile is active in the Thane Emergency Command Roster. As soon as a shelter manager or
                          incident commander deploys you, shelter controls will unlock here.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* MY REGISTERED PROFILE CARD */}
                <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs">
                  <h4 className="font-bold text-sm text-slate-900 mb-3 border-b border-slate-100 pb-2">
                    My Verified Volunteer Credentials
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div>
                      <span className="text-slate-400 block font-mono text-[11px]">Volunteer ID</span>
                      <span className="font-mono font-bold text-slate-900 text-sm">
                        {myVolunteerRecord?.id || "v_demo01"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-mono text-[11px]">Primary District</span>
                      <span className="font-bold text-slate-900">
                        {myVolunteerRecord?.district || "Thane"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-mono text-[11px]">Availability</span>
                      <span className="font-bold text-emerald-700">Immediate Deployment</span>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <span className="text-slate-400 block font-mono text-[11px] mb-1.5">Registered Skillsets</span>
                    <div className="flex flex-wrap gap-1.5">
                      {normalizeSkills(myVolunteerRecord?.skills).map((s, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded bg-slate-100 text-slate-700 font-semibold text-xs border border-slate-200"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* DEMO / TESTING SHELTER DISPATCH ASSIGNMENT PICKER */}
                <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-orange-600 uppercase mb-2">
                    <Compass size={15} />
                    <span>Field Dispatch Simulation</span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900">
                    Accept Active Shelter Assignment
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5 mb-4">
                    For field testing or immediate mobilization, select an active shelter below to accept duty and
                    unlock your 3 operational volunteer capabilities:
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {shelters.slice(0, 4).map((s) => (
                      <div
                        key={s.id}
                        className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900">{s.name}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {s.location?.address || s.district} · {s.available_beds} beds free
                          </div>
                        </div>

                        <button
                          onClick={() => handleAssignShelter(s.id, s.name)}
                          disabled={assigningShelter}
                          className="px-3 py-1.5 rounded-md bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs transition shrink-0"
                        >
                          Accept Duty
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ----------------------------------------------------
                STATE 3: APPROVED VOLUNTEER ASSIGNED TO A SPECIFIC SHELTER
                (UNLOCKS ONLY 3 SHELTER-SPECIFIC OPERATIONAL CAPABILITIES)
            ---------------------------------------------------- */}
            {citizenStage === "ASSIGNED_TO_SHELTER" && assignedShelter && (
              <div className="space-y-6">
                {/* ACTIVE DEPLOYMENT HEADER BANNER */}
                <div className="rounded-lg border-2 border-orange-500 bg-[#0B1120] text-white p-5 shadow-md">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-wider text-orange-400">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        <span>ACTIVE FIELD DEPLOYMENT · ON DUTY</span>
                      </div>
                      <h2 className="text-xl font-black mt-1 text-white">
                        {assignedShelter.name}
                      </h2>
                      <div className="flex items-center gap-2 text-xs text-slate-300 mt-1 font-mono">
                        <MapPin size={13} className="text-orange-400" />
                        <span>{assignedShelter.location?.address || "Thane Sector"}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleAssignShelter("", "")}
                      className="px-3.5 py-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 font-bold transition"
                    >
                      End Shift / Standby
                    </button>
                  </div>
                </div>

                {/* THE 3 UNLOCKED OPERATIONAL CAPABILITIES */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* CAPABILITY 1: ASSIGNED SHELTER METRICS & TASKS */}
                  <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
                        <span>1. Shelter Status</span>
                        <BedDouble size={16} className="text-emerald-600" />
                      </div>
                      <div className="mt-3">
                        <div className="text-2xl font-black text-slate-900 font-mono tabular-nums">
                          {assignedShelter.occupancy} / {assignedShelter.capacity}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Evacuees currently lodged
                        </div>
                        <div className="mt-2 text-xs font-bold text-emerald-700">
                          {assignedShelter.available_beds} beds free
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 text-xs">
                      <span className="font-semibold text-slate-700 block mb-1">Assigned Tasks:</span>
                      <div className="p-2 rounded bg-slate-50 border border-slate-200 text-[11px] text-slate-700">
                        ✓ Intake triage & water distribution
                      </div>
                    </div>
                  </div>

                  {/* CAPABILITY 2: EVACUEE HEADCOUNT / CHECK-IN CONTROLS */}
                  <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
                        <span>2. Evacuee Intake</span>
                        <Users size={16} className="text-blue-600" />
                      </div>
                      <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                        Update live shelter headcount as arriving flood victims are checked into safety.
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => handleAdjustOccupancy(-1)}
                          disabled={headcountUpdating || assignedShelter.occupancy <= 0}
                          className="py-2 px-3 rounded-md border border-slate-200 bg-white hover:bg-slate-50 font-bold text-xs text-slate-700 transition"
                        >
                          -1 Check-out
                        </button>
                        <button
                          onClick={() => handleAdjustOccupancy(1)}
                          disabled={headcountUpdating}
                          className="py-2 px-3 rounded-md bg-emerald-700 hover:bg-emerald-800 font-bold text-xs text-white transition shadow-xs"
                        >
                          +1 Check-in
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* CAPABILITY 3: TASK STATUS & FLAG LOW SUPPLIES */}
                  <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
                        <span>3. Logistics Alert</span>
                        <Package size={16} className="text-orange-600" />
                      </div>
                      <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                        Flag low food or water levels to the Central Warehouse to dispatch an emergency supply convoy.
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100">
                      {suppliesFlagged ? (
                        <div className="p-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-bold flex items-center gap-1.5">
                          <CheckCircle2 size={14} className="text-emerald-600" />
                          <span>Supply Flag Dispatched to EOC</span>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setSuppliesFlagged(true);
                            alert("Low Supplies Alert transmitted to Central Logistics Warehouse!");
                          }}
                          className="w-full py-2 px-3 rounded-md bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs transition shadow-xs"
                        >
                          Flag Low Shelter Supplies
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==========================================================
            ADMIN / OFFICIAL COMMANDER VIEW: FULL ROSTER MANAGEMENT
        ========================================================== */}
        {!isCitizen && (
          <div className="space-y-6">
            {/* KPI OVERVIEW */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-lg border border-slate-200 border-l-4 border-l-slate-900 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[11px] font-bold uppercase tracking-wider">Total Roster</span>
                  <Users size={16} className="text-slate-700" />
                </div>
                <div className="mt-2 text-2xl font-black text-slate-900 font-mono tabular-nums">
                  {volunteers.length}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">Registered response personnel</p>
              </div>

              <div className="rounded-lg border border-slate-200 border-l-4 border-l-blue-600 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[11px] font-bold uppercase tracking-wider">On-Duty Field</span>
                  <Briefcase size={16} className="text-blue-600" />
                </div>
                <div className="mt-2 text-2xl font-black text-blue-700 font-mono tabular-nums">
                  {onDutyCount}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">Deployed at shelters/convoys</p>
              </div>

              <div className="rounded-lg border border-slate-200 border-l-4 border-l-emerald-600 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[11px] font-bold uppercase tracking-wider">Standby Ready</span>
                  <CheckCircle2 size={16} className="text-emerald-600" />
                </div>
                <div className="mt-2 text-2xl font-black text-emerald-700 font-mono tabular-nums">
                  {availCount}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">Available for immediate call</p>
              </div>

              <div className="rounded-lg border border-slate-200 border-l-4 border-l-orange-500 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[11px] font-bold uppercase tracking-wider">Shelter Units</span>
                  <BedDouble size={16} className="text-orange-600" />
                </div>
                <div className="mt-2 text-2xl font-black text-orange-700 font-mono tabular-nums">
                  {shelters.length}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">Active shelter destinations</p>
              </div>
            </div>

            {/* CONTROLS */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-lg border border-slate-200 shadow-xs">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <div className="relative min-w-[240px]">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search volunteer name, phone or skill..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 rounded-md border border-slate-200 text-xs focus:border-orange-500 focus:outline-hidden"
                  />
                </div>

                <div className="flex items-center border border-slate-200 rounded-md p-0.5 bg-slate-50 text-xs font-semibold">
                  {["ALL", "AVAILABLE", "ON_DUTY", "INACTIVE"].map((st) => (
                    <button
                      key={st}
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1 rounded transition ${statusFilter === st
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-500 hover:text-slate-900"
                        }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={loadData}
                disabled={loading}
                className="p-2 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              </button>
            </div>

            {/* AREA-WISE GEO BREAKDOWN */}
            {(() => {
              const areaCounts: Record<string, number> = {};
              volunteers.forEach((v) => {
                const d = v.district || "Unknown";
                areaCounts[d] = (areaCounts[d] || 0) + 1;
              });
              const entries = Object.entries(areaCounts).sort((a, b) => b[1] - a[1]);
              return (
                <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-xs space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <MapPin size={13} className="text-orange-600" />
                    Area-Wise Volunteer Distribution (Geo Filter)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setAreaFilter("ALL")}
                      className={`px-3 py-1 rounded-md text-xs font-bold border transition ${areaFilter === "ALL"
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
                        className={`px-3 py-1 rounded-md text-xs font-bold border transition ${areaFilter === areaName
                            ? "bg-orange-600 text-white border-orange-600"
                            : "bg-orange-50 text-orange-900 border-orange-200 hover:bg-orange-100"
                          }`}
                      >
                        {areaName}: {cnt}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* ROSTER TABLE */}
            <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0B1120] text-slate-200 uppercase font-bold text-[10px] tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Volunteer ID</th>
                    <th className="py-3 px-4">Responder Profile</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Skills</th>
                    <th className="py-3 px-4">Assigned Shelter</th>
                    <th className="py-3 px-4">Duty Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {filtered.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-4 font-mono font-bold text-orange-600">{v.id}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{v.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {v.district}
                          {v.location?.lat !== undefined && v.location?.lng !== undefined
                            ? ` (${Number(v.location.lat).toFixed(3)}, ${Number(v.location.lng).toFixed(3)})`
                            : ""}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono">{v.phone}</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {normalizeSkills(v.skills).slice(0, 2).map((s, idx) => (
                            <span
                              key={idx}
                              className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 text-[10px]"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px]">
                        {v.assigned_shelter_name || "Unassigned"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono border ${v.status === "ON_DUTY"
                            ? "bg-blue-50 text-blue-700 border-blue-200"
                            : v.status === "AVAILABLE"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                            }`}
                        >
                          {v.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {currentUser?.role !== "volunteer" || v.user_id === currentUser?.id ? (
                          <button
                            onClick={() => handleDutyToggle(v.id, v.status)}
                            disabled={togglingId === v.id}
                            className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition"
                          >
                            Toggle Duty
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">Read-Only</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}
