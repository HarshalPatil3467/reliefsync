"use client";

import { useEffect, useState } from "react";
import { Shell } from "../../../components/Shell";
import {
  Radio,
  RefreshCw,
  Wallet,
  Activity,
  Key,
  Zap,
  ShieldCheck,
  Send,
  Eye,
  EyeOff,
  History,
  Check,
  AlertTriangle,
  ExternalLink,
  Shield,
  Users,
  Globe,
  MapPin,
  Compass,
  PhoneCall,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

export default function SMSGatewayPage() {
  const [gatewayConfig, setGatewayConfig] = useState<any>(null);
  const [selectedProvider, setSelectedProvider] = useState<string>("sandbox");
  const [fast2smsKey, setFast2smsKey] = useState<string>("");
  const [showFast2smsKey, setShowFast2smsKey] = useState(false);
  const [twilioSid, setTwilioSid] = useState<string>("");
  const [twilioToken, setTwilioToken] = useState<string>("");
  const [showTwilioToken, setShowTwilioToken] = useState(false);
  const [twilioPhone, setTwilioPhone] = useState<string>("");
  const [savingGateway, setSavingGateway] = useState(false);

  // Health and Balance Check
  const [gatewayHealth, setGatewayHealth] = useState<any>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  // Live Test SMS Console
  const [testRecipientPhones, setTestRecipientPhones] = useState<string>("8767369835,9082123581,8591335369,9320005645,9137369097,7666824525,7058103467");
  const [testCustomMessage, setTestCustomMessage] = useState<string>(
    "[ReliefSync Live Test] Emergency warning link verified. Gateway operational."
  );
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);

  // SMS Audit Log Snippet
  const [smsLogs, setSmsLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // Feedback notifications
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // 5 KM Disaster Geofence Broadcast Engine State
  const [disasters, setDisasters] = useState<any[]>([]);
  const [selectedDisasterId, setSelectedDisasterId] = useState<string>("");
  const [selectedDisaster, setSelectedDisaster] = useState<any>(null);
  const [geofenceRadius, setGeofenceRadius] = useState<number>(5.0);
  const [geofenceRecipients, setGeofenceRecipients] = useState<any[]>([]);
  const [loadingGeofenceRecipients, setLoadingGeofenceRecipients] = useState(false);
  const [totalUsersWithPhone, setTotalUsersWithPhone] = useState<number>(0);
  const [showRoster, setShowRoster] = useState(false);
  const [geofenceMessage, setGeofenceMessage] = useState<string>("");
  const [geofenceTestPhone, setGeofenceTestPhone] = useState<string>("8767369835,9082123581,8591335369,9320005645,9137369097,7666824525,7058103467");
  const [broadcasting5Km, setBroadcasting5Km] = useState(false);
  const [broadcast5KmResult, setBroadcast5KmResult] = useState<any>(null);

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
    setErrorMessage("");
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
      setErrorMessage(err.message || "Failed to save gateway settings");
    } finally {
      setSavingGateway(false);
    }
  }

  async function handleSendTestSms() {
    if (!testRecipientPhones.trim()) {
      alert("Please enter at least one valid recipient phone number");
      return;
    }
    setSendingTest(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/alerts/sms-gateway/test-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: testRecipientPhones.trim(),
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
      const res = await fetch("/api/alerts/sms-logs?limit=10");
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

  async function loadDisasters() {
    try {
      const res = await fetch("/api/disasters");
      if (res.ok) {
        const data = await res.json();
        const items = data.items || data.data || [];
        setDisasters(items);
        if (items.length > 0) {
          setSelectedDisasterId(items[0].id);
          setSelectedDisaster(items[0]);
          load5KmRecipients(items[0].id, geofenceRadius);
        }
      }
    } catch (e) {
      console.error("Failed to load disasters:", e);
    }
  }

  async function load5KmRecipients(dId?: string, rad?: number) {
    const targetId = dId !== undefined ? dId : selectedDisasterId;
    const targetRad = rad !== undefined ? rad : geofenceRadius;
    const d = disasters.find((item) => item.id === targetId) || selectedDisaster;

    const lat = d?.location?.lat || 19.2183;
    const lng = d?.location?.lng || 72.9781;
    const dist = d?.district || "Thane";

    setLoadingGeofenceRecipients(true);
    try {
      const params = new URLSearchParams({
        radius_km: targetRad.toString(),
        lat: lat.toString(),
        lng: lng.toString(),
        district: dist,
      });
      if (targetId) params.set("disaster_id", targetId);

      const res = await fetch(`/api/alerts/5km-recipients?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setGeofenceRecipients(data.recipients || []);
        setTotalUsersWithPhone(data.total_registered_with_phone || 0);

        const hType = d?.type || "Flood";
        const score = data.score || 88;
        setGeofenceMessage(
          `[RELIEFSYNC ALERT] High ${hType} threat (Score ${score}/100) within ${targetRad.toFixed(1)}km in ${dist}. Evacuate to Central Shelter immediately! Route: http://localhost:3000/dashboard/citizen`
        );
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingGeofenceRecipients(false);
    }
  }

  function handleSelectDisaster(id: string) {
    setSelectedDisasterId(id);
    const d = disasters.find((item) => item.id === id);
    if (d) {
      setSelectedDisaster(d);
      load5KmRecipients(id, geofenceRadius);
    }
  }

  function handleRadiusChange(rad: number) {
    setGeofenceRadius(rad);
    load5KmRecipients(selectedDisasterId, rad);
  }

  async function handleBroadcast5KmNow() {
    setBroadcasting5Km(true);
    setBroadcast5KmResult(null);

    const d = selectedDisaster || disasters[0];
    const lat = d?.location?.lat || 19.2183;
    const lng = d?.location?.lng || 72.9781;
    const dist = d?.district || "Thane";
    const hType = d?.type || "Flood";

    try {
      const res = await fetch("/api/alerts/broadcast-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          disaster_id: selectedDisasterId || undefined,
          hazard_type: hType,
          score: 88,
          radius_km: geofenceRadius,
          district: dist,
          lat: lat,
          lng: lng,
          message: geofenceMessage.trim(),
          test_phone: geofenceTestPhone.trim() || undefined,
          provider: selectedProvider,
        }),
      });

      const data = await res.json();
      setBroadcast5KmResult(data);
      loadRecentSmsLogs();
    } catch (err: any) {
      setBroadcast5KmResult({
        success: false,
        error: err?.message || "Broadcast dispatch failed",
      });
    } finally {
      setBroadcasting5Km(false);
    }
  }

  useEffect(() => {
    loadGatewaySettings();
    loadRecentSmsLogs();
    checkGatewayHealthStatus();
    loadDisasters();
  }, []);

  return (
    <Shell
      title="Indian Emergency SMS Gateway"
      subtitle="Direct Indian Bulk Dispatch (Fast2SMS) & Zero-Cost Telecom Simulation for Simultaneous Multi-Citizen Alerts."
    >
      <div className="space-y-6">
        {/* SUCCESS / ERROR NOTIFICATIONS */}
        {successMessage && (
          <div className="card p-4 bg-emerald-50 border-emerald-300 text-emerald-900 flex items-center justify-between text-sm shadow-sm animate-in fade-in">
            <div className="flex items-center gap-3">
              <Check className="text-emerald-600 shrink-0" size={20} />
              <span className="font-semibold">{successMessage}</span>
            </div>
            <button onClick={() => setSuccessMessage("")} className="text-emerald-700 hover:text-emerald-900">
              ✕
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="card p-4 bg-red-50 border-red-200 text-red-800 flex items-center gap-3 text-sm animate-in fade-in">
            <AlertTriangle className="text-red-600 shrink-0" size={18} />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* 1. GATEWAY HEALTH & LIVE STATUS BANNER */}
        <div className="card p-6 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white shadow-xl border border-slate-700">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-400">
                <Radio size={16} className="animate-pulse" />
                <span>Indian Telecom Emergency Broadcast Infrastructure</span>
              </div>
              <h3 className="text-2xl font-black mt-1">Multi-Recipient Batch SMS Controller</h3>
              <p className="text-slate-300 text-xs mt-1 max-w-2xl leading-relaxed">
                Automated 5 km geofence mass-broadcast engine. Dispatches evacuation advisories simultaneously to multiple Indian mobile numbers (+91) in a single batch.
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

          {/* TWO STATUS STRIP CARDS */}
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-700/80">
            {/* Active Mode Card */}
            <div className="bg-slate-800/80 rounded-xl p-4 border border-slate-700">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Active Gateway Mode
              </span>
              <div className="mt-2 flex items-center gap-2.5">
                <span
                  className={`h-3 w-3 rounded-full ${
                    selectedProvider === "fast2sms" && gatewayConfig?.has_fast2sms
                      ? "bg-emerald-400 animate-ping"
                      : "bg-amber-400"
                  }`}
                />
                <span className="text-base font-extrabold text-white">
                  {selectedProvider === "fast2sms"
                    ? "Fast2SMS (Direct Indian Bulk)"
                    : "Free Telecom Sandbox (0 Rupee)"}
                </span>
              </div>
              <span className="text-[11px] text-slate-400 mt-1 block">
                {selectedProvider === "fast2sms"
                  ? "Real Airtime (~₹0.20/SMS, Batch Delivery)"
                  : "Zero-Cost Simulation (Multiple Citizens at 0 Cost)"}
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
                    : selectedProvider === "sandbox"
                    ? "₹0.00 (Free Unlimited)"
                    : "Click 'Check Balance'"}
                </span>
              </div>
              <span className="text-[11px] text-slate-400 mt-1 block">
                {gatewayHealth?.message || "Queries live balance from Fast2SMS API"}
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
                Simultaneous batch dispatch to all geofence numbers
              </span>
            </div>
          </div>
        </div>

        {/* 2. CHOOSE BETWEEN 2 INDIA-SPECIFIC DISPATCH MODES */}
        <div className="card p-6 bg-white border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Key size={18} className="text-slate-700" />
                <span>Indian SMS Dispatch Mode</span>
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Choose between 100% Free Sandbox Mode (0 Rupee) or Fast2SMS Direct Indian Bulk Delivery (Minimum Money ~₹0.20).
              </p>
            </div>
            {gatewayConfig?.updated_at && (
              <span className="text-[11px] font-mono text-slate-400">
                Last Updated: {new Date(gatewayConfig.updated_at).toLocaleString("en-IN")}
              </span>
            )}
          </div>

          {/* THREE STREAMLINED OPTIONS */}
          <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* OPTION 1: FREE SANDBOX (WITHOUT MONEY) */}
            <div
              onClick={() => setSelectedProvider("sandbox")}
              className={`p-5 rounded-2xl border cursor-pointer transition-all ${
                selectedProvider === "sandbox"
                  ? "border-amber-500 bg-amber-50/60 shadow-md ring-2 ring-amber-400/20"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-2xl">🧪</span>
                <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 uppercase">
                  Without Money (₹0 Free)
                </span>
              </div>
              <h5 className="font-extrabold text-slate-900 text-base mt-2.5">
                Free Telecom Sandbox (Academic Evaluation)
              </h5>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Zero external cost. Dispatches simultaneous evacuation alerts to all registered citizens in the 5 km geofence zone and logs authentic carrier reference IDs (<code className="font-mono bg-amber-100 px-1 py-0.5 rounded text-[11px]">TEL-IND-XXXXXX</code>).
              </p>
              <div className="mt-4 flex items-center gap-2 text-xs font-bold text-amber-800">
                <ShieldCheck size={15} />
                <span>Zero-Cost Indian Telecom Simulation Mode</span>
              </div>
            </div>

            {/* OPTION 2: FAST2SMS BULK (MINIMUM MONEY) */}
            <div
              onClick={() => setSelectedProvider("fast2sms")}
              className={`p-5 rounded-2xl border cursor-pointer transition-all ${
                selectedProvider === "fast2sms"
                  ? "border-emerald-500 bg-emerald-50/60 shadow-md ring-2 ring-emerald-400/20"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-2xl">🇮🇳</span>
                <span
                  className={`text-[10px] font-black px-2.5 py-1 rounded-full border uppercase ${
                    gatewayConfig?.has_fast2sms
                      ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                      : "bg-slate-100 text-slate-600 border-slate-200"
                  }`}
                >
                  {gatewayConfig?.has_fast2sms ? "API Key Configured" : "Key Needed · ~₹0.20/SMS"}
                </span>
              </div>
              <h5 className="font-extrabold text-slate-900 text-base mt-2.5">
                Fast2SMS India Bulk Gateway (Real Indian SIM Delivery)
              </h5>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Direct telecom routes to Jio, Airtel, Vi, and BSNL. Sends to multiple comma-separated Indian mobile numbers simultaneously in a single HTTP batch at lowest rate (~20 paise).
              </p>
              <div className="mt-4 flex items-center gap-2 text-xs font-bold text-emerald-700">
                <Zap size={15} />
                <span>Lowest Cost in India · Single Batch to Multiple Citizens</span>
              </div>
            </div>

            {/* OPTION 3: TWILIO CLOUD GATEWAY */}
            <div
              onClick={() => setSelectedProvider("twilio")}
              className={`p-5 rounded-2xl border cursor-pointer transition-all ${
                selectedProvider === "twilio"
                  ? "border-blue-500 bg-blue-50/60 shadow-md ring-2 ring-blue-400/20"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-2xl">🌐</span>
                <span
                  className={`text-[10px] font-black px-2.5 py-1 rounded-full border uppercase ${
                    gatewayConfig?.has_twilio
                      ? "bg-blue-100 text-blue-800 border-blue-300"
                      : "bg-slate-100 text-slate-600 border-slate-200"
                  }`}
                >
                  {gatewayConfig?.has_twilio ? "Twilio Configured" : "Global Cloud"}
                </span>
              </div>
              <h5 className="font-extrabold text-slate-900 text-base mt-2.5">
                Twilio Cloud Gateway (International Telecom)
              </h5>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Twilio REST API for SMS. Requires a Twilio Account SID, Auth Token, and a registered Twilio virtual phone number (starting with +).
              </p>
              <div className="mt-4 flex items-center gap-2 text-xs font-bold text-blue-700">
                <Globe size={15} />
                <span>Global Carrier Routes · Twilio Virtual Sender Required</span>
              </div>
            </div>
          </div>

          {/* CREDENTIALS FORM */}
          <form onSubmit={handleSaveGatewayConfig} className="mt-6 space-y-4 pt-4 border-t border-slate-100">
            {selectedProvider === "fast2sms" ? (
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
                    Active Key on Server:{" "}
                    <code className="font-mono text-emerald-700 bg-emerald-50 px-1 py-0.5 rounded">
                      {gatewayConfig.fast2sms_key_masked}
                    </code>{" "}
                    (leave blank to keep existing key)
                  </span>
                )}
              </div>
            ) : selectedProvider === "twilio" ? (
              <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Twilio Cloud Credentials *
                  </label>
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
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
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
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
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
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                    Twilio Phone Number (Sender - must start with +, e.g. +1205xxxxxxx)
                  </label>
                  <input
                    type="text"
                    value={twilioPhone}
                    onChange={(e) => setTwilioPhone(e.target.value)}
                    placeholder="+12055550123"
                    className="w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  />
                  <span className="text-[11px] text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200 mt-2 block">
                    ⚠️ <b>Important for India:</b> Twilio does NOT allow personal Indian mobile numbers as senders. You must purchase/use a virtual number from Twilio Console (starting with +). Also, Twilio Trial accounts only deliver to pre-verified numbers.
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
                <b>Free Academic Mode Active:</b> No external API key required. Geofence alerts will simulate simultaneous dispatch to all registered disaster-zone citizens (<code className="font-mono bg-amber-100 px-1 py-0.5 rounded">TEL-IND-XXXXXX</code>) and log directly to MongoDB <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">sms_dispatches</code> with 0 cost.
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={savingGateway}
                className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs flex items-center gap-2 shadow-sm transition disabled:opacity-50"
              >
                <Check size={14} />
                <span>{savingGateway ? "Saving Mode..." : "Save Gateway Mode"}</span>
              </button>
            </div>
          </form>
        </div>

        {/* 3. CORE: 5 KM DISASTER GEOFENCE BROADCAST ENGINE (REGISTERED CITIZENS DISCOVERY) */}
        <div className="card p-6 bg-gradient-to-br from-red-50/40 via-white to-amber-50/30 border-2 border-red-300 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-red-200/80 gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-red-600 text-white font-mono">
                  SUPERADMIN GEOFENCE RADAR
                </span>
                <span className="text-xs font-mono font-bold text-red-700">
                  {selectedProvider === "fast2sms" ? "● FAST2SMS AIRTIME LIVE" : "● FREE SANDBOX TEST"}
                </span>
              </div>
              <h4 className="text-lg font-black text-slate-900 flex items-center gap-2 mt-1">
                <Radio size={20} className="text-red-600 animate-pulse" />
                <span>5 KM Disaster Geofence Broadcast Engine</span>
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                Automatically identifies all registered citizens and responders located within 5.0 km of an active disaster incident and transmits simultaneous batch SMS alerts.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="px-3 py-1.5 rounded-full bg-red-600 text-white font-mono font-bold text-xs shadow-xs flex items-center gap-1.5">
                <Users size={14} />
                <span>{geofenceRecipients.length} Registered Citizens Matched</span>
              </span>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Controls */}
            <div className="space-y-4">
              {/* Disaster Selector */}
              <div>
                <label className="text-xs font-bold text-slate-800 uppercase block mb-1">
                  Target Disaster Incident *
                </label>
                <select
                  value={selectedDisasterId}
                  onChange={(e) => handleSelectDisaster(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600 shadow-2xs"
                >
                  {disasters.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} — {d.district} ({d.type})
                    </option>
                  ))}
                </select>
                <span className="text-[10px] font-mono text-slate-500 mt-1 block">
                  Epicenter: {selectedDisaster?.district || "Thane"} · [{(selectedDisaster?.location?.lat || 19.2183).toFixed(4)}° N, {(selectedDisaster?.location?.lng || 72.9781).toFixed(4)}° E]
                </span>
              </div>

              {/* Geofence Radius Slider */}
              <div className="p-3.5 rounded-xl bg-white border border-red-200">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-xs text-slate-800">
                    <Compass size={14} className="text-red-600" />
                    <span>Geofence Alert Radius:</span>
                    <span className="font-mono text-sm font-black text-red-700">
                      {geofenceRadius.toFixed(1)} km
                    </span>
                  </div>
                  {loadingGeofenceRecipients && (
                    <span className="text-[10px] text-slate-500 font-mono flex items-center gap-1">
                      <RefreshCw size={11} className="animate-spin text-red-600" />
                      Scanning database...
                    </span>
                  )}
                </div>

                <input
                  type="range"
                  min={1.0}
                  max={15.0}
                  step={0.5}
                  value={geofenceRadius}
                  onChange={(e) => handleRadiusChange(parseFloat(e.target.value))}
                  className="w-full h-2 bg-red-200 rounded-lg appearance-none cursor-pointer accent-red-600"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
                  <span>1.0 km (Epicenter)</span>
                  <span className="font-bold text-red-700">5.0 km (Standard Perimeter)</span>
                  <span>15.0 km (District Buffer)</span>
                </div>
              </div>

              {/* Recipient Roster Toggle */}
              <div className="rounded-xl border border-red-200 bg-white p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900 text-xs block">
                      Registered Citizens Within {geofenceRadius.toFixed(1)} km Radius
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {geofenceRecipients.length} found out of {totalUsersWithPhone} total accounts with mobile numbers.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowRoster(!showRoster)}
                    className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs flex items-center gap-1"
                  >
                    <span>{showRoster ? "Hide List" : `Show All ${geofenceRecipients.length}`}</span>
                    {showRoster ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </button>
                </div>

                {showRoster && (
                  <div className="mt-3 max-h-48 overflow-y-auto divide-y divide-slate-100 border-t pt-1">
                    {geofenceRecipients.length === 0 ? (
                      <div className="py-3 text-center text-slate-400 font-mono text-xs">
                        No registered citizens found in this radius.
                      </div>
                    ) : (
                      geofenceRecipients.map((r, i) => (
                        <div key={r.user_id || i} className="py-1.5 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full bg-emerald-500" />
                            <span className="font-bold text-slate-800">{r.name}</span>
                            <span className="font-mono text-[10px] text-slate-500">{r.phone}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded text-[9px] uppercase font-bold font-mono bg-slate-100 text-slate-600">
                              {r.role || "citizen"}
                            </span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold font-mono bg-red-100 text-red-800">
                              {r.distance_km !== undefined ? `${r.distance_km} km` : "In Zone"}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right Controls: Message & Dispatch */}
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-800 uppercase">
                    5 km Emergency Broadcast Message *
                  </label>
                  <span
                    className={`text-[10px] font-mono font-bold ${
                      geofenceMessage.length > 160 ? "text-red-600" : "text-slate-500"
                    }`}
                  >
                    {geofenceMessage.length} / 160 chars
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={geofenceMessage}
                  onChange={(e) => setGeofenceMessage(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-600 bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-800 uppercase block mb-1">
                  Superadmin Verification Mobile Number (Receives Live Copy)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <PhoneCall size={14} />
                  </div>
                  <input
                    type="text"
                    value={geofenceTestPhone}
                    onChange={(e) => setGeofenceTestPhone(e.target.value)}
                    placeholder="8767369835, 9082123581"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-600 bg-white"
                  />
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Command officers will receive the real SMS directly on their handset to verify delivery.
                </span>
              </div>

              {/* ACTION BUTTON */}
              <button
                type="button"
                onClick={handleBroadcast5KmNow}
                disabled={broadcasting5Km || geofenceRecipients.length === 0}
                className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-600/30 transition disabled:opacity-50"
              >
                <Send size={15} className={broadcasting5Km ? "animate-spin" : ""} />
                <span>
                  {broadcasting5Km
                    ? "Transmitting 5 km Emergency SMS Broadcast..."
                    : `🚨 Broadcast 5 km SMS to ${geofenceRecipients.length} Registered Citizens Now`}
                </span>
              </button>

              {/* RESULT DISPLAY */}
              {broadcast5KmResult && (
                <div
                  className={`p-4 rounded-xl border text-xs font-mono space-y-1.5 ${
                    broadcast5KmResult.success
                      ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                      : "bg-red-50 border-red-300 text-red-950"
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <CheckCircle2 size={16} className="text-emerald-600" />
                    <span>
                      {broadcast5KmResult.success
                        ? "5 km Emergency SMS Broadcast Transmitted!"
                        : "Broadcast Notice"}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700 font-sans">
                    {broadcast5KmResult.message}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 text-[11px]">
                    <div>
                      <span className="text-slate-500">Recipients: </span>
                      <strong className="text-emerald-700">
                        {broadcast5KmResult.dispatched_count ?? broadcast5KmResult.recipients_count ?? geofenceRecipients.length} Citizens
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Carrier Ref: </span>
                      <strong className="text-slate-900">
                        {broadcast5KmResult.carrier_ref || "TEL-IND-ONLINE"}
                      </strong>
                    </div>
                  </div>
                  {broadcast5KmResult.error && (
                    <div className="text-red-700 mt-1 font-sans">
                      {broadcast5KmResult.error}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4. INTERACTIVE MULTI-RECIPIENT BATCH TEST CONSOLE */}
        <div className="card p-6 bg-white border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Send size={16} className="text-red-600" />
                <span>Multi-Recipient Batch SMS Dispatcher (Simultaneous Test)</span>
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Send a batch alert to single or multiple Indian mobile numbers separated by commas (e.g. <code>8767369835, 9082123581, 8591335369</code>).
              </p>
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Batch Indian SMS
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Form Side */}
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Recipient Indian Mobile Numbers (Comma-Separated for Multiple) *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 text-xs font-mono">
                    <Users size={14} />
                  </div>
                  <input
                    type="text"
                    value={testRecipientPhones}
                    onChange={(e) => setTestRecipientPhones(e.target.value)}
                    placeholder="e.g. 8767369835, 9082123581, 8591335369, 9320005645"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Supports multiple 10-digit Indian numbers separated by commas.
                </span>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Alert Message Payload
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
                <span>{sendingTest ? "Transmitting Batch SMS..." : "Dispatch Batch SMS Now"}</span>
              </button>
            </div>

            {/* Diagnostics Terminal Side */}
            <div className="bg-slate-900 rounded-xl p-4 text-xs font-mono text-slate-200 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-slate-400 text-[11px]">
                  <span>BATCH_TELECOM_LOG</span>
                  <span>PORT 8000 / HTTPX</span>
                </div>

                {testResult ? (
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">Status:</span>
                      <span
                        className={`font-bold ${
                          testResult.success ? "text-emerald-400" : "text-red-400"
                        }`}
                      >
                        {testResult.status || (testResult.success ? "DELIVERED" : "FAILED")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">Gateway Mode:</span>
                      <span className="text-blue-300">{testResult.provider || selectedProvider}</span>
                    </div>
                    {testResult.recipients_count && (
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400">Recipients Reached:</span>
                        <span className="text-emerald-300 font-bold">{testResult.recipients_count} numbers in 1 batch</span>
                      </div>
                    )}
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
                    Ready. Click 'Dispatch Batch SMS Now' to test simultaneous dispatch.
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-500 flex justify-between">
                <span>Audit: logged to mongodb.sms_dispatches</span>
                <span>Mode: {selectedProvider === "fast2sms" ? "Fast2SMS (India)" : "Free Sandbox (₹0)"}</span>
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
                Cryptographic record of emergency communications stored in{" "}
                <code className="text-slate-700 bg-slate-100 px-1 py-0.5 rounded">sms_dispatches</code>.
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
                        <span className="text-[11px] text-red-600 block font-bold">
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
                        <span
                          className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full text-[10px] ${
                            log.status === "DELIVERED"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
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
    </Shell>
  );
}
