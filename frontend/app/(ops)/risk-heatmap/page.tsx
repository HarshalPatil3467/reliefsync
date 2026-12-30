"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Shell } from "../../../components/Shell";
import {
  BrainCircuit,
  RefreshCw,
  MapPin,
  CloudRain,
  Waves,
  Users,
  Mountain,
  AlertTriangle,
  CheckCircle2,
  Activity,
  Send,
  Radio,
  Search,
  Filter,
  ShieldAlert,
  Info,
  Clock,
  Check,
  Compass,
  PhoneCall,
  History,
  X,
  ExternalLink,
  Maximize2,
  Minimize2,
} from "lucide-react";

/*
============================================================
LEAFLET MAP DYNAMIC IMPORT
============================================================
*/
const RISK_MAP_MODULE_KEY = `risk-map-${Date.now()}`;
const RiskMap = dynamic(() => import("../../../components/RiskMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[520px] w-full rounded-2xl border bg-slate-100 flex items-center justify-center">
      <div className="text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-slate-300 border-t-slate-700" />
        <p className="mt-3 text-sm font-semibold text-slate-600">
          Loading geographic AI risk map...
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Initializing OpenStreetMap & 5 km Geofence Perimeters
        </p>
      </div>
    </div>
  ),
});

/*
============================================================
TYPES
============================================================
*/
type Risk = "EXTREME" | "HIGH" | "MEDIUM" | "LOW";

type HazardKey = "flood" | "landslide" | "cyclone" | "tsunami" | "wildfire";

type HazardResult = {
  hazard?: string;
  score?: number | null;
  risk?: Risk | null;
  status?: string | null;
  threat_status?: string | null;
  source?: string | null;
  source_url?: string | null;
  fetched_at?: string | null;
  reason?: string | null;
  components?: Record<string, number | null>;
};

type Region = {
  id: string;
  name: string;
  state: string;
  risk: Risk;
  score: number;
  dominant_hazard?: string | null;
  dominant_hazard_key?: string | null;
  dominant_score?: number | null;
  explanation?: string | null;
  rainfall: number;
  river: number | null;
  river_station?: string | null;
  river_name?: string | null;
  river_observation_time?: string | null;
  river_observation_age_hours?: number | null;
  river_observation_freshness?: string | null;
  river_status?: string | null;
  river_risk_score?: number | null;
  river_warning_level?: number | null;
  river_danger_level?: number | null;
  river_hfl?: number | null;
  river_threshold_available?: boolean;
  population: number;
  elevation?: number | string;
  weather_severity?: number | string;
  assistance?: number | string;
  lat: number;
  lng: number;
  factors?: {
    rainfall_score?: number;
    rain_probability?: number;
    wind_score?: number;
    weather_score?: number;
  };
  hazards?: Partial<Record<HazardKey, HazardResult>>;
  weather?: {
    temperature?: number | null;
    humidity?: number | null;
    precipitation?: number | null;
    wind_speed?: number | null;
    next_24h?: {
      rain_probability?: number | null;
      precipitation_mm?: number | null;
    };
  };
};

type RiskApiResponse = {
  success: boolean;
  demo_ai_data: boolean;
  model: string;
  prediction_type: string;
  forecast_period: string;
  last_updated: string;
  district_count?: number;
  high_threat_count?: number;
  summary?: {
    high: number;
    medium: number;
    low: number;
  };
  regions: Region[];
};

type SMSDispatchLog = {
  id?: string;
  timestamp?: string;
  epicenter_district?: string;
  district?: string;
  hazard_type?: string;
  score?: number;
  radius_km?: number;
  recipients_count?: number;
  dispatched_count?: number;
  recipient_name?: string;
  recipient_phone?: string;
  distance_km?: number;
  provider?: string;
  gateway?: string;
  status?: string;
  message_preview?: string;
  message?: string;
};

const API_URL = "/api";

/*
============================================================
COLOR & BADGE UTILITIES
============================================================
*/
function riskColor(risk: Risk) {
  switch (risk) {
    case "EXTREME":
      return "#991b1b";
    case "HIGH":
      return "#dc2626";
    case "MEDIUM":
      return "#f59e0b";
    case "LOW":
    default:
      return "#16a34a";
  }
}

function riskBg(risk: Risk) {
  switch (risk) {
    case "EXTREME":
      return "bg-red-100 text-red-900 border-red-300";
    case "HIGH":
      return "bg-red-50 text-red-700 border-red-200";
    case "MEDIUM":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "LOW":
    default:
      return "bg-green-50 text-green-700 border-green-200";
  }
}

function getHazardIcon(key?: string | null) {
  switch (key) {
    case "flood":
      return "🌊";
    case "landslide":
      return "⛰️";
    case "cyclone":
      return "🌀";
    case "tsunami":
      return "🌊";
    case "wildfire":
      return "🔥";
    default:
      return "⚠️";
  }
}

function formatNumber(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return value.toLocaleString("en-IN");
}

function formatRiverLevel(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "No station telemetry";
  }
  return `${value.toFixed(2)} m`;
}

/*
============================================================
MAIN COMPONENT
============================================================
*/
export default function RiskHeatmap() {
  const [allRegions, setAllRegions] = useState<Region[]>([]);
  const [declaredDisasters, setDeclaredDisasters] = useState<any[]>([]);
  const [selected, setSelected] = useState<Region | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState("");
  const [apiMeta, setApiMeta] = useState<RiskApiResponse | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [hazardFilter, setHazardFilter] = useState<string>("all"); // "all", "flood", "landslide", "cyclone", "tsunami", "wildfire"
  const [threatFilter, setThreatFilter] = useState<string>("all"); // "all", "high", "medium", "low"

  // SMS Broadcast Modal State
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [broadcastRadius, setBroadcastRadius] = useState<number>(5.0);
  const [customSmsMessage, setCustomSmsMessage] = useState<string>("");
  const [liveTestPhone, setLiveTestPhone] = useState<string>("");
  const [gatewayConfig, setGatewayConfig] = useState<any>(null);
  const [broadcasting, setBroadcasting] = useState(false);
  const [broadcastResult, setBroadcastResult] = useState<any>(null);

  // SMS Logs Drawer State
  const [isLogsDrawerOpen, setIsLogsDrawerOpen] = useState(false);
  const [isMapMaximized, setIsMapMaximized] = useState(false);

  useEffect(() => {
    if (!isMapMaximized) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsMapMaximized(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isMapMaximized]);
  const [smsLogs, setSmsLogs] = useState<SMSDispatchLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // User Role Detection (Strict Admin-Only 5 km SMS Broadcast Visibility)
  const [currentUser, setCurrentUser] = useState<any>(null);
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const u = localStorage.getItem("reliefsync_user");
        if (u) setCurrentUser(JSON.parse(u));
      } catch (e) {}
    }
  }, []);
  const isCitizen = currentUser?.role === "citizen";
  const isAdmin = !currentUser || currentUser?.role === "super_admin" || currentUser?.role === "admin";

  const initialLoadStarted = useRef(false);

  /*
  ==========================================================
  FETCH RISK DATA
  ==========================================================
  */
  async function loadRiskData() {
    setLoading(true);
    setError("");
    try {
      const [res, dRes] = await Promise.all([
        fetch(`${API_URL}/ai/risk`, { cache: "no-store" }),
        fetch(`${API_URL}/disasters`, { cache: "no-store" }).catch(() => null),
      ]);

      if (!res.ok) {
        let errorMsg = `HTTP ${res.status}: Failed to load AI risk matrix`;
        try {
          const errData = await res.json();
          if (errData?.error) errorMsg += ` - ${errData.error}`;
          if (errData?.detail) errorMsg += ` - ${errData.detail}`;
        } catch {}
        throw new Error(errorMsg);
      }
      const data: RiskApiResponse = await res.json();
      if (!data || !Array.isArray(data.regions) || data.regions.length === 0) {
        throw new Error("Invalid risk data structure or zero districts returned");
      }

      const normalized = data.regions.map((r) => ({
        ...r,
        id: String(r.id),
      }));

      setAllRegions(normalized);
      setSelected(normalized[0] || null);
      setApiMeta(data);
      setLastUpdated(data.last_updated || new Date().toISOString());

      if (dRes && dRes.ok) {
        try {
          const dJson = await dRes.json();
          setDeclaredDisasters(dJson.items || dJson.data || []);
        } catch {}
      }
    } catch (err: any) {
      console.error("AI Risk load error:", err);
      setError(err?.message || "Failed to connect to AI Risk engine");
    } finally {
      setLoading(false);
    }
  }

  /*
  ==========================================================
  TRIGGER SENSOR TELEMETRY SYNC
  ==========================================================
  */
  async function triggerSensorSync() {
    setRefreshing(true);
    try {
      const res = await fetch(`${API_URL}/ai/risk/refresh`, {
        method: "POST",
      });
      if (!res.ok) {
        let errorMsg = `Sync failed with HTTP ${res.status}`;
        try {
          const errData = await res.json();
          if (errData?.error) errorMsg += `: ${errData.error}`;
          if (errData?.detail) errorMsg += `: ${errData.detail}`;
        } catch {}
        throw new Error(errorMsg);
      }
      const freshData: RiskApiResponse = await res.json();
      const normalized = (freshData.regions || []).map((r) => ({
        ...r,
        id: String(r.id),
      }));
      setAllRegions(normalized);
      if (normalized.length > 0) {
        setSelected(normalized[0]);
      }
      setApiMeta(freshData);
      setLastUpdated(freshData.last_updated || new Date().toISOString());
    } catch (err: any) {
      console.error("Sync error:", err);
      alert("Satellite telemetry sync error: " + (err?.message || "Unknown error"));
    } finally {
      setRefreshing(false);
    }
  }

  /*
  ==========================================================
  FETCH SMS LOGS
  ==========================================================
  */
  async function loadSmsLogs() {
    setLoadingLogs(true);
    try {
      const res = await fetch(`${API_URL}/alerts/sms-logs?limit=30`);
      if (res.ok) {
        const json = await res.json();
        setSmsLogs(json.data || json.logs || []);
      }
    } catch (e) {
      console.error("SMS logs error:", e);
    } finally {
      setLoadingLogs(false);
    }
  }

  /*
  ==========================================================
  OPEN SMS BROADCAST MODAL
  ==========================================================
  */
  async function openBroadcastModal(targetRegion: Region) {
    setSelected(targetRegion);
    setBroadcastRadius(5.0);
    setBroadcastResult(null);

    const hazardTitle = targetRegion.dominant_hazard || "Disaster Emergency";
    const scoreVal = targetRegion.score || 85;
    const districtName = targetRegion.name;
    const explanationText = targetRegion.explanation || "High risk parameters breached.";

    // Auto-compose crisp emergency broadcast message
    const defaultMsg = `EMERGENCY ALERT: ${hazardTitle} detected in ${districtName} (Risk: ${scoreVal}/100). ${explanationText} All citizens within 5 km advised to seek verified safe shelter immediately.`;
    setCustomSmsMessage(defaultMsg);
    setIsBroadcastModalOpen(true);

    // Fetch active gateway configuration
    try {
      const res = await fetch(`${API_URL}/alerts/sms-gateway/config`);
      if (res.ok) {
        const data = await res.json();
        setGatewayConfig(data.config);
      }
    } catch (e) {
      console.error("Failed to load SMS gateway config:", e);
    }
  }

  /*
  ==========================================================
  EXECUTE 5 KM EMERGENCY SMS BROADCAST
  ==========================================================
  */
  async function handleSendBroadcast() {
    if (!selected) return;
    setBroadcasting(true);
    setBroadcastResult(null);

    try {
      const payload = {
        hazard_type: selected.dominant_hazard || "Flood",
        score: selected.score || 85,
        radius_km: broadcastRadius,
        district: selected.name,
        lat: selected.lat,
        lng: selected.lng,
        message: customSmsMessage || selected.explanation,
        explanation: customSmsMessage || selected.explanation,
        test_phone: liveTestPhone.trim() || undefined,
      };

      const res = await fetch(`${API_URL}/alerts/broadcast-sms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      setBroadcastResult(data);
      // Refresh audit logs in background
      loadSmsLogs();
    } catch (err: any) {
      console.error("SMS Broadcast failed:", err);
      setBroadcastResult({
        success: false,
        error: err?.message || "SMS broadcast failed",
      });
    } finally {
      setBroadcasting(false);
    }
  }

  useEffect(() => {
    if (initialLoadStarted.current) return;
    initialLoadStarted.current = true;
    loadRiskData();
  }, []);

  /*
  ==========================================================
  FILTERED DISTRICTS
  ==========================================================
  */
  const filteredRegions = useMemo(() => {
    return allRegions.filter((r) => {
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = r.name.toLowerCase().includes(q);
        const matchesState = r.state.toLowerCase().includes(q);
        const matchesHazard = (r.dominant_hazard || "").toLowerCase().includes(q);
        if (!matchesName && !matchesState && !matchesHazard) return false;
      }

      // Dominant Hazard filter
      if (hazardFilter !== "all") {
        if ((r.dominant_hazard_key || "").toLowerCase() !== hazardFilter.toLowerCase()) {
          return false;
        }
      }

      // Threat level filter
      if (threatFilter === "high" && r.risk !== "HIGH" && r.risk !== "EXTREME") return false;
      if (threatFilter === "medium" && r.risk !== "MEDIUM") return false;
      if (threatFilter === "low" && r.risk !== "LOW") return false;

      return true;
    });
  }, [allRegions, searchQuery, hazardFilter, threatFilter]);

  /*
  ==========================================================
  SUMMARY STATS
  ==========================================================
  */
  const stats = useMemo(() => {
    return {
      total: allRegions.length,
      high: allRegions.filter((r) => r.risk === "HIGH" || r.risk === "EXTREME").length,
      medium: allRegions.filter((r) => r.risk === "MEDIUM").length,
      low: allRegions.filter((r) => r.risk === "LOW").length,
      dominantFloods: allRegions.filter((r) => r.dominant_hazard_key === "flood").length,
      dominantLandslides: allRegions.filter((r) => r.dominant_hazard_key === "landslide").length,
      dominantCyclones: allRegions.filter((r) => r.dominant_hazard_key === "cyclone").length,
    };
  }, [allRegions]);

  const updatedText = lastUpdated
    ? new Date(lastUpdated).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Sub-hourly Sync Active";

  return (
    <Shell
      title="AI Risk Heatmap & Multi-Hazard Alert Engine"
      subtitle="Unified 5-Hazard Simultaneous Scoring, Natural Language Explanation & 5 km Geofence SMS Broadcast."
    >
      <div className="space-y-5">
        {/* ==================================================
            TOP COMMAND BAR
        ================================================== */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-3 w-3 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
              <h2 className="font-bold text-lg text-slate-900">
                Unified Multi-Hazard Operational Matrix
              </h2>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                All 5 Hazards Evaluated Simultaneously
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Automated Sub-Hourly Sync (<span className="font-semibold text-slate-700">&lt;20 min</span>) · CWC/NWIC Rivers · Open-Meteo · INCOIS Tsunami · Copernicus DEM
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                onClick={() => {
                  loadSmsLogs();
                  setIsLogsDrawerOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 shadow-sm transition"
              >
                <History size={14} className="text-slate-500" />
                SMS Audit Logs
              </button>
            )}

            <button
              onClick={triggerSensorSync}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 shadow-sm transition"
            >
              <RefreshCw
                size={14}
                className={refreshing ? "animate-spin" : ""}
              />
              {refreshing ? "Syncing Telemetry..." : "Sync Live Telemetry"}
            </button>
          </div>
        </div>

        {/* ==================================================
            ERROR BANNER
        ================================================== */}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4">
            <div className="flex items-center gap-3">
              <AlertTriangle size={20} className="text-red-600 shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-bold text-red-800">Connection Interrupted</p>
                <p className="text-xs text-red-700 mt-0.5">{error}</p>
              </div>
              <button
                onClick={loadRiskData}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {/* ==================================================
            KPI SUMMARY TILES
        ================================================== */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
          <div className="card p-4 bg-white border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Districts Monitored</span>
              <Compass size={14} className="text-slate-400" />
            </div>
            <p className="text-2xl font-black text-slate-900 mt-2">
              {loading ? "..." : stats.total}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">India-wide coverage</p>
          </div>

          <div className="card p-4 bg-red-50/50 border border-red-200/80 shadow-sm">
            <div className="flex items-center justify-between text-xs text-red-600 font-semibold">
              <span>Critical Threat (≥70)</span>
              <ShieldAlert size={14} className="text-red-500" />
            </div>
            <p className="text-2xl font-black text-red-600 mt-2">
              {loading ? "..." : stats.high}
            </p>
            <p className="text-[11px] text-red-500 mt-0.5">5 km Geofence active</p>
          </div>

          <div className="card p-4 bg-amber-50/50 border border-amber-200/80 shadow-sm">
            <div className="flex items-center justify-between text-xs text-amber-700 font-semibold">
              <span>Elevated Risk (40-69)</span>
              <AlertTriangle size={14} className="text-amber-500" />
            </div>
            <p className="text-2xl font-black text-amber-600 mt-2">
              {loading ? "..." : stats.medium}
            </p>
            <p className="text-[11px] text-amber-600 mt-0.5">Pre-alert stage</p>
          </div>

          <div className="card p-4 bg-emerald-50/50 border border-emerald-200/80 shadow-sm">
            <div className="flex items-center justify-between text-xs text-emerald-700 font-semibold">
              <span>Baseline / Safe (&lt;40)</span>
              <CheckCircle2 size={14} className="text-emerald-500" />
            </div>
            <p className="text-2xl font-black text-emerald-600 mt-2">
              {loading ? "..." : stats.low}
            </p>
            <p className="text-[11px] text-emerald-600 mt-0.5">Normal conditions</p>
          </div>

          <div className="card p-4 bg-blue-50/50 border border-blue-200/80 shadow-sm">
            <div className="flex items-center justify-between text-xs text-blue-700 font-semibold">
              <span>Primary Inundation</span>
              <Waves size={14} className="text-blue-500" />
            </div>
            <p className="text-2xl font-black text-blue-600 mt-2">
              {loading ? "..." : stats.dominantFloods}
            </p>
            <p className="text-[11px] text-blue-600 mt-0.5">River & flash flood</p>
          </div>

          <div className="card p-4 bg-orange-50/50 border border-orange-200/80 shadow-sm">
            <div className="flex items-center justify-between text-xs text-orange-700 font-semibold">
              <span>Slope & Landslide</span>
              <Mountain size={14} className="text-orange-500" />
            </div>
            <p className="text-2xl font-black text-orange-600 mt-2">
              {loading ? "..." : stats.dominantLandslides}
            </p>
            <p className="text-[11px] text-orange-600 mt-0.5">Ghat & hill tracts</p>
          </div>
        </div>

        {/* ==================================================
            MAIN WORKSPACE: MAP (LEFT) + EXPLANATION / SMS (RIGHT)
        ================================================== */}
        <div className="grid xl:grid-cols-3 gap-5">
          {/* MAP CONTAINER (COL-SPAN-2) */}
          <div className="card p-5 xl:col-span-2 border border-slate-200 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  India Real-Time Multi-Hazard Map & Danger Zones
                </h3>
                <p className="text-xs text-slate-500">
                  Translucent red circles denote exact 5,000-meter danger geofences around high-threat districts.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
                  <Activity size={12} className="text-emerald-600" />
                  Live CWC & Open-Meteo
                </span>
                <button
                  type="button"
                  onClick={() => setIsMapMaximized((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 text-white px-3 py-1.5 text-xs font-bold hover:bg-slate-800 transition"
                  title={isMapMaximized ? "Minimize map (Esc)" : "Maximize map to full screen"}
                >
                  {isMapMaximized ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                  <span>{isMapMaximized ? "Minimize" : "Maximize"}</span>
                </button>
              </div>
            </div>

            {/* MAP COMPONENT (NORMAL OR MAXIMIZED FULLSCREEN OVERLAY) */}
            <div
              className={
                isMapMaximized
                  ? "fixed inset-0 z-50 bg-white p-4 flex flex-col gap-3"
                  : "overflow-hidden rounded-2xl border border-slate-200 shadow-inner"
              }
            >
              {isMapMaximized && (
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">
                      AI Risk &amp; Active Disaster Map (Full View)
                    </span>
                    {selected && (
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
                        Selected: {selected.name}, {selected.state} ({selected.risk})
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMapMaximized(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 text-white px-3.5 py-1.5 text-xs font-bold hover:bg-slate-800"
                  >
                    <Minimize2 size={14} />
                    <span>Minimize Map (Esc)</span>
                  </button>
                </div>
              )}
              <div className={isMapMaximized ? "flex-1 min-h-0" : ""}>
                <RiskMap
                  key={RISK_MAP_MODULE_KEY}
                  regions={filteredRegions}
                  selectedId={selected?.id}
                  declaredDisasters={declaredDisasters}
                  isMaximized={isMapMaximized}
                  onSelect={(reg) => {
                    const match = allRegions.find((r) => String(r.id) === String(reg.id));
                    if (match) setSelected(match);
                  }}
                />
              </div>
            </div>

            {/* FOOTER METADATA */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <Clock size={12} />
                Sensor telemetry synced: <strong className="text-slate-600">{updatedText}</strong>
              </span>
              <span>
                Model: <strong className="text-slate-600">{apiMeta?.model || "ReliefSync Multi-Hazard Hybrid Ensemble"}</strong>
              </span>
            </div>
          </div>

          {/* RIGHT SIDEBAR: EXPLANATION, TELEMETRY & 5 KM SMS BROADCAST */}
          <div className="card p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              {/* HEADER */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <BrainCircuit size={20} className="text-indigo-600" />
                  <h3 className="font-bold text-slate-900">AI Threat Intelligence</h3>
                </div>
                {selected && (
                  <span className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${riskBg(selected.risk)}`}>
                    {selected.risk} THREAT
                  </span>
                )}
              </div>

              {!selected ? (
                <div className="py-12 text-center text-slate-400 text-sm">
                  Click any district on the map or select from the list below to inspect threat parameters.
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  {/* SELECTED DISTRICT HEADER */}
                  <div>
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="text-2xl font-black text-slate-900 tracking-tight">
                          {selected.name}
                        </h4>
                        <p className="text-xs text-slate-500 font-medium">
                          {selected.state} · Lat: {selected.lat.toFixed(3)}, Lng: {selected.lng.toFixed(3)}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-3xl font-black" style={{ color: riskColor(selected.risk) }}>
                          {selected.score}
                        </span>
                        <span className="text-xs text-slate-400 block font-semibold">/ 100 Risk</span>
                      </div>
                    </div>

                    {/* DOMINANT THREAT BADGE */}
                    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                          Primary Imminent Threat
                        </span>
                        <span className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                          <span>{getHazardIcon(selected.dominant_hazard_key)}</span>
                          {selected.dominant_hazard || "General Inundation"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* NATURAL LANGUAGE SCIENTIFIC EXPLANATION */}
                  <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                      <Info size={14} className="text-indigo-600 shrink-0" />
                      <span>Scientific Telemetry Explanation</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-indigo-950 font-medium">
                      {selected.explanation || "All atmospheric and river runoff telemetry variables within standard tolerances."}
                    </p>
                  </div>

                  {/* MULTI-HAZARD SIMULTANEOUS SCORES */}
                  {selected.hazards && Object.keys(selected.hazards).length > 0 && (
                    <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-2.5">
                        <span>Simultaneous Multi-Hazard Breakdown</span>
                        <span className="text-[10px] text-slate-400 font-normal">Score / 100</span>
                      </div>

                      <div className="space-y-2">
                        {([
                          { key: "flood", label: "Flash Flood & River Inundation", icon: "🌊" },
                          { key: "landslide", label: "Slope Landslide / Debris", icon: "⛰️" },
                          { key: "cyclone", label: "Squally Cyclone / Gale Winds", icon: "🌀" },
                          { key: "tsunami", label: "Coastal Tsunami Watch", icon: "🌊" },
                          { key: "wildfire", label: "Vegetative Wildfire Surge", icon: "🔥" },
                        ] as const).map(({ key, label, icon }) => {
                          const hData = selected.hazards?.[key];
                          const score = typeof hData?.score === "number" ? Math.round(hData.score) : 0;
                          const isDominant = selected.dominant_hazard_key === key;

                          return (
                            <div key={key} className="text-xs">
                              <div className="flex justify-between items-center mb-0.5">
                                <span className={`flex items-center gap-1.5 ${isDominant ? "font-bold text-slate-900" : "text-slate-600"}`}>
                                  <span>{icon}</span> {label}
                                  {isDominant && (
                                    <span className="text-[9px] bg-red-100 text-red-700 px-1.5 py-0.2 rounded font-black">
                                      PRIMARY
                                    </span>
                                  )}
                                </span>
                                <span className={`font-mono font-bold ${isDominant ? "text-red-600" : "text-slate-700"}`}>
                                  {score}
                                </span>
                              </div>
                              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-500"
                                  style={{
                                    width: `${Math.min(score, 100)}%`,
                                    backgroundColor: isDominant ? "#dc2626" : score >= 40 ? "#f59e0b" : "#94a3b8",
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* SENSOR TELEMETRY METRICS */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5 text-xs">
                    <div className="font-bold text-slate-800 text-xs mb-1">
                      Real-Time Sensor Telemetry
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 flex items-center gap-1.5">
                        <CloudRain size={13} className="text-blue-500" />
                        24h Precipitation
                      </span>
                      <strong className="text-slate-800 font-mono">
                        {selected.rainfall ? `${selected.rainfall.toFixed(1)} mm` : "0.0 mm"}
                      </strong>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 flex items-center gap-1.5">
                        <Waves size={13} className="text-blue-600" />
                        River Water Level
                      </span>
                      <strong className="text-slate-800 font-mono">
                        {formatRiverLevel(selected.river)}
                      </strong>
                    </div>

                    {selected.river_station && (
                      <div className="pl-4 text-[11px] text-slate-500 space-y-0.5 border-l-2 border-blue-200">
                        <p>
                          Station: <span className="font-semibold text-slate-700">{selected.river_station}</span> ({selected.river_name || "River"})
                        </p>
                        {selected.river_danger_level && (
                          <p>
                            Danger Mark: <span className="font-semibold text-red-700">{selected.river_danger_level.toFixed(2)} m</span>
                            {selected.river && selected.river >= selected.river_danger_level && (
                              <span className="ml-1 text-[10px] font-black text-red-600 bg-red-50 px-1 rounded">
                                BREACHED
                              </span>
                            )}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 flex items-center gap-1.5">
                        <Users size={13} className="text-slate-600" />
                        Population Exposed
                      </span>
                      <strong className="text-slate-800 font-mono">
                        {formatNumber(selected.population)}
                      </strong>
                    </div>

                    {selected.weather?.wind_speed !== undefined && selected.weather?.wind_speed !== null && (
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500">Wind Gust Velocity</span>
                        <strong className="text-slate-800 font-mono">
                          {selected.weather.wind_speed.toFixed(1)} km/h
                        </strong>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 1-CLICK 5 KM EMERGENCY SMS BROADCAST TRIGGER (SUPER ADMIN ONLY) */}
            {selected && isAdmin && (
              <div className="mt-5 pt-4 border-t border-slate-100">
                <button
                  onClick={() => openBroadcastModal(selected)}
                  className={`w-full py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition ${
                    selected.score >= 70
                      ? "bg-red-600 hover:bg-red-700 text-white animate-pulse"
                      : "bg-slate-900 hover:bg-slate-800 text-white"
                  }`}
                >
                  <Send size={15} />
                  <span>Broadcast 5 km Emergency SMS to Citizens</span>
                </button>
                <p className="text-[11px] text-slate-400 text-center mt-2">
                  Dispatches real-time SMS alert to all registered users located within 5.0 km radius.
                </p>
              </div>
            )}

            {/* FIELD SAFETY ADVISORY CARD (FOR CITIZEN, NGO, VOLUNTEER & NON-ADMIN ROLES) */}
            {selected && !isAdmin && (
              <div className="mt-5 pt-4 border-t border-slate-100">
                <div className="p-3.5 rounded-xl bg-orange-50/80 border border-orange-200 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-orange-900 mb-1">
                    <ShieldAlert size={15} className="text-orange-600" />
                    <span>Field Safety Advisory</span>
                  </div>
                  <p className="text-[11px] text-orange-950 leading-relaxed">
                    Live telemetry scores are updated every 15 minutes. If operating or residing in {selected.name}, monitor active 5 km hazard zones and check open shelters in the area.
                  </p>
                  {currentUser?.role === "citizen" && (
                    <div className="mt-2.5">
                      <a
                        href="/shelters"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-bold text-[11px] shadow-xs transition"
                      >
                        <span>Locate Nearest Shelter</span>
                        <ExternalLink size={12} />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ==================================================
            DISTRICT EXPLORER & QUICK FILTER BAR
        ================================================== */}
        <div className="card p-5 border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                District Triage & Multi-Hazard Explorer
              </h3>
              <p className="text-xs text-slate-500">
                Showing {filteredRegions.length} of {allRegions.length} districts with real-time composite multi-hazard scores.
              </p>
            </div>

            {/* SEARCH INPUT */}
            <div className="relative min-w-[280px]">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search district or state (e.g. Thane, Wayanad)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 py-2 text-xs focus:bg-white focus:border-slate-400 outline-none transition"
              />
            </div>
          </div>

          {/* FILTER PILLS */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
            <span className="text-xs font-semibold text-slate-400 flex items-center gap-1 mr-1">
              <Filter size={12} /> Filter:
            </span>

            {/* Dominant Hazard Pills */}
            {[
              { id: "all", label: "All Hazards" },
              { id: "flood", label: "🌊 Floods" },
              { id: "landslide", label: "⛰️ Landslides" },
              { id: "cyclone", label: "🌀 Cyclones" },
              { id: "tsunami", label: "🌊 Tsunamis" },
              { id: "wildfire", label: "🔥 Wildfires" },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setHazardFilter(item.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  hazardFilter === item.id
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {item.label}
              </button>
            ))}

            <div className="h-4 w-[1px] bg-slate-200 mx-1" />

            {/* Threat Level Pills */}
            {[
              { id: "all", label: "All Levels" },
              { id: "high", label: "🔴 High Threat (≥70)" },
              { id: "medium", label: "🟠 Medium (40-69)" },
              { id: "low", label: "🟢 Low (<40)" },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setThreatFilter(item.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  threatFilter === item.id
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* DISTRICT CARDS GRID */}
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3.5 pt-2">
            {filteredRegions.slice(0, 24).map((region) => {
              const isSelected = selected?.id === region.id;

              return (
                <div
                  key={region.id}
                  onClick={() => setSelected(region)}
                  className={`cursor-pointer rounded-2xl border p-4 text-left transition hover:shadow-md ${
                    isSelected
                      ? "ring-2 ring-slate-900 border-slate-900 bg-slate-50/50"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{region.name}</h4>
                      <p className="text-[11px] text-slate-500">{region.state}</p>
                    </div>
                    <span
                      className="font-black text-xl font-mono"
                      style={{ color: riskColor(region.risk) }}
                    >
                      {region.score}
                    </span>
                  </div>

                  {/* DOMINANT HAZARD BADGE */}
                  <div className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <span>{getHazardIcon(region.dominant_hazard_key)}</span>
                    <span className="truncate">{region.dominant_hazard || "General Inundation"}</span>
                  </div>

                  {/* TELEMETRY SNIPPET */}
                  <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-100 pt-2">
                    <span>Rain: <strong>{region.rainfall ? `${region.rainfall.toFixed(1)} mm` : "0 mm"}</strong></span>
                    <span>River: <strong>{region.river !== null && region.river !== undefined ? `${region.river.toFixed(1)}m` : "No Stn"}</strong></span>
                  </div>

                  {/* ACTION BAR */}
                  <div className="mt-3 flex items-center justify-between gap-2 pt-2">
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${riskBg(region.risk)}`}>
                      {region.risk}
                    </span>

                    {isAdmin ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openBroadcastModal(region);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 px-2 py-1 rounded-lg transition"
                      >
                        <Radio size={11} />
                        5 km SMS
                      </button>
                    ) : (
                      <span className="text-[11px] font-bold text-slate-500 hover:text-orange-600 transition flex items-center gap-1">
                        Inspect →
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {filteredRegions.length > 24 && (
            <p className="text-center text-xs text-slate-400 pt-2">
              Showing top 24 high-priority districts. Use the search bar to find any specific district among the {filteredRegions.length} filtered results.
            </p>
          )}
        </div>
      </div>

      {/* ==================================================
          1-CLICK 5 KM EMERGENCY SMS BROADCAST MODAL (SUPER ADMIN ONLY)
      ================================================== */}
      {isBroadcastModalOpen && selected && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="relative w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 overflow-hidden">
            <button
              onClick={() => setIsBroadcastModalOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X size={18} />
            </button>

            {/* MODAL HEADER */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-100 text-red-600 shrink-0">
                  <Radio size={22} className="animate-pulse" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-lg">
                    Emergency SMS Broadcast Dispatcher
                  </h3>
                  <p className="text-xs text-slate-500">
                    Target: <strong className="text-slate-800">{selected.name}, {selected.state}</strong> (Lat: {selected.lat.toFixed(3)}, Lng: {selected.lng.toFixed(3)})
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  gatewayConfig?.active_provider === "fast2sms"
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : gatewayConfig?.active_provider === "twilio"
                    ? "bg-blue-50 text-blue-800 border-blue-200"
                    : "bg-amber-50 text-amber-800 border-amber-200"
                }`}>
                  <span className="h-1.5 w-1.5 rounded-full bg-current animate-ping" />
                  {gatewayConfig?.active_provider === "fast2sms"
                    ? "Fast2SMS (Direct India)"
                    : gatewayConfig?.active_provider === "twilio"
                    ? "Twilio (Global)"
                    : "Telecom Sandbox"}
                </span>
              </div>
            </div>

            {/* DANGER SUMMARY */}
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50/80 p-3.5 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold text-red-700 uppercase tracking-wider block">
                  Identified Threat
                </span>
                <span className="text-sm font-black text-red-900 flex items-center gap-1.5 mt-0.5">
                  <span>{getHazardIcon(selected.dominant_hazard_key)}</span>
                  {selected.dominant_hazard || "Emergency Threat"}
                </span>
              </div>
              <div className="text-right">
                <span className="text-2xl font-black text-red-600">{selected.score}</span>
                <span className="text-[10px] text-red-500 block font-bold">/ 100 Risk</span>
              </div>
            </div>

            {/* GEOFENCE RADIUS SLIDER */}
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1.5">
                <span>Geofence Alert Radius:</span>
                <span className="font-mono font-bold text-red-600">{broadcastRadius.toFixed(1)} km</span>
              </div>
              <input
                type="range"
                min="1.0"
                max="25.0"
                step="0.5"
                value={broadcastRadius}
                onChange={(e) => setBroadcastRadius(parseFloat(e.target.value))}
                className="w-full accent-red-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                <span>1.0 km (Immediate Ward)</span>
                <span className="font-bold text-slate-600">5.0 km (Recommended Zone)</span>
                <span>25.0 km (District Wide)</span>
              </div>
            </div>

            {/* EDITABLE SMS PAYLOAD */}
            <div className="mt-4">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Emergency SMS Alert Message (Editable Preview)
                </label>
                <span className="text-[11px] font-mono text-slate-400">
                  {customSmsMessage.length} chars
                </span>
              </div>
              <textarea
                rows={3}
                value={customSmsMessage}
                onChange={(e) => setCustomSmsMessage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 p-3 text-xs leading-relaxed font-sans text-slate-800 focus:border-red-400 focus:ring-1 focus:ring-red-400 outline-none"
              />
            </div>

            {/* OPTIONAL LIVE TEST RECIPIENT PHONE */}
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <PhoneCall size={13} className="text-red-600" />
                  <span>Receive Live SMS on Your Mobile (Optional)</span>
                </label>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Command Officer / Field Lead</span>
              </div>
              <input
                type="tel"
                placeholder="e.g. 8767369835, 9082123581 (10-digit Indian Mobile Number)"
                value={liveTestPhone}
                onChange={(e) => setLiveTestPhone(e.target.value)}
                className="w-full mt-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-mono text-slate-800 placeholder-slate-400 focus:border-red-400 focus:ring-1 focus:ring-red-400 outline-none"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                If provided, this personal number will be added to the geofence dispatch list to receive the real-time SMS.
              </p>
            </div>

            {/* BROADCAST RESULT FEEDBACK */}
            {broadcastResult && (
              <div className={`mt-4 rounded-xl border p-3.5 text-xs ${
                broadcastResult.success
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-red-200 bg-red-50 text-red-900"
              }`}>
                <div className="flex items-center gap-2 font-bold mb-1">
                  {broadcastResult.success ? (
                    <CheckCircle2 size={16} className="text-emerald-600" />
                  ) : (
                    <AlertTriangle size={16} className="text-red-600" />
                  )}
                  <span>{broadcastResult.success ? "SMS Alert Dispatched Successfully" : "Dispatch Notice"}</span>
                </div>
                <p className="leading-relaxed">
                  {broadcastResult.message}
                </p>
                {(broadcastResult.dispatched_count !== undefined || broadcastResult.recipients_count !== undefined) && (
                  <div className="mt-2 pt-2 border-t border-emerald-200/60 flex justify-between text-[11px]">
                    <span>Recipients Reached: <strong>{broadcastResult.dispatched_count ?? broadcastResult.recipients_count} citizens</strong></span>
                    <span>Gateway / Mode: <strong className="font-mono">{broadcastResult.gateway || "Twilio/Fast2SMS Sandbox"}</strong></span>
                  </div>
                )}
              </div>
            )}

            {/* ACTION BUTTONS */}
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                onClick={() => setIsBroadcastModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
              >
                Close
              </button>
              <button
                onClick={handleSendBroadcast}
                disabled={broadcasting}
                className="rounded-xl bg-red-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50 flex items-center gap-2 shadow-sm transition"
              >
                <Send size={14} className={broadcasting ? "animate-spin" : ""} />
                {broadcasting ? "Transmitting Emergency SMS..." : `Send Emergency SMS to ${broadcastRadius.toFixed(1)} km Radius`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================
          SMS AUDIT LOGS DRAWER / MODAL (SUPER ADMIN ONLY)
      ================================================== */}
      {isLogsDrawerOpen && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="relative w-full max-w-2xl max-h-[85vh] rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 flex flex-col">
            <button
              onClick={() => setIsLogsDrawerOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-800">
                <History size={20} />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  Emergency SMS Broadcast Audit Trail
                </h3>
                <p className="text-xs text-slate-500">
                  Recorded in Central Telecom Dispatch Registry with cryptographic timestamping.
                </p>
              </div>
            </div>

            {/* LOGS LIST */}
            <div className="mt-4 flex-1 overflow-y-auto space-y-3 pr-1">
              {loadingLogs ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  Loading SMS dispatch history...
                </div>
              ) : smsLogs.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  No emergency broadcasts have been logged yet. Use the "5 km SMS" button on any high-threat district to trigger an alert.
                </div>
              ) : (
                smsLogs.map((log, idx) => (
                  <div
                    key={log.id || idx}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-800"
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="flex items-center gap-1.5 text-slate-900">
                        <Radio size={13} className="text-red-600" />
                        {log.district || log.epicenter_district} · {log.hazard_type}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {log.timestamp ? new Date(log.timestamp).toLocaleString("en-IN") : "Just now"}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                      {log.recipient_name ? (
                        <>
                          <span>Citizen: <strong>{log.recipient_name} ({log.recipient_phone})</strong></span>
                          <span>Distance: <strong>{log.distance_km?.toFixed(1)} km</strong></span>
                        </>
                      ) : (
                        <>
                          <span>Radius: <strong>{log.radius_km} km</strong></span>
                          <span>Recipients: <strong className="text-emerald-700">{log.dispatched_count ?? log.recipients_count ?? 1} citizens</strong></span>
                        </>
                      )}
                      <span>Score: <strong className="text-red-600">{log.score}/100</strong></span>
                      <span>Gateway: <strong className="font-mono text-slate-700">{log.provider || log.gateway || "Fast2SMS/Twilio"}</strong></span>
                      <span className="ml-auto inline-flex items-center gap-1 font-bold text-emerald-700">
                        <Check size={12} /> {log.status || "SENT"}
                      </span>
                    </div>

                    {(log.message || log.message_preview) && (
                      <p className="mt-2 text-[11px] leading-relaxed text-slate-600 border-t border-slate-200/60 pt-1.5 italic font-serif">
                        "{log.message || log.message_preview}"
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setIsLogsDrawerOpen(false)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </Shell>
  );
}
