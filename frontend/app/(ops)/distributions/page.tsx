"use client";

import { useEffect, useState } from "react";
import { Shell } from "../../../components/Shell";
import {
  Truck,
  Plus,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowRight,
  MapPin,
  Package,
  Layers,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

type DistributionItem = {
  item_id: string;
  name: string;
  quantity: number;
  unit: string;
};

type Distribution = {
  id: string;
  requisition_id: string;
  origin_warehouse: string;
  destination_type: "Shelter" | "Citizen";
  destination_id: string;
  destination_name: string;
  items: DistributionItem[];
  status: "DRAFTED" | "IN_TRANSIT" | "DELIVERED" | "CANCELLED";
  transporter_name?: string;
  tracking_code?: string;
  notes?: string;
  created_at: string;
};

type InventoryItem = {
  id: string;
  name: string;
  category?: string;
  warehouse_location?: string;
  available: number;
  unit: string;
};

type Shelter = {
  id: string;
  name: string;
  district: string;
};

export default function DistributionsPage() {
  const [distributions, setDistributions] = useState<Distribution[]>([]);
  const [inventoryList, setInventoryList] = useState<InventoryItem[]>([]);
  const [shelterList, setShelterList] = useState<Shelter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const u = localStorage.getItem("reliefsync_user");
        if (u) setCurrentUser(JSON.parse(u));
      } catch {}
    }
  }, []);
  const role = (currentUser?.role || "").toLowerCase();
  const isSuperAdmin = role === "super_admin" || role === "admin";
  const isShelterManager = role === "shelter_manager";

  // New Requisition Modal
  const [showDraftModal, setShowDraftModal] = useState(false);
  const [selectedShelterId, setSelectedShelterId] = useState("");
  const [selectedItemId, setSelectedItemId] = useState("");
  const [dispatchQty, setDispatchQty] = useState<number>(200);
  const [transporter, setTransporter] = useState("Quick Response Logistics Unit #4");
  const [requisitionNotes, setRequisitionNotes] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [distRes, invRes, sheRes] = await Promise.all([
        fetch("/api/distributions"),
        fetch("/api/inventory"),
        fetch("/api/shelters"),
      ]);
      if (!distRes.ok) throw new Error("Failed to load distributions");
      const distData = await distRes.json();
      const invData = await invRes.json();
      const sheData = await sheRes.json();

      setDistributions(distData.items || distData.data || []);
      setInventoryList(invData.items || invData.data || []);
      setShelterList(sheData.items || sheData.data || []);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to load distribution pipeline");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function updateStatus(distributionId: string, newStatus: string) {
    setUpdatingId(distributionId);
    try {
      const res = await fetch(`/api/distributions/${distributionId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      loadData();
    } catch (err: any) {
      alert(err.message || "Failed to update distribution status");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleCreateRequisition(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedShelterId || !selectedItemId) return;

    const chosenShelter = shelterList.find((s) => s.id === selectedShelterId);
    const chosenItem = inventoryList.find((i) => i.id === selectedItemId);

    try {
      const res = await fetch("/api/distributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin_warehouse: chosenItem?.warehouse_location || "Central Relief Warehouse",
          destination_type: "Shelter",
          destination_id: selectedShelterId,
          destination_name: chosenShelter?.name || "Target Shelter",
          items: [
            {
              item_id: selectedItemId,
              item_name: chosenItem?.name || "Supplies",
              name: chosenItem?.name || "Supplies",
              category: chosenItem?.category || "Relief",
              quantity: Number(dispatchQty),
              unit: chosenItem?.unit || "Units",
            },
          ],
          transporter_name: transporter,
          notes: requisitionNotes,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Failed to create distribution order");
      }
      setShowDraftModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message || "Failed to draft requisition");
    }
  }

  const inTransitCount = distributions.filter((d) => d.status === "IN_TRANSIT").length;
  const deliveredCount = distributions.filter((d) => d.status === "DELIVERED").length;
  const draftedCount = distributions.filter((d) => d.status === "DRAFTED").length;

  return (
    <Shell
      title="Relief Logistics & Field Distribution"
      subtitle="Coordinated dispatch chain linking central warehouses to frontline shelters with automated stock reservation & reconciliation."
    >
      <div className="space-y-6">
        {/* AUTOMATED RECONCILIATION HIGHLIGHT */}
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-emerald-700 text-white">
              <ShieldCheck size={16} />
            </span>
            <div>
              <span className="font-bold">3-Stage Supply Chain (Warehouse → Convoy → Shelter Storage Room):</span>{" "}
              Drafting reserves stock from the item&apos;s Warehouse. Marking <b className="text-emerald-800">Delivered</b> automatically credits the destination Shelter&apos;s Storage Room stock!
            </div>
          </div>
          <span className="font-semibold text-emerald-800 border border-emerald-300 px-2.5 py-1 rounded-md bg-white">
            Audit Trail Synchronized
          </span>
        </div>

        {/* KPI OVERVIEW */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Total Dispatches</span>
              <Truck size={18} className="text-emerald-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900">{distributions.length}</span>
              <span className="text-xs font-semibold text-emerald-600">Requisitions</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">Logistics operations</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">In-Transit Fleets</span>
              <Truck size={18} className="text-blue-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-blue-700">{inTransitCount}</span>
              <span className="text-xs font-semibold text-blue-600">En route</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">Active field convoys</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Delivered to Shelters</span>
              <CheckCircle2 size={18} className="text-emerald-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-emerald-600">{deliveredCount}</span>
              <span className="text-xs text-slate-500">Received</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">Handover confirmed</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Drafted / Stock Reserved</span>
              <Clock size={18} className="text-orange-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-orange-600">{draftedCount}</span>
              <span className="text-xs text-orange-600">Preparing load</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">Warehouse stage</p>
          </div>
        </div>

        {/* CONTROLS */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm font-bold text-slate-800">
            Active Distribution Requisitions ({distributions.length})
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>
            {!isSuperAdmin ? (
              <button
                onClick={() => setShowDraftModal(true)}
                className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 flex items-center gap-1.5 shadow-sm"
              >
                <Plus size={16} />
                Draft Requisition Order
              </button>
            ) : (
              <span className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-600">
                Super Admin Oversight (Supply Status Report)
              </span>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center gap-3">
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* LOGISTICS PIPELINE CARDS */}
        <div className="grid md:grid-cols-2 gap-4">
          {distributions.map((dist) => {
            const isDelivered = dist.status === "DELIVERED";
            const isInTransit = dist.status === "IN_TRANSIT";
            const isDrafted = dist.status === "DRAFTED";

            return (
              <div
                key={dist.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-slate-500">
                          {dist.requisition_id}
                        </span>
                        {dist.tracking_code && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[10px] font-bold">
                            {dist.tracking_code}
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-slate-900 mt-1.5 text-base">{dist.destination_name}</h3>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                        isDelivered
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : isInTransit
                          ? "bg-blue-50 text-blue-700 border-blue-200"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                    >
                      {dist.status}
                    </span>
                  </div>

                  {/* Route Visualizer */}
                  <div className="mt-3.5 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                    <div className="flex items-center justify-between text-slate-600">
                      <div>
                        <div className="text-[10px] text-slate-400 font-semibold uppercase">Origin</div>
                        <div className="font-bold text-slate-800">{dist.origin_warehouse}</div>
                      </div>
                      <ArrowRight size={16} className="text-slate-400 shrink-0" />
                      <div className="text-right">
                        <div className="text-[10px] text-slate-400 font-semibold uppercase">Destination</div>
                        <div className="font-bold text-slate-800 truncate max-w-[160px]">{dist.destination_name}</div>
                      </div>
                    </div>

                    {dist.transporter_name && (
                      <div className="mt-2.5 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px] text-slate-500">
                        <span>Carrier: <b>{dist.transporter_name}</b></span>
                        <span className="text-emerald-700 font-semibold">Priority Corridor</span>
                      </div>
                    )}
                  </div>

                  {/* Manifest Items */}
                  <div className="mt-3.5">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                      Dispatched Consignment Manifest
                    </div>
                    <div className="space-y-1">
                      {dist.items?.map((itm, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-100/70 text-xs font-medium text-slate-800"
                        >
                          <span>{itm.name}</span>
                          <span className="font-bold text-slate-900">
                            {itm.quantity?.toLocaleString()} {itm.unit}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Workflow Actions */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">
                    {new Date(dist.created_at).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                    })}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {isSuperAdmin ? (
                      <span className="text-xs font-semibold text-slate-600">
                        {isDrafted
                          ? "Awaiting Warehouse Dispatch"
                          : isInTransit
                          ? "In-Transit · Awaiting Shelter Manager Intake"
                          : "Delivered & Stock Reconciled"}
                      </span>
                    ) : (
                      <>
                        {isDrafted && (
                          <button
                            onClick={() => updateStatus(dist.id, "IN_TRANSIT")}
                            disabled={updatingId === dist.id}
                            className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 flex items-center gap-1.5"
                          >
                            <Truck size={13} />
                            Dispatch Fleet (In-Transit)
                          </button>
                        )}

                        {isInTransit && isShelterManager && (
                          <button
                            onClick={() => updateStatus(dist.id, "DELIVERED")}
                            disabled={updatingId === dist.id}
                            className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 flex items-center gap-1.5"
                          >
                            <CheckCircle2 size={13} />
                            Confirm Shelter Intake
                          </button>
                        )}

                        {isInTransit && !isShelterManager && (
                          <span className="text-xs font-semibold text-blue-700">
                            In-Transit · Awaiting Shelter Manager Intake
                          </span>
                        )}

                        {isDelivered && (
                          <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 size={13} /> Delivered &amp; Stock Reconciled
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* MODAL: DRAFT REQUISITION */}
        {showDraftModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="font-bold text-lg text-slate-900">Draft Distribution Requisition</h3>
                <button onClick={() => setShowDraftModal(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateRequisition} className="mt-4 space-y-3.5 text-xs">
                <div>
                  <label className="font-bold text-slate-700">Target Relief Shelter</label>
                  <select
                    required
                    value={selectedShelterId}
                    onChange={(e) => setSelectedShelterId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600 bg-white"
                  >
                    <option value="">-- Choose destination shelter --</option>
                    {shelterList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.district})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700">Warehouse Commodity</label>
                  <select
                    required
                    value={selectedItemId}
                    onChange={(e) => setSelectedItemId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600 bg-white"
                  >
                    <option value="">-- Choose stock item to allocate --</option>
                    {inventoryList.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} (Avail: {i.available} {i.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700">Requisition Quantity</label>
                    <input
                      type="number"
                      min={10}
                      required
                      value={dispatchQty}
                      onChange={(e) => setDispatchQty(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600 font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700">Origin Warehouse</label>
                    <input
                      type="text"
                      disabled
                      value="Thane Central Warehouse"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-600 font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700">Assigned Transport Carrier</label>
                  <input
                    type="text"
                    required
                    value={transporter}
                    onChange={(e) => setTransporter(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700">Logistics Notes</label>
                  <input
                    type="text"
                    value={requisitionNotes}
                    onChange={(e) => setRequisitionNotes(e.target.value)}
                    placeholder="Urgent ration replenishment for Majiwada evacuees..."
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2 text-xs"
                  />
                </div>

                <div className="mt-5 flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowDraftModal(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!selectedShelterId || !selectedItemId}
                    className="rounded-xl bg-emerald-700 px-5 py-2 font-bold text-white hover:bg-emerald-800 disabled:opacity-40"
                  >
                    Reserve Stock & Draft Requisition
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
