"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Radio,
  Send,
  Users,
  X,
  CheckCircle2,
  ShieldAlert,
  Compass,
  PhoneCall,
  Activity,
  Wallet,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

type Recipient = {
  user_id?: string;
  name?: string;
  phone: string;
  role?: string;
  district?: string;
  distance_km?: number;
  lat?: number;
  lng?: number;
};

type DisasterOption = {
  id: string;
  name: string;
  type: string;
  severity: string;
  district: string;
  location?: { lat: number; lng: number };
};

interface Broadcast5KmModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDisasterId?: string;
  initialDistrict?: string;
  initialLat?: number;
  initialLng?: number;
  initialHazardType?: string;
  initialScore?: number;
  onSuccess?: (result: any) => void;
}

export function Broadcast5KmModal({
  isOpen,
  onClose,
  initialDisasterId,
  initialDistrict,
  initialLat,
  initialLng,
  initialHazardType,
  initialScore,
  onSuccess,
}: Broadcast5KmModalProps) {
  const [disasters, setDisasters] = useState<DisasterOption[]>([]);
  const [selectedDisasterId, setSelectedDisasterId] = useState<string>(initialDisasterId || "");
  const [selectedDisaster, setSelectedDisaster] = useState<DisasterOption | null>(null);

  const [radiusKm, setRadiusKm] = useState<number>(5.0);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [loadingRecipients, setLoadingRecipients] = useState(false);
  const [totalRegisteredWithPhone, setTotalRegisteredWithPhone] = useState<number>(0);
  const [showRecipientList, setShowRecipientList] = useState(false);

  // SMS Payload state
  const [customMessage, setCustomMessage] = useState<string>("");
  const [testPhoneOverride, setTestPhoneOverride] = useState<string>("8767369835,9082123581,8591335369,9320005645,9137369097,7666824525,7058103467");
  const [gatewayMode, setGatewayMode] = useState<string>("sandbox");
  const [gatewayConfig, setGatewayConfig] = useState<any>(null);

  // Dispatch state
  const [broadcasting, setBroadcasting] = useState(false);
  const [broadcastResult, setBroadcastResult] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState("");

  // Load available disasters & gateway config
  useEffect(() => {
    if (!isOpen) return;

    async function loadInitialData() {
      try {
        const [disastersRes, gatewayRes] = await Promise.all([
          fetch("/api/disasters"),
          fetch("/api/alerts/sms-gateway/config"),
        ]);

        if (disastersRes.ok) {
          const dData = await disastersRes.json();
          const items: DisasterOption[] = dData.items || dData.data || [];
          setDisasters(items);

          if (initialDisasterId) {
            const found = items.find((d) => d.id === initialDisasterId);
            if (found) {
              setSelectedDisasterId(found.id);
              setSelectedDisaster(found);
            } else if (items.length > 0) {
              setSelectedDisasterId(items[0].id);
              setSelectedDisaster(items[0]);
            }
          } else if (items.length > 0) {
            setSelectedDisasterId(items[0].id);
            setSelectedDisaster(items[0]);
          }
        }

        if (gatewayRes.ok) {
          const gData = await gatewayRes.json();
          setGatewayConfig(gData.config);
          if (gData.config?.active_provider) {
            setGatewayMode(gData.config.active_provider);
          }
        }
      } catch (err) {
        console.error("Failed to load broadcast modal data:", err);
      }
    }

    loadInitialData();
    setBroadcastResult(null);
    setErrorMsg("");
  }, [isOpen, initialDisasterId]);

  // When disaster or radius changes, fetch 5km recipients and update default message
  useEffect(() => {
    if (!isOpen) return;

    const lat = selectedDisaster?.location?.lat || initialLat || 19.2183;
    const lng = selectedDisaster?.location?.lng || initialLng || 72.9781;
    const dist = selectedDisaster?.district || initialDistrict || "Thane";
    const hType = selectedDisaster?.type || initialHazardType || "Flood";
    const score = initialScore || 88;

    // Generate concise default SMS message (fits within 160 characters)
    const defaultMsg = `[RELIEFSYNC ALERT] High ${hType} risk (Score ${score}/100) within ${radiusKm.toFixed(1)}km in ${dist}. Evacuate to Central Shelter immediately! Info: http://localhost:3000/dashboard/citizen`;
    setCustomMessage(defaultMsg);

    // Fetch registered recipients within radius
    async function fetchRecipients() {
      setLoadingRecipients(true);
      try {
        const params = new URLSearchParams({
          radius_km: radiusKm.toString(),
          lat: lat.toString(),
          lng: lng.toString(),
          district: dist,
        });
        if (selectedDisasterId) {
          params.set("disaster_id", selectedDisasterId);
        }

        const res = await fetch(`/api/alerts/5km-recipients?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setRecipients(data.recipients || []);
          setTotalRegisteredWithPhone(data.total_registered_with_phone || 0);
        }
      } catch (e) {
        console.error("Failed to fetch 5km recipients:", e);
      } finally {
        setLoadingRecipients(false);
      }
    }

    fetchRecipients();
  }, [isOpen, selectedDisasterId, selectedDisaster, radiusKm, initialLat, initialLng, initialDistrict, initialHazardType, initialScore]);

  function handleDisasterChange(id: string) {
    setSelectedDisasterId(id);
    const d = disasters.find((item) => item.id === id);
    if (d) setSelectedDisaster(d);
  }

  async function handleExecuteBroadcast() {
    setBroadcasting(true);
    setBroadcastResult(null);
    setErrorMsg("");

    const lat = selectedDisaster?.location?.lat || initialLat || 19.2183;
    const lng = selectedDisaster?.location?.lng || initialLng || 72.9781;
    const dist = selectedDisaster?.district || initialDistrict || "Thane";
    const hType = selectedDisaster?.type || initialHazardType || "Flood";
    const score = initialScore || 88;

    try {
      const payload: any = {
        disaster_id: selectedDisasterId || undefined,
        hazard_type: hType,
        score: score,
        radius_km: radiusKm,
        district: dist,
        lat: lat,
        lng: lng,
        message: customMessage.trim(),
        test_phone: testPhoneOverride.trim() || undefined,
        provider: gatewayMode,
      };

      const res = await fetch("/api/alerts/broadcast-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok && !data.success) {
        throw new Error(data.detail || data.error || data.message || "Broadcast dispatch rejected");
      }

      setBroadcastResult(data);
      if (onSuccess) onSuccess(data);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to transmit emergency broadcast");
    } finally {
      setBroadcasting(false);
    }
  }

  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const u = localStorage.getItem("reliefsync_user");
        if (u) {
          const parsed = JSON.parse(u);
          const r = (parsed?.role || "").toLowerCase();
          setIsSuperAdmin(r === "super_admin" || r === "admin");
        }
      } catch (e) {}
    }
  }, [isOpen]);

  if (!isOpen || !isSuperAdmin) return null;

  const currentDist = selectedDisaster?.district || initialDistrict || "Thane";
  const currentHazard = selectedDisaster?.type || initialHazardType || "Flood";
  const currentLat = selectedDisaster?.location?.lat || initialLat || 19.2183;
  const currentLng = selectedDisaster?.location?.lng || initialLng || 72.9781;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-6">
        {/* HEADER */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white p-5 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-red-600/90 text-white shadow-lg animate-pulse">
              <Radio size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest bg-red-600/80 text-white px-2 py-0.5 rounded">
                  SUPERADMIN ONLY
                </span>
                <span className="text-[11px] font-mono text-emerald-400 font-bold">
                  {gatewayMode === "fast2sms" ? "● FAST2SMS BULK ACTIVE" : "● FREE SANDBOX SIMULATION"}
                </span>
              </div>
              <h3 className="text-lg font-black mt-0.5 tracking-tight">
                5 km Geofence Emergency SMS Broadcast
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Simultaneously dispatch real-time evacuation SMS to all registered citizens within the disaster radius.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* BODY */}
        <div className="p-5 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
          {/* 1. DISASTER INCIDENT SELECTOR */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Disaster Event Incident
              </label>
              <select
                value={selectedDisasterId}
                onChange={(e) => handleDisasterChange(e.target.value)}
                className="w-full p-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-500"
              >
                {disasters.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.district})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Epicenter Coordinates & District
              </label>
              <div className="p-2 rounded-lg bg-white border border-slate-300 font-mono text-[11px] text-slate-700 flex items-center justify-between">
                <span>{currentDist} ({currentHazard})</span>
                <span className="text-slate-500 font-bold">
                  [{currentLat.toFixed(4)}°, {currentLng.toFixed(4)}°]
                </span>
              </div>
            </div>
          </div>

          {/* 2. GEOFENCE RADIUS SLIDER & RECIPIENT COUNT BADGE */}
          <div className="p-4 rounded-xl bg-red-50/60 border border-red-200">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 text-xs">
                <Compass size={15} className="text-red-600" />
                <span>Geofence Alert Radius:</span>
                <span className="font-mono text-sm font-black text-red-700">
                  {radiusKm.toFixed(1)} km
                </span>
              </div>

              <div className="flex items-center gap-2">
                {loadingRecipients ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 font-mono">
                    <RefreshCw size={12} className="animate-spin text-red-600" />
                    Scanning users...
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-700 text-white font-mono font-bold text-[11px] shadow-xs">
                    <Users size={13} />
                    <span>{recipients.length} Registered Users Found</span>
                  </span>
                )}
              </div>
            </div>

            <input
              type="range"
              min={1.0}
              max={15.0}
              step={0.5}
              value={radiusKm}
              onChange={(e) => setRadiusKm(parseFloat(e.target.value))}
              className="w-full h-2 bg-red-200 rounded-lg appearance-none cursor-pointer accent-red-600"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
              <span>1.0 km (Immediate Hotspot)</span>
              <span>5.0 km (Standard Hazard Buffer)</span>
              <span>15.0 km (District Wide)</span>
            </div>

            {/* TOGGLE EXPANDABLE RECIPIENTS PREVIEW */}
            <div className="mt-3 pt-2.5 border-t border-red-200/80 flex items-center justify-between text-xs">
              <span className="text-[11px] text-slate-600">
                Out of <b>{totalRegisteredWithPhone}</b> total registered accounts with mobile numbers.
              </span>
              <button
                type="button"
                onClick={() => setShowRecipientList(!showRecipientList)}
                className="font-bold text-red-700 hover:text-red-900 flex items-center gap-1 text-[11px]"
              >
                <span>{showRecipientList ? "Hide Recipient Roster" : `View ${recipients.length} Matched Citizens`}</span>
                {showRecipientList ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>
            </div>

            {showRecipientList && (
              <div className="mt-2.5 max-h-48 overflow-y-auto rounded-lg border border-red-200 bg-white p-2 divide-y divide-slate-100">
                {recipients.length === 0 ? (
                  <div className="p-3 text-center text-slate-400 font-mono text-[11px]">
                    No registered citizens found within {radiusKm} km radius.
                  </div>
                ) : (
                  recipients.map((r, i) => (
                    <div key={r.user_id || i} className="py-1.5 px-2 flex items-center justify-between hover:bg-slate-50">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                        <div>
                          <span className="font-bold text-slate-900 text-xs">{r.name || "Citizen"}</span>
                          <span className="text-[10px] font-mono text-slate-500 ml-2">{r.phone}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase font-mono bg-slate-100 text-slate-700 border">
                          {r.role || "citizen"}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-red-100 text-red-800">
                          {r.distance_km !== undefined ? `${r.distance_km} km` : "In Zone"}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* 3. GATEWAY ROUTING SELECTOR */}
          <div className="grid grid-cols-2 gap-3">
            <div
              onClick={() => setGatewayMode("sandbox")}
              className={`p-3 rounded-xl border cursor-pointer transition ${
                gatewayMode === "sandbox"
                  ? "border-amber-500 bg-amber-50/70 shadow-xs ring-1 ring-amber-400"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-slate-900 text-xs">🧪 Free Telecom Sandbox</span>
                <span className="text-[9px] font-bold font-mono px-1.5 py-0.5 rounded bg-amber-200 text-amber-900">
                  ₹0 FREE
                </span>
              </div>
              <p className="text-[10px] text-slate-500 mt-1 leading-snug">
                Zero external cost simulation. Generates authentic carrier references (<code>TEL-IND-XXXXXX</code>) and logs to MongoDB.
              </p>
            </div>

            <div
              onClick={() => setGatewayMode("fast2sms")}
              className={`p-3 rounded-xl border cursor-pointer transition ${
                gatewayMode === "fast2sms"
                  ? "border-emerald-500 bg-emerald-50/70 shadow-xs ring-1 ring-emerald-400"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-slate-900 text-xs">🇮🇳 Fast2SMS Direct Indian Bulk</span>
                <span className="text-[9px] font-bold font-mono px-1.5 py-0.5 rounded bg-emerald-200 text-emerald-900">
                  ~₹0.20/SMS
                </span>
              </div>
              <p className="text-[10px] text-slate-500 mt-1 leading-snug">
                Sends real SMS to Indian mobile numbers via single batch API.
              </p>
            </div>
          </div>

          {/* 4. EMERGENCY SMS PAYLOAD COMPOSER */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold text-slate-700 uppercase">
                Emergency SMS Alert Message (Editable Preview)
              </label>
              <span
                className={`font-mono text-[10px] font-bold ${
                  customMessage.length > 160 ? "text-red-600" : "text-slate-500"
                }`}
              >
                {customMessage.length} / 160 chars {customMessage.length > 160 ? "(Warning: Exceeds 1 SMS)" : ""}
              </span>
            </div>
            <textarea
              rows={3}
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-red-600 bg-white"
            />
          </div>

          {/* 5. TEST PHONE OVERRIDE FOR SUPERADMIN */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              Superadmin Live Verification Mobile Number (Optional)
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <PhoneCall size={13} />
              </div>
              <input
                type="text"
                value={testPhoneOverride}
                onChange={(e) => setTestPhoneOverride(e.target.value)}
                placeholder="e.g. 8767369835, 9082123581"
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 bg-white"
              />
            </div>
            <span className="text-[10px] text-slate-500 mt-0.5 block">
              If provided, this mobile number will also receive the real-time emergency alert alongside the {recipients.length} registered citizens.
            </span>
          </div>

          {/* ERROR DISPLAY */}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* BROADCAST RESULT FEEDBACK */}
          {broadcastResult && (
            <div
              className={`p-4 rounded-xl border text-xs space-y-2 ${
                broadcastResult.success
                  ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                  : "bg-red-50 border-red-300 text-red-950"
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                <CheckCircle2 size={18} className="text-emerald-600" />
                <span>{broadcastResult.success ? "5 km Emergency SMS Broadcast Delivered!" : "Dispatch Notice"}</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-700">
                {broadcastResult.message}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-emerald-200/80 font-mono text-[11px]">
                <div>
                  <span className="text-slate-500 block">Recipients:</span>
                  <span className="font-bold text-emerald-800">
                    {broadcastResult.dispatched_count ?? broadcastResult.recipients_count ?? recipients.length} Citizens
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Carrier Ref:</span>
                  <span className="font-bold text-slate-900">
                    {broadcastResult.carrier_ref || "TEL-IND-ONLINE"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Gateway:</span>
                  <span className="font-bold text-slate-800">
                    {broadcastResult.gateway || gatewayMode}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="bg-slate-50 p-4 border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 font-bold text-xs text-slate-700 transition"
          >
            Close
          </button>

          <button
            type="button"
            onClick={handleExecuteBroadcast}
            disabled={broadcasting}
            className="px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs flex items-center gap-2 shadow-lg shadow-red-600/30 transition disabled:opacity-50"
          >
            <Send size={14} className={broadcasting ? "animate-spin" : ""} />
            <span>
              {broadcasting
                ? "Transmitting Emergency SMS..."
                : `Broadcast 5 km SMS to ${recipients.length} Citizens Now`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
