"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Shell } from "../../../components/Shell";

const LocationPickerMap = dynamic(() => import("../../../components/LocationPickerMap"), {
  ssr: false,
  loading: () => <div className="h-44 w-full rounded-xl bg-slate-100 animate-pulse" />,
});
import {
  Boxes,
  Plus,
  RefreshCw,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Search,
  Filter,
  CheckCircle2,
  Package,
  ShieldAlert,
  Layers,
} from "lucide-react";

type InventoryItem = {
  id: string;
  name: string;
  category: "Food" | "Water" | "Medical" | "Shelter" | "Sanitation" | "Clothing";
  available: number;
  reserved: number;
  total: number;
  unit: string;
  status: "In Stock" | "Low Stock" | "Critical" | "Out of Stock";
  min_threshold: number;
  warehouse_location: string;
  updated_at?: string;
};

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const u = localStorage.getItem("reliefsync_user");
        if (u) setCurrentUser(JSON.parse(u));
      } catch { }
    }
  }, []);
  const isSuperAdmin = currentUser?.role === "super_admin" || currentUser?.role === "admin";

  // Modals state
  const [showStockInModal, setShowStockInModal] = useState(false);
  const [showStockOutModal, setShowStockOutModal] = useState(false);
  const [showAddItemModal, setShowAddItemModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [shelterRequests, setShelterRequests] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [driverByReq, setDriverByReq] = useState<Record<string, string>>({});
  const [vehicleByReq, setVehicleByReq] = useState<Record<string, string>>({});
  const [demandForecasts, setDemandForecasts] = useState<any[]>([]);
  const [forecastEvacuees, setForecastEvacuees] = useState(0);
  const [onBoardVolunteers, setOnBoardVolunteers] = useState<any[]>([]);

  // Form states
  const [stockInQty, setStockInQty] = useState<number>(100);
  const [stockInSource, setStockInSource] = useState("Relief Central Depot / Donor Pledge");

  const [stockOutQty, setStockOutQty] = useState<number>(50);
  const [stockOutDest, setStockOutDest] = useState("Central Relief Shelter - Thane West");

  // New item form
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<InventoryItem["category"]>("Food");
  const [newAvailable, setNewAvailable] = useState(500);
  const [newUnit, setNewUnit] = useState("Packets");
  const [newMinThreshold, setNewMinThreshold] = useState(100);
  const [newWarehouse, setNewWarehouse] = useState("Thane Central Warehouse");
  const [newDistrict, setNewDistrict] = useState("Thane");
  const [newLat, setNewLat] = useState(19.2183);
  const [newLng, setNewLng] = useState(72.9781);

  async function loadInventory() {
    setLoading(true);
    setError("");
    try {
      const [res, reqRes, drvRes, fcRes, obRes] = await Promise.all([
        fetch("/api/inventory"),
        fetch("/api/inventory/requests").catch(() => null),
        fetch("/api/drivers").catch(() => null),
        fetch("/api/inventory/demand-forecast").catch(() => null),
        fetch("/api/volunteers/on-board").catch(() => null),
      ]);
      if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch inventory`);
      const data = await res.json();
      setItems(data.items || data.data || []);
      if (reqRes && reqRes.ok) {
        const rj = await reqRes.json();
        setShelterRequests(rj.items || []);
      }
      if (drvRes && drvRes.ok) {
        const dj = await drvRes.json();
        setDrivers(dj.items || []);
      }
      if (fcRes && fcRes.ok) {
        const fj = await fcRes.json();
        setDemandForecasts(fj.forecasts || []);
        setForecastEvacuees(fj.total_evacuees || 0);
      }
      if (obRes && obRes.ok) {
        const oj = await obRes.json();
        setOnBoardVolunteers(oj.items || []);
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to load inventory");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInventory();
  }, []);

  async function handleStockIn(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItem) return;

    try {
      const res = await fetch("/api/inventory/stock-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_id: selectedItem.id,
          quantity: Number(stockInQty),
          donor_source: stockInSource,
        }),
      });
      if (!res.ok) throw new Error("Stock In failed");
      setShowStockInModal(false);
      loadInventory();
    } catch (err: any) {
      alert(err.message || "Failed to stock in");
    }
  }

  async function handleStockOut(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItem) return;

    try {
      const res = await fetch("/api/inventory/stock-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_id: selectedItem.id,
          quantity: Number(stockOutQty),
          destination_name: stockOutDest,
        }),
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || "Stock Out failed");
      }
      setShowStockOutModal(false);
      loadInventory();
    } catch (err: any) {
      alert(err.message || "Failed to dispatch stock");
    }
  }

  async function handleCreateItem(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;

    try {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          category: newCategory,
          available: Number(newAvailable),
          reserved: 0,
          unit: newUnit,
          min_threshold: Number(newMinThreshold),
          warehouse_location: newWarehouse,
          district: newDistrict,
          state: "India",
          location: { lat: newLat, lng: newLng },
        }),
      });
      if (!res.ok) throw new Error("Failed to create item");
      setShowAddItemModal(false);
      setNewName("");
      loadInventory();
    } catch (err: any) {
      alert(err.message || "Failed to add inventory item");
    }
  }

  const categories = ["ALL", "Food", "Water", "Medical", "Shelter", "Sanitation"];

  const filteredItems = items.filter((item) => {
    const matchesCat = selectedCategory === "ALL" || item.category === selectedCategory;
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.warehouse_location?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const totalCommodities = items.reduce((acc, i) => acc + i.available, 0);
  const criticalCount = items.filter((i) => i.status === "Critical" || i.status === "Out of Stock").length;
  const lowStockCount = items.filter((i) => i.status === "Low Stock").length;

  return (
    <Shell
      title="Warehouse & Inventory Management"
      subtitle="Track available relief supplies, reserve stocks for distribution, and prevent humanitarian stock-outs."
    >
      <div className="space-y-6">
        {/* 3-STEP SUPPLY CHAIN FLOW GUIDE */}
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-indigo-950">
            <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-bold">1. Warehouse Stock (Here)</span>
            <span>→</span>
            <span className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 font-semibold">2. Convoy Dispatch</span>
            <span>→</span>
            <span className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 font-semibold">3. Shelter Storage Room</span>
          </div>
          <Link
            href="/distributions"
            className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white font-bold hover:bg-slate-800 transition"
          >
            Open Supply Distribution Convoys →
          </Link>
        </div>

        {/* KPI CARDS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Total Stock Items</span>
              <Boxes size={18} className="text-emerald-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900">{items.length}</span>
              <span className="text-xs font-semibold text-emerald-600">Categories active</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">Tracked commodities</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Available Units</span>
              <Layers size={18} className="text-blue-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900">{totalCommodities.toLocaleString()}</span>
              <span className="text-xs text-slate-500">Units</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">Ready for dispatch</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Critical Deficit Alerts</span>
              <AlertTriangle size={18} className="text-red-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-red-600">{criticalCount}</span>
              <span className="text-xs font-bold text-red-600">Urgent Reorder</span>
            </div>
            <p className="mt-1 text-xs text-red-500">Stock below 50% threshold</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Low Stock Warnings</span>
              <ShieldAlert size={18} className="text-orange-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-orange-600">{lowStockCount}</span>
              <span className="text-xs text-orange-600">Monitor closely</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">Approaching safety minimum</p>
          </div>
        </div>

        {/* CONTROLS & FILTER BAR */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${selectedCategory === cat
                    ? "bg-slate-900 text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search & Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search items or warehouse..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-emerald-600 w-56"
              />
            </div>

            <button
              onClick={loadInventory}
              disabled={loading}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>

            {!isSuperAdmin ? (
              <button
                onClick={() => setShowAddItemModal(true)}
                className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 flex items-center gap-1.5 shadow-sm"
              >
                <Plus size={16} />
                Add Stock Item
              </button>
            ) : (
              <span className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-600">
                Super Admin Oversight (Report View Only)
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

        {/* INVENTORY TABLE */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px] tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Commodity / Item</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Available Stock</th>
                  <th className="py-3.5 px-4">Reserved</th>
                  <th className="py-3.5 px-4">Total Balance</th>
                  <th className="py-3.5 px-4">Threshold Health</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Warehouse Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredItems.map((item) => {
                  const healthPct = Math.round((item.available / (item.min_threshold || 100)) * 100);

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{item.name}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{item.warehouse_location}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                          {item.category}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-extrabold text-slate-900 text-sm">
                          {item.available.toLocaleString()} <span className="text-xs font-normal text-slate-500">{item.unit}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="text-amber-700 font-semibold">
                          {item.reserved?.toLocaleString() || 0} {item.unit}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="text-slate-600 font-bold">
                          {item.total?.toLocaleString() || item.available} {item.unit}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 min-w-[130px]">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="text-slate-500">Min: {item.min_threshold}</span>
                          <span className="font-bold">{healthPct}%</span>
                        </div>
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${healthPct < 50
                                ? "bg-red-500"
                                : healthPct < 100
                                  ? "bg-orange-500"
                                  : "bg-emerald-500"
                              }`}
                            style={{ width: `${Math.min(100, healthPct)}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${item.status === "In Stock"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : item.status === "Low Stock"
                                ? "bg-orange-50 text-orange-700 border-orange-200"
                                : item.status === "Critical"
                                  ? "bg-red-50 text-red-700 border-red-200"
                                  : "bg-slate-100 text-slate-700 border-slate-300"
                            }`}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        {!isSuperAdmin ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setSelectedItem(item);
                                setShowStockInModal(true);
                              }}
                              className="px-2.5 py-1 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100 flex items-center gap-1"
                              title="Stock In: Receive fresh supplies"
                            >
                              <ArrowDownLeft size={13} />
                              Stock In
                            </button>
                            <button
                              onClick={() => {
                                setSelectedItem(item);
                                setShowStockOutModal(true);
                              }}
                              disabled={item.available <= 0}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1"
                              title="Stock Out: Dispatch to field/shelter"
                            >
                              <ArrowUpRight size={13} />
                              Dispatch
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-semibold text-slate-400">
                            View-Only Report
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* INCOMING SHELTER / HOSPITAL SUPPLY REQUESTS & TRUCK DRIVER DISPATCH */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div>
              <h3 className="font-bold text-base text-slate-900">
                Incoming Shelter / Hospital Supply Requests ({shelterRequests.length})
              </h3>
              <p className="text-xs text-slate-500">
                Review incoming shelter requisitions, verify remaining stock, and assign a Truck Driver for pickup &amp; handover declaration.
              </p>
            </div>
            <div className="flex gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 font-bold text-amber-800">
                Pending: {shelterRequests.filter((r) => r.status === "PENDING").length}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 font-bold text-blue-800">
                In Transit: {shelterRequests.filter((r) => r.status === "IN_TRANSIT").length}
              </span>
            </div>
          </div>

          {shelterRequests.length === 0 ? (
            <div className="text-xs text-slate-400 py-6 text-center border border-dashed border-slate-200 rounded-xl">
              No shelter supply requests yet. Shelter Managers can submit goods/medicine requisitions from their Shelter Hub.
            </div>
          ) : (
            <div className="space-y-3">
              {shelterRequests.map((req) => {
                const chosenDriverId = driverByReq[req.id] || drivers[0]?.id || "u_driver";
                const chosenDriver = drivers.find((d) => d.id === chosenDriverId);
                return (
                  <div key={req.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900">{req.shelter_name}</span>
                          <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 font-bold text-[10px]">
                            {req.urgency}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Request ID: <span className="font-mono">{req.id}</span> · By {req.requested_by_name}
                          {req.assigned_driver_name ? ` · Driver: ${req.assigned_driver_name} (${req.vehicle_number || ""})` : ""}
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          req.status === "DELIVERED"
                            ? "bg-emerald-100 text-emerald-800"
                            : req.status === "IN_TRANSIT"
                            ? "bg-blue-100 text-blue-800"
                            : req.status === "APPROVED_FOR_PICKUP"
                            ? "bg-indigo-100 text-indigo-800"
                            : req.status === "REJECTED"
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {(req.items || []).map((itm: any, idx: number) => (
                        <span key={idx} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold">
                          {itm.name}: <strong className="font-mono text-indigo-700">{itm.quantity} {itm.unit}</strong>
                        </span>
                      ))}
                    </div>

                    {!isSuperAdmin && req.status === "PENDING" && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={chosenDriverId}
                            onChange={(e) => setDriverByReq((p) => ({ ...p, [req.id]: e.target.value }))}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          >
                            {drivers.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name} ({d.vehicle_number || "Truck"})
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={vehicleByReq[req.id] ?? chosenDriver?.vehicle_number ?? "MH-04-TR-4412"}
                            onChange={(e) => setVehicleByReq((p) => ({ ...p, [req.id]: e.target.value }))}
                            placeholder="Vehicle #"
                            className="w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={async () => {
                              await fetch(`/api/inventory/requests/${req.id}/reject`, { method: "POST" });
                              loadInventory();
                            }}
                            className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 font-bold hover:bg-red-50"
                          >
                            Reject
                          </button>
                          <button
                            onClick={async () => {
                              const res = await fetch(`/api/inventory/requests/${req.id}/approve-dispatch`, {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  driver_id: chosenDriverId,
                                  driver_name: chosenDriver?.name,
                                  vehicle_number: vehicleByReq[req.id] ?? chosenDriver?.vehicle_number ?? "MH-04-TR-4412",
                                }),
                              });
                              if (!res.ok) {
                                const err = await res.json().catch(() => ({}));
                                alert(err.detail || "Failed to approve & assign driver");
                                return;
                              }
                              loadInventory();
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                          >
                            Approve &amp; Assign Truck Driver
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* AI 1-DAY & 7-DAY (1-WEEK) STOCK DEMAND PREDICTION */}
        {demandForecasts.length > 0 && (
          <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  AI 1-Day &amp; 7-Day (1-Week) Shelter Stock Demand Prediction
                </h3>
                <p className="text-xs text-slate-500">
                  Predicted daily &amp; weekly consumption based on <strong>{forecastEvacuees}</strong> active shelter evacuees and incoming shelter requisitions.
                </p>
              </div>
              <Link
                href="/demand-prediction"
                className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100"
              >
                Full AI Forecast →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase text-slate-500 border-b">
                  <tr>
                    <th className="py-2.5 px-3">Item</th>
                    <th className="py-2.5 px-3">Available</th>
                    <th className="py-2.5 px-3">1-Day Demand</th>
                    <th className="py-2.5 px-3">7-Day (1-Week) Demand</th>
                    <th className="py-2.5 px-3">Days Left</th>
                    <th className="py-2.5 px-3">Recommended Restock</th>
                    <th className="py-2.5 px-3">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {demandForecasts.slice(0, 8).map((f) => (
                    <tr key={f.item_id}>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{f.name}</td>
                      <td className="py-2.5 px-3 font-mono">{f.available.toLocaleString()} {f.unit}</td>
                      <td className="py-2.5 px-3 font-mono text-indigo-700 font-bold">{f.daily_predicted_demand.toLocaleString()}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-900 font-bold">{f.weekly_predicted_demand.toLocaleString()}</td>
                      <td className="py-2.5 px-3 font-mono">{f.days_of_supply}d</td>
                      <td className="py-2.5 px-3 font-mono text-amber-700 font-bold">
                        {f.recommended_restock > 0 ? `+${f.recommended_restock.toLocaleString()} ${f.unit}` : "Sufficient"}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                          f.risk_level === "CRITICAL"
                            ? "bg-red-100 text-red-700"
                            : f.risk_level === "HIGH"
                            ? "bg-amber-100 text-amber-800"
                            : f.risk_level === "MODERATE"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-emerald-100 text-emerald-700"
                        }`}>
                          {f.risk_level}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ON-BOARD UNASSIGNED VOLUNTEERS (AVAILABLE FOR WAREHOUSE / LOGISTICS SUPPORT) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div>
              <h3 className="font-bold text-base text-slate-900">
                On-Board Unassigned Volunteers ({onBoardVolunteers.length})
              </h3>
              <p className="text-xs text-slate-500">
                Volunteers who are on-duty / available and not yet assigned to any shelter room or warehouse.
              </p>
            </div>
          </div>
          {onBoardVolunteers.length === 0 ? (
            <div className="text-xs text-slate-400 py-4 text-center">
              All on-duty volunteers are currently assigned to rooms or warehouses.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {onBoardVolunteers.map((v) => (
                <div key={v.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{v.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {v.district} · {v.specialization || "General Relief"} · <span className="font-bold text-emerald-700">{v.status}</span>
                    </div>
                  </div>
                  {!isSuperAdmin && (
                    <button
                      onClick={async () => {
                        const r = await fetch("/api/inventory/assign-volunteer", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ volunteer_id: v.id, warehouse_location: "Thane Central Warehouse" }),
                        });
                        if (r.ok) loadInventory();
                        else {
                          const err = await r.json().catch(() => ({}));
                          alert(err.detail || "Failed");
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white font-bold text-[11px] hover:bg-indigo-700 shrink-0"
                    >
                      Assign to Depot
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* MODAL: STOCK IN */}
        {showStockInModal && selectedItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="font-bold text-lg text-slate-900">Stock In (Receive Supplies)</h3>
                <button onClick={() => setShowStockInModal(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                  ✕
                </button>
              </div>

              <div className="mt-3 p-3 bg-slate-50 rounded-xl border text-xs">
                <div className="font-bold text-slate-800">{selectedItem.name}</div>
                <div className="text-slate-500 mt-0.5">Currently available: <b>{selectedItem.available} {selectedItem.unit}</b></div>
              </div>

              <form onSubmit={handleStockIn} className="mt-4 space-y-3.5 text-xs">
                <div>
                  <label className="font-bold text-slate-700">Quantity to Ingest ({selectedItem.unit})</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={stockInQty}
                    onChange={(e) => setStockInQty(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600 font-bold text-slate-900"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700">Donor / Supply Source</label>
                  <input
                    type="text"
                    required
                    value={stockInSource}
                    onChange={(e) => setStockInSource(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="mt-5 flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowStockInModal(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-700 px-5 py-2 font-bold text-white hover:bg-emerald-800"
                  >
                    Confirm Stock In (+{stockInQty})
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: STOCK OUT */}
        {showStockOutModal && selectedItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="font-bold text-lg text-slate-900">Stock Out (Dispatch Supplies)</h3>
                <button onClick={() => setShowStockOutModal(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                  ✕
                </button>
              </div>

              <div className="mt-3 p-3 bg-slate-50 rounded-xl border text-xs">
                <div className="font-bold text-slate-800">{selectedItem.name}</div>
                <div className="text-slate-500 mt-0.5">Maximum dispatchable: <b>{selectedItem.available} {selectedItem.unit}</b></div>
              </div>

              <form onSubmit={handleStockOut} className="mt-4 space-y-3.5 text-xs">
                <div>
                  <label className="font-bold text-slate-700">Dispatch Quantity ({selectedItem.unit})</label>
                  <input
                    type="number"
                    min={1}
                    max={selectedItem.available}
                    required
                    value={stockOutQty}
                    onChange={(e) => setStockOutQty(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600 font-bold text-slate-900"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700">Destination Shelter / Field Unit</label>
                  <input
                    type="text"
                    required
                    value={stockOutDest}
                    onChange={(e) => setStockOutDest(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="mt-5 flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowStockOutModal(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-orange-600 px-5 py-2 font-bold text-white hover:bg-orange-700"
                  >
                    Dispatch (-{stockOutQty} {selectedItem.unit})
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: ADD NEW ITEM */}
        {showAddItemModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="font-bold text-lg text-slate-900">Add New Inventory Commodity</h3>
                <button onClick={() => setShowAddItemModal(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateItem} className="mt-4 space-y-3.5 text-xs">
                <div>
                  <label className="font-bold text-slate-700">Item Name</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Paracetamol 500mg Strips"
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700">Category</label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as any)}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600 bg-white"
                    >
                      <option value="Food">Food</option>
                      <option value="Water">Water</option>
                      <option value="Medical">Medical</option>
                      <option value="Shelter">Shelter</option>
                      <option value="Sanitation">Sanitation</option>
                      <option value="Clothing">Clothing</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700">Unit of Measurement</label>
                    <input
                      type="text"
                      required
                      value={newUnit}
                      onChange={(e) => setNewUnit(e.target.value)}
                      placeholder="Packets, Bottles, Kits"
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700">Initial Quantity</label>
                    <input
                      type="number"
                      min={0}
                      value={newAvailable}
                      onChange={(e) => setNewAvailable(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700">Safety Threshold (Min)</label>
                    <input
                      type="number"
                      min={10}
                      value={newMinThreshold}
                      onChange={(e) => setNewMinThreshold(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700">Warehouse Location</label>
                    <input
                      type="text"
                      value={newWarehouse}
                      onChange={(e) => setNewWarehouse(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700">District</label>
                    <input
                      type="text"
                      value={newDistrict}
                      onChange={(e) => setNewDistrict(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">
                    Pin Exact Warehouse Location ({newLat.toFixed(4)}, {newLng.toFixed(4)})
                  </label>
                  <LocationPickerMap
                    lat={newLat}
                    lng={newLng}
                    onSelectLocation={(la, ln) => {
                      setNewLat(la);
                      setNewLng(ln);
                    }}
                  />
                </div>

                <div className="mt-5 flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddItemModal(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-700 px-5 py-2 font-bold text-white hover:bg-emerald-800"
                  >
                    Add to Inventory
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
