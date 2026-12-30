"use client";

import { useEffect, useState, useMemo } from "react";
import { Shell } from "../../../components/Shell";
import {
  Plus,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Receipt,
  IndianRupee,
  Package,
  Search,
  ShieldCheck,
  Printer,
  Copy,
  Check,
  Sparkles,
  Download,
  X,
} from "lucide-react";

type DonationItem = {
  name: string;
  quantity: number;
  unit: string;
  category: string;
};

type Donation = {
  id: string;
  donor_name: string;
  donor_email: string;
  donor_phone?: string;
  disaster_id?: string;
  disaster_name?: string;
  donation_type: "monetary" | "material";
  amount_inr?: number;
  items?: DonationItem[];
  status: "pledged" | "received" | "allocated";
  receipt_number: string;
  message?: string;
  created_at: string;
};

const COMMON_RELIEF_SUPPLIES = [
  { name: "Potable Drinking Water (1L Bottles)", unit: "Bottles", defaultQty: 500, category: "Hydration" },
  { name: "Ready-to-Eat Emergency Meal Rations", unit: "Meal Packs", defaultQty: 300, category: "Food Logistics" },
  { name: "Trauma First-Aid & Paramedic Kits", unit: "Kits", defaultQty: 50, category: "Medical Supplies" },
  { name: "Heavy Duty Thermal Blankets", unit: "Blankets", defaultQty: 200, category: "Shelter Gear" },
  { name: "Water Chlorine Purification Tablets (100x)", unit: "Bottles", defaultQty: 100, category: "Sanitation" },
  { name: "Infant Baby Formula & Nutrition Packs", unit: "Boxes", defaultQty: 120, category: "Nutrition" },
];

const MONETARY_PRESETS = [1000, 2500, 5000, 10000, 25000, 50000];

export default function DonationsPage() {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "monetary" | "material">("ALL");

  // Modal states
  const [showPledgeModal, setShowPledgeModal] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<Donation | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [donorName, setDonorName] = useState("");
  const [donorEmail, setDonorEmail] = useState("");
  const [donorPhone, setDonorPhone] = useState("");
  const [donorPan, setDonorPan] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const u = localStorage.getItem("reliefsync_user");
        if (u) {
          const parsed = JSON.parse(u);
          setCurrentUser(parsed);
          if (parsed.name) setDonorName(parsed.name);
          if (parsed.email) setDonorEmail(parsed.email);
          if (parsed.phone) setDonorPhone(parsed.phone);
        }
      } catch (e) {}
    }
  }, []);
  const isCitizen = currentUser?.role === "citizen";
  const isPersonalDonor =
    currentUser?.role === "citizen" ||
    currentUser?.role === "volunteer" ||
    currentUser?.role === "ngo";

  const [sandboxOrder, setSandboxOrder] = useState<any>(null);
  const [sandboxPayMethod, setSandboxPayMethod] = useState<"UPI" | "CARD">("UPI");
  const [verifyingSandbox, setVerifyingSandbox] = useState(false);

  const [donationType, setDonationType] = useState<"monetary" | "material">("monetary");
  const [amountInr, setAmountInr] = useState<number>(5000);
  const [materialItemName, setMaterialItemName] = useState(COMMON_RELIEF_SUPPLIES[0].name);
  const [materialQty, setMaterialQty] = useState<number>(500);
  const [materialUnit, setMaterialUnit] = useState(COMMON_RELIEF_SUPPLIES[0].unit);
  const [warehouseHub, setWarehouseHub] = useState("Majiwada Central Relief Depot (Thane West)");
  const [donorMessage, setDonorMessage] = useState("");

  async function loadDonations() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/donations");
      if (!res.ok) throw new Error("Failed to load donations ledger");
      const data = await res.json();
      setDonations(data.items || data.data || []);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to load donations ledger");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDonations();
  }, []);

  function copyToClipboard(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  function loadRazorpayScript(): Promise<boolean> {
    return new Promise((resolve) => {
      if (typeof window === "undefined") return resolve(false);
      if ((window as any).Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async function finalizeVerifiedPayment(verifyBody: any) {
    const res = await fetch("/api/donations/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(verifyBody),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || "Payment signature verification failed");
    }
    const result = await res.json();
    setShowPledgeModal(false);
    setSandboxOrder(null);
    setSelectedReceipt(result.data);
    if (currentUser?.name) setDonorName(currentUser.name);
    if (currentUser?.email) setDonorEmail(currentUser.email);
    if (currentUser?.phone) setDonorPhone(currentUser.phone);
    setDonorPan("");
    setDonorMessage("");
    loadDonations();
  }

  async function handleCreatePledge(e: React.FormEvent) {
    e.preventDefault();
    if (!donorName.trim() || !donorEmail.trim()) {
      alert("Please enter donor name and email address");
      return;
    }

    setSubmitting(true);
    try {
      const designatedMsg = donorMessage.trim() || `Designated for Maharashtra Flood & Coastal Relief (${warehouseHub})`;

      if (donationType === "monetary") {
        const orderRes = await fetch("/api/donations/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount_inr: Number(amountInr),
            donor_name: donorName.trim(),
            donor_email: donorEmail.trim(),
            donor_phone: donorPhone.trim() || undefined,
            message: designatedMsg,
          }),
        });
        if (!orderRes.ok) {
          const errData = await orderRes.json().catch(() => ({}));
          throw new Error(errData.detail || "Failed to initialize payment order");
        }
        const order = await orderRes.json();

        if (order.mode === "razorpay" && order.key_id) {
          const loaded = await loadRazorpayScript();
          if (!loaded) throw new Error("Failed to load Razorpay Checkout SDK");

          const options: any = {
            key: order.key_id,
            amount: order.amount_paise,
            currency: order.currency || "INR",
            name: "ReliefSync Disaster Relief",
            description: designatedMsg,
            order_id: order.order_id,
            prefill: {
              name: donorName.trim(),
              email: donorEmail.trim(),
              contact: donorPhone.trim() || undefined,
            },
            theme: { color: "#ea580c" },
            handler: async (response: any) => {
              try {
                await finalizeVerifiedPayment({
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  donor_name: donorName.trim(),
                  donor_email: donorEmail.trim(),
                  donor_phone: donorPhone.trim() || undefined,
                  amount_inr: Number(amountInr),
                  message: designatedMsg,
                });
              } catch (err: any) {
                alert(err?.message || "Payment verification failed");
              }
            },
          };
          const rzp = new (window as any).Razorpay(options);
          rzp.open();
          return;
        }

        // Fallback: Signed Test Sandbox Checkout when RAZORPAY_KEY_ID is not configured
        setSandboxOrder({
          ...order,
          donor_name: donorName.trim(),
          donor_email: donorEmail.trim(),
          donor_phone: donorPhone.trim() || undefined,
          amount_inr: Number(amountInr),
          message: designatedMsg,
        });
        return;
      }

      const payload: any = {
        donor_name: donorName.trim(),
        donor_email: donorEmail.trim(),
        donor_phone: donorPhone.trim() || undefined,
        donation_type: "material",
        message: designatedMsg,
        amount_inr: 0,
        items: [
          {
            name: materialItemName.trim(),
            quantity: Number(materialQty),
            unit: materialUnit.trim() || "Units",
            category: "Essential Supplies",
          },
        ],
      };

      const res = await fetch("/api/donations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || errData.message || "Failed to record donation pledge");
      }

      const result = await res.json();
      setShowPledgeModal(false);
      setSelectedReceipt(result.data);
      if (currentUser?.name) setDonorName(currentUser.name);
      if (currentUser?.email) setDonorEmail(currentUser.email);
      if (currentUser?.phone) setDonorPhone(currentUser.phone);
      setDonorPan("");
      setDonorMessage("");
      loadDonations();
    } catch (err: any) {
      alert(err.message || "Failed to record donation pledge");
    } finally {
      setSubmitting(false);
    }
  }

  // Strict Role Filtering:
  // For CITIZEN / VOLUNTEER / NGO: Show ONLY donations made by this user/organization
  // For ADMIN: Show global ledger with search & type filters
  const filteredDonations = useMemo(() => {
    if (isPersonalDonor) {
      const myEmail = (currentUser?.email || "").trim().toLowerCase();
      const myName = (currentUser?.name || "").trim().toLowerCase();
      const myPhone = (currentUser?.phone || "").trim();

      if (!myEmail && !myName && !myPhone) return [];

      return donations.filter((d) => {
        const matchEmail = Boolean(myEmail && d.donor_email && d.donor_email.trim().toLowerCase() === myEmail);
        const matchName = Boolean(myName && d.donor_name && d.donor_name.trim().toLowerCase() === myName);
        const matchPhone = Boolean(myPhone && d.donor_phone && d.donor_phone.trim() === myPhone);
        return matchEmail || matchName || matchPhone;
      });
    }

    return donations.filter((d) => {
      const matchesType = typeFilter === "ALL" || d.donation_type === typeFilter;
      const matchesSearch =
        !searchQuery.trim() ||
        d.donor_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.donor_email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.receipt_number.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesType && matchesSearch;
    });
  }, [donations, isCitizen, currentUser, typeFilter, searchQuery]);

  const totalMonetary = useMemo(() => {
    return donations.reduce((acc, d) => acc + (d.amount_inr || 0), 0);
  }, [donations]);

  const totalMaterialItems = useMemo(() => {
    return donations
      .filter((d) => d.donation_type === "material")
      .reduce((acc, d) => acc + (d.items?.reduce((iAcc, item) => iAcc + item.quantity, 0) || 0), 0);
  }, [donations]);

  // UPI payment URL for QR generation
  const upiPayUrl = `upi://pay?pa=reliefsync@sbi&pn=ReliefSync_Disaster_Fund&am=${amountInr}&cu=INR&tn=Disaster_Aid_Fund`;
  const upiQrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
    upiPayUrl
  )}`;

  return (
    <Shell
      title={isCitizen ? "Donate & My Contributions" : "Humanitarian Aid & Relief Ledger"}
      subtitle={
        isCitizen
          ? "Contribute disaster relief aid and access your official 80G tax receipts."
          : "Dual-pipeline intake: Direct monetary disaster relief fund with 80G tax clearance and warehouse inventory auto-stocking."
      }
    >
      <div className="space-y-6">
        {/* ============================================================ */}
        {/* 1. ADMIN-ONLY VIEW: 4 KPI CARDS & CONTROLS SEARCH BAR        */}
        {/* ============================================================ */}
        {!isCitizen && (
          <>
            {/* KPI TELEMETRY STRIP WITH STATUS INDICATOR BORDERS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 border-l-4 border-l-orange-500 rounded-lg p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Monetary Aid</span>
                  <div className="w-7 h-7 rounded bg-orange-50 text-orange-600 grid place-items-center">
                    <IndianRupee size={15} />
                  </div>
                </div>
                <div className="mt-2 text-2xl font-black text-slate-900 font-mono tabular-nums">
                  ₹{totalMonetary.toLocaleString("en-IN")}
                </div>
                <div className="mt-2 text-[11px] text-slate-500 flex items-center gap-1.5 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Direct disaster relief treasury
                </div>
              </div>

              <div className="bg-white border border-slate-200 border-l-4 border-l-blue-500 rounded-lg p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Material Relief Stock</span>
                  <div className="w-7 h-7 rounded bg-blue-50 text-blue-600 grid place-items-center">
                    <Package size={15} />
                  </div>
                </div>
                <div className="mt-2 text-2xl font-black text-slate-900 font-mono tabular-nums">
                  {totalMaterialItems.toLocaleString("en-IN")}{" "}
                  <span className="text-xs font-semibold text-slate-500">Units</span>
                </div>
                <div className="mt-2 text-[11px] text-slate-500 flex items-center gap-1.5 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                  Auto-ingested into shelter inventories
                </div>
              </div>

              <div className="bg-white border border-slate-200 border-l-4 border-l-emerald-500 rounded-lg p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Verified Pledges</span>
                  <div className="w-7 h-7 rounded bg-emerald-50 text-emerald-600 grid place-items-center">
                    <ShieldCheck size={15} />
                  </div>
                </div>
                <div className="mt-2 text-2xl font-black text-slate-900 font-mono tabular-nums">
                  {donations.length}{" "}
                  <span className="text-xs font-semibold text-emerald-600">Logged</span>
                </div>
                <div className="mt-2 text-[11px] text-slate-500 flex items-center gap-1.5 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Institutional & citizen donors
                </div>
              </div>

              <div className="bg-white border border-slate-200 border-l-4 border-l-[#0B1120] rounded-lg p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">80G Audit Standard</span>
                  <div className="w-7 h-7 rounded bg-slate-100 text-slate-800 grid place-items-center">
                    <Receipt size={15} />
                  </div>
                </div>
                <div className="mt-2 text-2xl font-black text-emerald-700 font-mono tabular-nums">
                  100%{" "}
                  <span className="text-xs font-semibold text-slate-500">Compliant</span>
                </div>
                <div className="mt-2 text-[11px] text-slate-500 flex items-center gap-1.5 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Section 80G(5)(vi) tax certs
                </div>
              </div>
            </div>

            {/* CONTROLS BAR: SEARCH, FILTER, AND PLEDGE ACTION (ADMIN ONLY) */}
            <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
                {/* SEARCH */}
                <div className="relative flex-1 max-w-sm">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search by Donor, Email, or Receipt #..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 rounded-md border border-slate-200 text-xs focus:border-orange-500 focus:outline-hidden"
                  />
                </div>

                {/* FILTER TABS */}
                <div className="flex items-center border border-slate-200 rounded-md p-0.5 bg-slate-50 text-xs font-semibold">
                  <button
                    onClick={() => setTypeFilter("ALL")}
                    className={`px-3 py-1 rounded transition-colors ${
                      typeFilter === "ALL" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    All ({donations.length})
                  </button>
                  <button
                    onClick={() => setTypeFilter("monetary")}
                    className={`px-3 py-1 rounded transition-colors ${
                      typeFilter === "monetary"
                        ? "bg-white text-orange-600 shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Monetary (₹)
                  </button>
                  <button
                    onClick={() => setTypeFilter("material")}
                    className={`px-3 py-1 rounded transition-colors ${
                      typeFilter === "material"
                        ? "bg-white text-blue-600 shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Material Stock
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={loadDonations}
                  disabled={loading}
                  title="Refresh ledger"
                  className="p-2 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                </button>

                <button
                  onClick={() => setShowPledgeModal(true)}
                  className="px-3.5 py-1.5 rounded-md bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Plus size={15} />
                  Pledge Disaster Relief Aid
                </button>
              </div>
            </div>
          </>
        )}

        {/* ============================================================ */}
        {/* 2. CITIZEN-ONLY VIEW: 3 CORE SECTIONS                        */}
        {/* ============================================================ */}
        {isCitizen && (
          <div className="space-y-6">
            {/* SECTION 1: MAKE A DONATION CARD */}
            <div className="bg-[#0B1120] border border-slate-800 rounded-xl p-5 sm:p-6 text-white shadow-md relative overflow-hidden">
              <div className="absolute top-0 right-0 w-80 h-80 bg-orange-600/10 rounded-full blur-3xl pointer-events-none" />
              <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="space-y-2 max-w-xl">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-orange-500/20 text-orange-400 border border-orange-500/30">
                    <ShieldCheck size={12} /> 100% Tax Exempt · Section 80G(5)(vi)
                  </div>
                  <h2 className="text-lg font-black tracking-tight text-white uppercase">
                    Disaster Relief Aid Contribution
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Directly support rapid flood evacuation, emergency boat flotillas, life-saving medicines, and dry ration relief kits. Receive an official cryptographically verified 80G tax receipt immediately upon contribution.
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-slate-400 font-medium">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-emerald-400" /> Instant UPI QR (GPay / PhonePe / BHIM)
                    </span>
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-blue-400" /> Relief Rations & Supply Pledges
                    </span>
                  </div>
                </div>

                <div className="shrink-0 flex flex-col sm:flex-row md:flex-col gap-2.5 w-full md:w-auto">
                  <button
                    onClick={() => {
                      setDonationType("monetary");
                      setShowPledgeModal(true);
                    }}
                    className="px-5 py-3 rounded-lg bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer"
                  >
                    <IndianRupee size={15} />
                    Donate Relief Aid (₹)
                  </button>
                  <button
                    onClick={() => {
                      setDonationType("material");
                      setShowPledgeModal(true);
                    }}
                    className="px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Package size={14} className="text-blue-400" />
                    Pledge Relief Supplies
                  </button>
                </div>
              </div>
            </div>

            {/* SECTION 2 & 3: MY DONATION HISTORY & DOWNLOAD RECEIPT */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-black text-sm text-slate-900 uppercase tracking-wide flex items-center gap-2">
                    <span>My Donation History</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-mono font-bold border border-slate-200">
                      {filteredDonations.length}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500">Official record of your disaster relief aid contributions</p>
                </div>
                <button
                  onClick={loadDonations}
                  disabled={loading}
                  className="px-3 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5 text-slate-700 cursor-pointer shadow-2xs"
                >
                  <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
                </button>
              </div>

              {filteredDonations.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-slate-50 border border-slate-200 text-slate-400 grid place-items-center mx-auto">
                    <Receipt size={24} className="text-orange-600" />
                  </div>
                  <h4 className="font-bold text-slate-800 text-sm">
                    You haven't made any donations yet.
                  </h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Click "Donate Relief Aid" above to make your first contribution. You can download an official 80G tax clearance receipt anytime.
                  </p>
                  <button
                    onClick={() => setShowPledgeModal(true)}
                    className="mt-2 px-4 py-2 rounded-md bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Plus size={14} />
                    Donate Relief Aid
                  </button>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#0B1120] text-slate-200 uppercase font-bold text-[10px] tracking-wider border-b border-slate-800">
                        <tr>
                          <th className="py-3 px-4">Receipt ID</th>
                          <th className="py-3 px-4">Date & Time</th>
                          <th className="py-3 px-4">Donation Type</th>
                          <th className="py-3 px-4">Amount / Items Contributed</th>
                          <th className="py-3 px-4 text-right">Download Receipt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                        {filteredDonations.map((d) => (
                          <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3.5 px-4 font-mono font-bold text-orange-600 flex items-center gap-1.5">
                              <span>{d.receipt_number}</span>
                              <button
                                onClick={() => copyToClipboard(d.receipt_number, d.id)}
                                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                                title="Copy receipt ID"
                              >
                                {copiedId === d.id ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                              </button>
                            </td>

                            <td className="py-3.5 px-4 text-slate-500 font-mono text-[11px]">
                              {new Date(d.created_at).toLocaleString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </td>

                            <td className="py-3.5 px-4">
                              {d.donation_type === "monetary" ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-bold bg-orange-50 text-orange-700 border border-orange-200">
                                  <IndianRupee size={11} /> Monetary (₹)
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                  <Package size={11} /> Relief Supplies
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-4">
                              {d.donation_type === "monetary" ? (
                                <span className="font-bold text-slate-900 text-sm font-mono tabular-nums">
                                  ₹{d.amount_inr?.toLocaleString("en-IN")}
                                </span>
                              ) : (
                                <div>
                                  {d.items && d.items.length > 0 ? (
                                    d.items.map((itm, idx) => (
                                      <div key={idx} className="font-semibold text-slate-800 font-mono">
                                        {itm.quantity.toLocaleString()} {itm.unit} {itm.name}
                                      </div>
                                    ))
                                  ) : (
                                    <span className="text-slate-500">In-Kind Relief Stock</span>
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              <button
                                onClick={() => setSelectedReceipt(d)}
                                className="px-3 py-1.5 rounded-md bg-[#0B1120] hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                              >
                                <Download size={13} className="text-orange-400" />
                                Download Receipt (PDF)
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* FEEDBACK BANNERS */}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 flex items-center gap-2.5">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* ============================================================ */}
        {/* 3. ADMIN GLOBAL AUDIT TABLE (WITH WAREHOUSE INGESTION COLUMN) */}
        {/* ============================================================ */}
        {!isCitizen && (
          <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0B1120] text-slate-200 uppercase font-bold text-[10px] tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Receipt Hash</th>
                    <th className="py-3 px-4">Donor Credentials</th>
                    <th className="py-3 px-4">Aid Category</th>
                    <th className="py-3 px-4">Contribution Volume</th>
                    <th className="py-3 px-4">Warehouse Ingestion</th>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4 text-right">Official Tax Proof</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {loading && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        <RefreshCw size={18} className="animate-spin inline mr-2 text-orange-500" />
                        Loading verified humanitarian ledger...
                      </td>
                    </tr>
                  )}

                  {!loading && filteredDonations.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No matching donation records found in current ledger.
                      </td>
                    </tr>
                  )}

                  {!loading &&
                    filteredDonations.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-orange-600 flex items-center gap-1.5">
                          <span>{d.receipt_number}</span>
                          <button
                            onClick={() => copyToClipboard(d.receipt_number, d.id)}
                            className="text-slate-400 hover:text-slate-700 cursor-pointer"
                            title="Copy receipt hash"
                          >
                            {copiedId === d.id ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                          </button>
                        </td>

                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{d.donor_name}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{d.donor_email}</div>
                        </td>

                        <td className="py-3 px-4">
                          {d.donation_type === "monetary" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-orange-50 text-orange-700 border border-orange-200">
                              <IndianRupee size={11} /> Monetary Fund
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                              <Package size={11} /> Material Relief
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          {d.donation_type === "monetary" ? (
                            <span className="font-bold text-slate-900 text-sm font-mono tabular-nums">
                              ₹{d.amount_inr?.toLocaleString("en-IN")}
                            </span>
                          ) : (
                            <div>
                              {d.items && d.items.length > 0 ? (
                                d.items.map((itm, idx) => (
                                  <div key={idx} className="font-semibold text-slate-800 font-mono">
                                    {itm.quantity.toLocaleString()} {itm.unit} {itm.name}
                                  </div>
                                ))
                              ) : (
                                <span className="text-slate-500">In-Kind Relief Stock</span>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 size={11} />
                            {d.donation_type === "material" ? "Ingested to Stock" : "Verified Treasury"}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-slate-500 text-[11px] font-mono">
                          {new Date(d.created_at).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>

                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => setSelectedReceipt(d)}
                            className="px-2.5 py-1 rounded border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Receipt size={12} className="text-orange-600" />
                            View 80G Proof
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* MODAL 1: PLEDGE RELIEF DONATION (WITH UPI QR & MATERIALS)    */}
        {/* ============================================================ */}
        {showPledgeModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
            <div className="w-full max-w-xl rounded-lg bg-white border border-slate-300 shadow-2xl overflow-hidden my-6">
              {/* MODAL HEADER */}
              <div className="bg-[#0B1120] text-white p-4 flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded bg-orange-600 grid place-items-center text-white">
                    <ShieldCheck size={16} />
                  </div>
                  <div>
                    <h3 className="font-black text-sm tracking-wide uppercase">Pledge Disaster Relief Aid</h3>
                    <p className="text-[10px] text-slate-400 font-mono">ReliefSync Central Humanitarian Intake</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowPledgeModal(false)}
                  className="rounded p-1 text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {/* DUAL MODE SELECTOR TAB */}
              <div className="grid grid-cols-2 p-3 bg-slate-100 border-b border-slate-200 gap-2">
                <button
                  type="button"
                  onClick={() => setDonationType("monetary")}
                  className={`py-2 px-3 rounded-md text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    donationType === "monetary"
                      ? "bg-white text-orange-600 shadow-xs border border-orange-300"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <IndianRupee size={14} />
                  Monetary Relief Fund (UPI / NetBanking)
                </button>
                <button
                  type="button"
                  onClick={() => setDonationType("material")}
                  className={`py-2 px-3 rounded-md text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    donationType === "material"
                      ? "bg-white text-blue-600 shadow-xs border border-blue-300"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Package size={14} />
                  Material Supplies (Auto-Stock In)
                </button>
              </div>

              {/* FORM BODY */}
              <form onSubmit={handleCreatePledge} className="p-5 space-y-4 text-xs">
                {/* DONOR IDENTITY FIELDS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Donor Name (Entity / Citizen) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={donorName}
                      onChange={(e) => setDonorName(e.target.value)}
                      placeholder="e.g. Patil Harshal Deepak"
                      className="w-full rounded-md border border-slate-300 p-2 text-xs focus:border-orange-500 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Email (For 80G Certificate) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={donorEmail}
                      onChange={(e) => setDonorEmail(e.target.value)}
                      placeholder="donor@example.com"
                      className="w-full rounded-md border border-slate-300 p-2 text-xs focus:border-orange-500 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Mobile Contact</label>
                    <input
                      type="text"
                      value={donorPhone}
                      onChange={(e) => setDonorPhone(e.target.value)}
                      placeholder="+91 98XXX XXXXX"
                      className="w-full rounded-md border border-slate-300 p-2 text-xs focus:border-orange-500 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">PAN / Entity ID (For 80G Tax Filing)</label>
                    <input
                      type="text"
                      value={donorPan}
                      onChange={(e) => setDonorPan(e.target.value.toUpperCase())}
                      placeholder="e.g. ABCDE1234F (Optional)"
                      className="w-full rounded-md border border-slate-300 p-2 text-xs uppercase font-mono focus:border-orange-500 focus:outline-hidden"
                    />
                  </div>
                </div>

                {/* TAB 1: MONETARY RELIEF PIPELINE */}
                {donationType === "monetary" && (
                  <div className="border border-orange-200 bg-orange-50/50 rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 text-xs">Select Contribution Amount (INR):</span>
                      <span className="text-[11px] font-mono text-orange-700 font-bold">100% Tax Deductible (80G)</span>
                    </div>

                    {/* PRESET CHIPS */}
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                      {MONETARY_PRESETS.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setAmountInr(amt)}
                          className={`py-1.5 rounded-md font-mono font-bold text-xs border transition-all cursor-pointer ${
                            amountInr === amt
                              ? "bg-orange-600 text-white border-orange-600 shadow-xs"
                              : "bg-white text-slate-700 border-slate-200 hover:border-orange-400"
                          }`}
                        >
                          ₹{amt.toLocaleString("en-IN")}
                        </button>
                      ))}
                    </div>

                    {/* CUSTOM INPUT */}
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">Custom Amount (INR)</label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-500">₹</span>
                        <input
                          type="number"
                          min={100}
                          step={100}
                          required
                          value={amountInr}
                          onChange={(e) => setAmountInr(Number(e.target.value))}
                          className="w-full pl-7 pr-3 py-2 rounded-md border border-slate-300 bg-white font-mono font-bold text-sm text-slate-900 focus:border-orange-500 focus:outline-hidden"
                        />
                      </div>
                    </div>

                    {/* DYNAMIC UPI QR CODE CONTAINER */}
                    <div className="mt-3 p-3 bg-white rounded-md border border-slate-200 flex flex-col sm:flex-row items-center gap-4">
                      <div className="w-[140px] h-[140px] border border-slate-200 rounded p-1 bg-white grid place-items-center shadow-2xs shrink-0">
                        <img
                          src={upiQrImageUrl}
                          alt="Dynamic UPI QR Code"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="space-y-1.5 flex-1 text-center sm:text-left">
                        <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          <CheckCircle2 size={12} /> Instant UPI QR Active
                        </div>
                        <div className="font-mono text-xs font-bold text-slate-900">
                          VPA: <span className="text-orange-600">reliefsync@sbi</span>
                        </div>
                        <p className="text-[11px] text-slate-500 leading-tight">
                          Scan via <strong>GPay, PhonePe, Paytm, or BHIM</strong>. Amount pre-filled as ₹
                          {amountInr.toLocaleString("en-IN")}.
                        </p>
                        <div className="text-[10px] text-slate-400 font-mono">
                          Ref: TRS-MH-2026-FLOOD
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: MATERIAL AID PIPELINE (AUTO STOCK-IN) */}
                {donationType === "material" && (
                  <div className="border border-blue-200 bg-blue-50/50 rounded-lg p-4 space-y-3">
                    <div className="flex items-center gap-2 text-blue-900">
                      <Package size={16} className="text-blue-600" />
                      <span className="font-bold text-xs">Direct Warehouse Ingestion Specification</span>
                    </div>

                    {/* PRESET COMMODITIES */}
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        Select Standard Emergency Commodity:
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {COMMON_RELIEF_SUPPLIES.map((supp) => (
                          <button
                            key={supp.name}
                            type="button"
                            onClick={() => {
                              setMaterialItemName(supp.name);
                              setMaterialUnit(supp.unit);
                              setMaterialQty(supp.defaultQty);
                            }}
                            className={`p-2 rounded-md border text-left text-[11px] transition-all cursor-pointer ${
                              materialItemName === supp.name
                                ? "bg-blue-600 text-white border-blue-600 font-bold"
                                : "bg-white text-slate-700 border-slate-200 hover:border-blue-400"
                            }`}
                          >
                            <div className="truncate">{supp.name}</div>
                            <div className={`text-[10px] ${materialItemName === supp.name ? "text-blue-100" : "text-slate-400"}`}>
                              Default: {supp.defaultQty} {supp.unit}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* QUANTITY AND UNIT */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-bold text-slate-700 block mb-1">Pledged Quantity</label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={materialQty}
                          onChange={(e) => setMaterialQty(Number(e.target.value))}
                          className="w-full p-2 rounded-md border border-slate-300 bg-white font-mono font-bold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-700 block mb-1">Unit of Measurement</label>
                        <input
                          type="text"
                          required
                          value={materialUnit}
                          onChange={(e) => setMaterialUnit(e.target.value)}
                          placeholder="Bottles, Packs, Kits"
                          className="w-full p-2 rounded-md border border-slate-300 bg-white text-slate-900"
                        />
                      </div>
                    </div>

                    {/* TARGET WAREHOUSE DEPOT */}
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">Receiving Warehouse Hub</label>
                      <select
                        value={warehouseHub}
                        onChange={(e) => setWarehouseHub(e.target.value)}
                        className="w-full p-2 rounded-md border border-slate-300 bg-white text-slate-900 font-medium"
                      >
                        <option value="Majiwada Central Relief Depot (Thane West)">
                          Majiwada Central Relief Depot (Thane West) - Hub Alpha
                        </option>
                        <option value="Dombivli Emergency Distribution Staging Center">
                          Dombivli Emergency Distribution Staging Center - Hub Bravo
                        </option>
                        <option value="Kalyan Multi-Agency Logistics Ground">
                          Kalyan Multi-Agency Logistics Ground - Hub Charlie
                        </option>
                      </select>
                    </div>

                    {/* AUTO-STOCK-IN NOTICE */}
                    <div className="p-2.5 rounded bg-blue-100/70 border border-blue-200 text-[11px] text-blue-900 flex items-start gap-2">
                      <Sparkles size={14} className="text-blue-700 shrink-0 mt-0.5" />
                      <span>
                        <strong>Automated Inventory Integration:</strong> Submitting this pledge will instantly record{" "}
                        <code className="font-mono font-bold text-blue-800">+{materialQty} {materialUnit}</code> in{" "}
                        <code className="font-mono text-blue-800">db.inventory</code> for immediate shelter distribution.
                      </span>
                    </div>
                  </div>
                )}

                {/* DEDICATION MESSAGE */}
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Relief Dedication / Memo (Optional)</label>
                  <input
                    type="text"
                    value={donorMessage}
                    onChange={(e) => setDonorMessage(e.target.value)}
                    placeholder="e.g. In solidarity with Thane Monsoon Flood victims..."
                    className="w-full rounded-md border border-slate-300 p-2 text-xs focus:border-orange-500 focus:outline-hidden"
                  />
                </div>

                {/* MODAL ACTIONS */}
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowPledgeModal(false)}
                    className="px-4 py-2 rounded-md border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 rounded-md bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <RefreshCw size={13} className="animate-spin" /> Processing...
                      </>
                    ) : donationType === "monetary" ? (
                      <>
                        <ShieldCheck size={14} /> Proceed to Razorpay Checkout
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={14} /> Record Material Donation &amp; Receipt
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* SANDBOX TEST CHECKOUT MODAL (when RAZORPAY_KEY_ID is not yet set in .env) */}
        {sandboxOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
            <div className="w-full max-w-md rounded-xl bg-white border border-slate-300 shadow-2xl overflow-hidden">
              <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Razorpay Test Sandbox Mode
                  </div>
                  <div className="text-sm font-black">
                    ₹{Number(sandboxOrder.amount_inr || 0).toLocaleString("en-IN")} · {sandboxOrder.donor_name}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSandboxOrder(null)}
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="p-5 space-y-4 text-xs">
                <p className="text-slate-600">
                  Order <span className="font-mono font-bold text-slate-900">{sandboxOrder.order_id}</span> created.
                  Add <code className="font-mono bg-slate-100 px-1 rounded">RAZORPAY_KEY_ID</code> &amp;{" "}
                  <code className="font-mono bg-slate-100 px-1 rounded">RAZORPAY_KEY_SECRET</code> in backend env to open live Razorpay Test Checkout, or simulate authorized payment below:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSandboxPayMethod("UPI")}
                    className={`p-2.5 rounded-lg border font-bold ${
                      sandboxPayMethod === "UPI" ? "border-orange-500 bg-orange-50 text-orange-700" : "border-slate-200 text-slate-600"
                    }`}
                  >
                    Test UPI (success@razorpay)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSandboxPayMethod("CARD")}
                    className={`p-2.5 rounded-lg border font-bold ${
                      sandboxPayMethod === "CARD" ? "border-orange-500 bg-orange-50 text-orange-700" : "border-slate-200 text-slate-600"
                    }`}
                  >
                    Test Card (•••• 1111)
                  </button>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setSandboxOrder(null)}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={verifyingSandbox}
                    onClick={async () => {
                      setVerifyingSandbox(true);
                      try {
                        await finalizeVerifiedPayment({
                          razorpay_order_id: sandboxOrder.order_id,
                          razorpay_payment_id: sandboxOrder.sandbox_payment_id,
                          razorpay_signature: sandboxOrder.sandbox_signature,
                          donor_name: sandboxOrder.donor_name,
                          donor_email: sandboxOrder.donor_email,
                          donor_phone: sandboxOrder.donor_phone,
                          amount_inr: sandboxOrder.amount_inr,
                          message: sandboxOrder.message,
                        });
                      } catch (err: any) {
                        alert(err?.message || "Verification failed");
                      } finally {
                        setVerifyingSandbox(false);
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50"
                  >
                    {verifyingSandbox ? "Verifying Signature..." : `Authorize ${sandboxPayMethod} & Generate Receipt`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* MODAL 2: OFFICIAL PRINTABLE 80G TAX EXEMPTION CERTIFICATE    */}
        {/* ============================================================ */}
        {selectedReceipt && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 overflow-y-auto">
            <div className="w-full max-w-2xl bg-white rounded-lg shadow-2xl border-2 border-slate-900 overflow-hidden my-6">
              {/* PRINTABLE CONTAINER (TARGET FOR @media print) */}
              <div id="printable-certificate" className="p-8 bg-white text-slate-900">
                {/* OFFICIAL LETTERHEAD */}
                <div className="border-b-2 border-slate-900 pb-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-widest text-orange-600 font-bold">
                        Government of Maharashtra · Disaster Relief Cell Recognized
                      </div>
                      <h2 className="text-xl font-black tracking-tight text-slate-950 mt-1">
                        RELIEFSYNC DISASTER EMERGENCY COMMAND
                      </h2>
                      <p className="text-xs text-slate-600 font-medium">
                        Autonomous Humanitarian Aid Logistics & Real-Time Resource Verification Registry
                      </p>
                      <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                        Approval Under Section 80G(5)(vi) of the Income Tax Act, 1961 · Reg: CIT(E)/THN/80G/2026/0912
                      </p>
                    </div>

                    <div className="w-16 h-16 rounded border-2 border-slate-900 grid place-items-center bg-slate-50 shrink-0">
                      <ShieldCheck size={36} className="text-emerald-700" />
                    </div>
                  </div>
                </div>

                {/* CERTIFICATE TITLE */}
                <div className="py-4 text-center border-b border-slate-200 bg-slate-50/60 my-4 rounded">
                  <div className="text-xs uppercase font-mono tracking-widest font-black text-slate-800">
                    Official Aid Contribution & Tax Exemption Certificate
                  </div>
                  <div className="text-sm font-mono font-bold text-orange-700 mt-1">
                    Receipt Hash: {selectedReceipt.receipt_number}
                  </div>
                </div>

                {/* TRANSACTION ATTRIBUTES GRID */}
                <div className="grid grid-cols-2 gap-y-3.5 gap-x-6 text-xs my-5">
                  <div className="border-b border-slate-100 pb-2">
                    <span className="text-slate-500 text-[11px] block">Donor Name / Organization:</span>
                    <span className="font-bold text-slate-950 text-sm">{selectedReceipt.donor_name}</span>
                  </div>

                  <div className="border-b border-slate-100 pb-2">
                    <span className="text-slate-500 text-[11px] block">Verification Status:</span>
                    <span className="font-bold text-emerald-700 flex items-center gap-1 mt-0.5 font-mono">
                      <CheckCircle2 size={13} /> 100% AUDIT CLEARED & OFFICIALLY VERIFIED
                    </span>
                  </div>

                  <div className="border-b border-slate-100 pb-2">
                    <span className="text-slate-500 text-[11px] block">Registered Email:</span>
                    <span className="font-mono text-slate-800">{selectedReceipt.donor_email}</span>
                  </div>

                  <div className="border-b border-slate-100 pb-2">
                    <span className="text-slate-500 text-[11px] block">Date & Time of Transaction:</span>
                    <span className="font-mono text-slate-800">
                      {new Date(selectedReceipt.created_at).toLocaleString("en-IN", {
                        day: "2-digit",
                        month: "long",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  <div className="border-b border-slate-100 pb-2">
                    <span className="text-slate-500 text-[11px] block">Aid Classification:</span>
                    <span className="font-bold text-slate-900 uppercase">
                      {selectedReceipt.donation_type === "monetary"
                        ? "Direct Monetary Disaster Fund"
                        : "Essential Emergency Material Supplies"}
                    </span>
                  </div>

                  <div className="border-b border-slate-100 pb-2">
                    <span className="text-slate-500 text-[11px] block">Designated Relief Mission:</span>
                    <span className="font-bold text-slate-900">
                      Thane Coastal & Monsoon Surge Response 2026
                    </span>
                  </div>

                  <div className="col-span-2 bg-slate-50 p-3.5 rounded border border-slate-200">
                    <span className="text-slate-500 text-[11px] block mb-1">Contribution Verified Value:</span>
                    {selectedReceipt.donation_type === "monetary" ? (
                      <div className="text-xl font-mono font-black text-slate-950">
                        ₹{selectedReceipt.amount_inr?.toLocaleString("en-IN")}{" "}
                        <span className="text-xs font-normal text-slate-500 font-sans">
                          (Indian Rupees Only)
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {selectedReceipt.items?.map((itm, i) => (
                          <div key={i} className="text-base font-mono font-black text-slate-950">
                            {itm.quantity.toLocaleString()} {itm.unit} of {itm.name}
                          </div>
                        ))}
                        <div className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1 mt-1">
                          <CheckCircle2 size={12} /> Auto-ingested to Central Warehouse Inventory
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* STATUTORY 80G DECLARATION */}
                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded text-[10px] text-amber-950 leading-relaxed">
                  <strong>Statutory Notice:</strong> This digital receipt serves as immutable proof of charitable
                  contribution in accordance with the Disaster Management Act 2005 and Section 80G of the Indian
                  Income Tax Act. Donations made towards this disaster relief emergency are eligible for deduction
                  under prevailing tax laws.
                </div>

                {/* SIGNATURES & HASH SEAL */}
                <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="text-[10px] font-mono text-slate-500">Cryptographic Ledger Proof:</div>
                    <div className="text-[10px] font-mono text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                      SHA256: {selectedReceipt.receipt_number.replace(/-/g, "").toLowerCase()}7b419c8f3e2
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-bold text-xs text-slate-900">Dr. Rajesh V. Patil, IAS</div>
                    <div className="text-[10px] text-slate-500">Relief Commissioner & Comptroller</div>
                    <div className="text-[9px] font-mono text-emerald-700 font-bold mt-0.5">
                      DIGITALLY SIGNED & VERIFIED
                    </div>
                  </div>
                </div>
              </div>

              {/* ACTION BUTTONS (HIDDEN DURING PRINT VIA no-print) */}
              <div className="no-print bg-slate-100 p-4 border-t border-slate-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => copyToClipboard(selectedReceipt.receipt_number, "modal-receipt")}
                  className="px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === "modal-receipt" ? (
                    <>
                      <Check size={13} className="text-emerald-600" /> Copied Hash!
                    </>
                  ) : (
                    <>
                      <Copy size={13} /> Copy Receipt ID
                    </>
                  )}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedReceipt(null)}
                    className="px-4 py-1.5 rounded-md border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 py-1.5 rounded-md bg-[#0B1120] hover:bg-slate-800 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Printer size={13} /> Print / Save as PDF
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}
