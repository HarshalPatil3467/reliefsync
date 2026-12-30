"use client";

import { useEffect, useState, useMemo } from "react";
import { Shell } from "../../../components/Shell";
import {
  BrainCircuit,
  TrendingUp,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Users,
  MapPin,
  Clock,
  Package,
  Droplets,
  Utensils,
  Pill,
  BedDouble,
  Truck,
  ShieldCheck,
  ChevronRight,
  Info,
  Send,
  Sliders,
  Sparkles,
  Search,
  Filter,
  X,
} from "lucide-react";

interface ScoringFactor {
  factor: string;
  impact: string;
  description: string;
  severity: "CRITICAL" | "WARNING" | "LOW";
}

interface ShelterAllocation {
  id: string;
  name: string;
  district: string;
  state: string;
  location: {
    lat?: number;
    lng?: number;
    address?: string;
  };
  capacity: number;
  occupancy: number;
  occupancy_rate: number;
  food: string;
  water: string;
  medicine: string;
  blankets: string;
  priority: number;
  status: string;
  rank: number;
  factors: ScoringFactor[];
  recommendation: {
    food: number;
    water: number;
    medicine: number;
    blankets: number;
    action_summary: string;
  };
}

interface WarehouseStock {
  food: number;
  water: number;
  medicine: number;
  blankets: number;
}

export default function ResourceAllocationPage() {
  const [shelters, setShelters] = useState<ShelterAllocation[]>([]);
  const [selectedShelter, setSelectedShelter] = useState<ShelterAllocation | null>(null);
  const [warehouseStock, setWarehouseStock] = useState<WarehouseStock>({
    food: 12500,
    water: 8400,
    medicine: 4200,
    blankets: 1800,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [recalculating, setRecalculating] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [successMessage, setSuccessMessage] = useState<string>("");

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [districtFilter, setDistrictFilter] = useState<string>("ALL");

  // Dispatch Modal State
  const [showDispatchModal, setShowDispatchModal] = useState<boolean>(false);
  const [dispatchFood, setDispatchFood] = useState<number>(0);
  const [dispatchWater, setDispatchWater] = useState<number>(0);
  const [dispatchMedicine, setDispatchMedicine] = useState<number>(0);
  const [dispatchBlankets, setDispatchBlankets] = useState<number>(0);
  const [dispatchNotes, setDispatchNotes] = useState<string>("");
  const [dispatching, setDispatching] = useState<boolean>(false);

  // Explainability Modal
  const [showExplainModal, setShowExplainModal] = useState<boolean>(false);

  async function loadAllocations(recalculate: boolean = false) {
    if (recalculate) {
      setRecalculating(true);
    } else {
      setLoading(true);
    }
    setError("");

    try {
      const res = await fetch(`/api/ai/resource-allocation?recalculate=${recalculate}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to calculate allocations`);
      const data = await res.json();

      const items: ShelterAllocation[] = data.shelters || [];
      setShelters(items);

      if (data.warehouse_stock) {
        setWarehouseStock(data.warehouse_stock);
      }

      if (items.length > 0) {
        if (!selectedShelter) {
          setSelectedShelter(data.selected || items[0]);
        } else {
          // Keep current selection refreshed
          const updated = items.find((s) => s.id === selectedShelter.id) || items[0];
          setSelectedShelter(updated);
        }
      }

      if (recalculate) {
        setSuccessMessage("AI priority scores & allocations successfully recalculated with real-time telemetry!");
        setTimeout(() => setSuccessMessage(""), 5000);
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to load resource allocations");
    } finally {
      setLoading(false);
      setRecalculating(false);
    }
  }

  useEffect(() => {
    loadAllocations();
  }, []);

  // Update dispatch modal defaults when selected shelter changes
  useEffect(() => {
    if (selectedShelter?.recommendation) {
      setDispatchFood(selectedShelter.recommendation.food);
      setDispatchWater(selectedShelter.recommendation.water);
      setDispatchMedicine(selectedShelter.recommendation.medicine);
      setDispatchBlankets(selectedShelter.recommendation.blankets);
      setDispatchNotes(`Emergency AI-optimized replenishment for ${selectedShelter.name}`);
    }
  }, [selectedShelter]);

  async function handleConfirmDispatch(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedShelter) return;

    setDispatching(true);
    try {
      const res = await fetch("/api/ai/resource-allocation/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shelter_id: selectedShelter.id,
          food: Number(dispatchFood),
          water: Number(dispatchWater),
          medicine: Number(dispatchMedicine),
          blankets: Number(dispatchBlankets),
          notes: dispatchNotes,
        }),
      });

      if (!res.ok) throw new Error("Failed to dispatch allocation");
      const json = await res.json();

      setShowDispatchModal(false);
      setSuccessMessage(`Dispatch convoy #${json.distribution_id} successfully scheduled for ${selectedShelter.name}! Supplies updated.`);
      setTimeout(() => setSuccessMessage(""), 6000);

      // Refresh list to show updated supplies
      await loadAllocations(false);
    } catch (err: any) {
      alert(err.message || "Could not complete dispatch");
    } finally {
      setDispatching(false);
    }
  }

  // Filtered shelters
  const filteredShelters = useMemo(() => {
    return shelters.filter((s) => {
      const matchesSearch =
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.district.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesDistrict =
        districtFilter === "ALL" || s.district.toLowerCase() === districtFilter.toLowerCase();
      return matchesSearch && matchesDistrict;
    });
  }, [shelters, searchQuery, districtFilter]);

  // Unique districts
  const districtList = useMemo(() => {
    const set = new Set<string>();
    shelters.forEach((s) => set.add(s.district));
    return Array.from(set);
  }, [shelters]);

  const getPriorityBadge = (score: number) => {
    if (score >= 85) {
      return (
        <span className="status bg-red-100 text-red-800 font-extrabold border border-red-200">
          PRIORITY {score} · CRITICAL
        </span>
      );
    }
    if (score >= 70) {
      return (
        <span className="status bg-amber-100 text-amber-800 font-bold border border-amber-200">
          PRIORITY {score} · HIGH
        </span>
      );
    }
    if (score >= 50) {
      return (
        <span className="status bg-blue-100 text-blue-800 font-bold border border-blue-200">
          PRIORITY {score} · MEDIUM
        </span>
      );
    }
    return (
      <span className="status bg-emerald-100 text-emerald-800 font-bold border border-emerald-200">
        PRIORITY {score} · STABLE
      </span>
    );
  };

  return (
    <Shell
      title="AI Resource Allocation & Priority Dispatch"
      subtitle="Dynamic Multi-Criteria Decision Analysis (MCDA) optimizing shelter relief distribution, supply deficits, and dispatch urgency."
    >
      <div className="space-y-6">
        {/* BANNER / HEADER CONTROLS */}
        <div className="card p-5 text-slate-900 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-700">
                <BrainCircuit size={16} />
                <span>MCDA Optimization Engine</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
              </div>
              <h2 className="text-2xl font-black mt-1 text-slate-900">Shelter-Wise Allocation Prioritization</h2>
              <p className="text-slate-600 text-sm mt-1 max-w-2xl">
                Calculates real-time relief allocation tailored for each shelter based on live occupancy pressure, critical resource deficits, district flood threats, and nearby SOS requests.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => loadAllocations(true)}
                disabled={recalculating}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm px-4 py-2.5 rounded-xl shadow-sm transition-all flex items-center gap-2"
              >
                <RefreshCw size={16} className={recalculating ? "animate-spin" : ""} />
                <span>{recalculating ? "Recalculating..." : "Recalculate Priority Queue"}</span>
              </button>

              <button
                onClick={() => setShowExplainModal(true)}
                className="bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-bold text-sm px-3.5 py-2.5 rounded-xl transition-all flex items-center gap-2"
              >
                <Info size={16} />
                <span>Scoring Math</span>
              </button>
            </div>
          </div>

          {/* CENTRAL DEPOT AVAILABILITY STRIP */}
          <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2 text-slate-700">
              <Package size={15} className="text-emerald-700" />
              <span className="font-bold uppercase tracking-wide">Central Warehouse Stock on Hand:</span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-white">
              <span className="bg-emerald-900/90 px-2.5 py-1 rounded-lg border border-emerald-500/30">
                🍙 Food: <b>{warehouseStock.food.toLocaleString()}</b> pkts
              </span>
              <span className="bg-emerald-900/90 px-2.5 py-1 rounded-lg border border-emerald-500/30">
                💧 Water: <b>{warehouseStock.water.toLocaleString()}</b> L
              </span>
              <span className="bg-emerald-900/90 px-2.5 py-1 rounded-lg border border-emerald-500/30">
                💊 Medical: <b>{warehouseStock.medicine.toLocaleString()}</b> kits
              </span>
              <span className="bg-emerald-900/90 px-2.5 py-1 rounded-lg border border-emerald-500/30">
                🛏 Blankets: <b>{warehouseStock.blankets.toLocaleString()}</b> pcs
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

        {/* MAIN ALLOCATION GRID: QUEUE (LEFT) + RECOMMENDATION (RIGHT) */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* LEFT 2 COLUMNS: SHELTER PRIORITY QUEUE TABLE */}
          <div className="card p-6 xl:col-span-2 overflow-hidden flex flex-col justify-between">
            <div>
              {/* FILTERS & SEARCH ROW */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                <div>
                  <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                    <span>Shelter Priority Queue</span>
                    <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-semibold">
                      {filteredShelters.length} Shelters
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Live dynamic ranking based on multi-hazard vulnerability & deficit indicators.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {/* Search */}
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search shelter..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 w-36 sm:w-44"
                    />
                  </div>

                  {/* District Filter */}
                  <select
                    value={districtFilter}
                    onChange={(e) => setDistrictFilter(e.target.value)}
                    className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="ALL">All Districts</option>
                    {districtList.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* TABLE */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase tracking-wider bg-slate-50/60">
                      <th className="p-3 font-semibold">Rank</th>
                      <th className="p-3 font-semibold">Shelter</th>
                      <th className="p-3 font-semibold">Evacuees</th>
                      <th className="p-3 font-semibold">Food</th>
                      <th className="p-3 font-semibold">Water</th>
                      <th className="p-3 font-semibold">Medicine</th>
                      <th className="p-3 font-semibold">Priority</th>
                      <th className="p-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredShelters.map((s, idx) => {
                      const isSelected = selectedShelter?.id === s.id;
                      return (
                        <tr
                          key={s.id}
                          className={`hover:bg-emerald-50/40 transition-colors ${
                            isSelected ? "bg-emerald-50/80 font-medium" : ""
                          }`}
                        >
                          <td className="p-3 font-extrabold text-slate-800">
                            <span
                              className={`w-7 h-7 rounded-lg inline-grid place-items-center text-xs font-black ${
                                s.rank === 1
                                  ? "bg-red-600 text-white shadow-sm"
                                  : s.rank === 2
                                  ? "bg-amber-600 text-white"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              #{s.rank}
                            </span>
                          </td>
                          <td className="p-3">
                            <div className="font-bold text-slate-900">{s.name}</div>
                            <div className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                              <MapPin size={11} /> {s.district}
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="text-slate-800 font-semibold">
                              {s.occupancy} <span className="text-slate-400 text-xs">/ {s.capacity}</span>
                            </div>
                            <div className="w-20 bg-slate-200 h-1.5 rounded-full overflow-hidden mt-1">
                              <div
                                className={`h-full ${
                                  s.occupancy_rate >= 80 ? "bg-red-500" : "bg-emerald-600"
                                }`}
                                style={{ width: `${Math.min(100, s.occupancy_rate)}%` }}
                              />
                            </div>
                          </td>
                          <td className="p-3 text-slate-700">
                            <span className={parseInt(s.food) <= 60 ? "text-red-600 font-bold" : ""}>
                              {s.food}
                            </span>
                          </td>
                          <td className="p-3 text-slate-700">
                            <span className={parseInt(s.water) <= 60 ? "text-red-600 font-bold" : ""}>
                              {s.water}
                            </span>
                          </td>
                          <td className="p-3 text-slate-700">
                            <span className={parseInt(s.medicine) <= 60 ? "text-red-600 font-bold" : ""}>
                              {s.medicine}
                            </span>
                          </td>
                          <td className="p-3">
                            <span
                              className={`status text-xs font-bold ${
                                s.priority >= 85
                                  ? "bg-red-50 text-red-700 border border-red-200"
                                  : s.priority >= 70
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              }`}
                            >
                              {s.priority}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <button
                              onClick={() => setSelectedShelter(s)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1 ${
                                isSelected
                                  ? "bg-emerald-700 text-white"
                                  : "bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-emerald-900"
                              }`}
                            >
                              <span>{isSelected ? "Selected" : "Review"}</span>
                              <ChevronRight size={13} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span className="flex items-center gap-1">
                <ShieldCheck size={14} className="text-emerald-600" /> Human override always permitted on AI recommendations.
              </span>
              <span>Updated: Real-time telemetry</span>
            </div>
          </div>

          {/* RIGHT COLUMN: PER-SHELTER DYNAMIC RECOMMENDATION CARD */}
          <div className="card p-6 flex flex-col justify-between">
            {selectedShelter ? (
              <div>
                {/* Header with Title and Priority Score */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 grid place-items-center">
                      <BrainCircuit size={18} />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900">AI Recommendation</h4>
                      <div className="text-[11px] text-purple-700 font-semibold uppercase">
                        Rank #{selectedShelter.rank} Allocation Plan
                      </div>
                    </div>
                  </div>
                  {getPriorityBadge(selectedShelter.priority)}
                </div>

                {/* Target Shelter Info */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50/70 to-teal-50/50 border border-emerald-200/60 mt-3">
                  <div className="font-extrabold text-base text-slate-900">{selectedShelter.name}</div>
                  <div className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                    <MapPin size={13} className="text-emerald-700" />
                    <span>{selectedShelter.district}, {selectedShelter.state}</span>
                    <span className="mx-1">·</span>
                    <span>{selectedShelter.occupancy} evacuees</span>
                  </div>
                </div>

                {/* DYNAMIC CALCULATED RECOMMENDED DISPATCH PACKAGES */}
                <div className="mt-5">
                  <div className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2.5 flex items-center justify-between">
                    <span>Recommended Dispatch Package</span>
                    <span className="text-[10px] text-slate-400 font-normal">3-Day Buffer Buffer</span>
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center gap-2 font-semibold text-slate-800">
                        <Utensils size={16} className="text-amber-600" />
                        <span>Food Packets</span>
                      </div>
                      <b className="text-slate-900 font-bold">
                        {selectedShelter.recommendation.food.toLocaleString()} packets
                      </b>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center gap-2 font-semibold text-slate-800">
                        <Droplets size={16} className="text-blue-600" />
                        <span>Drinking Water</span>
                      </div>
                      <b className="text-slate-900 font-bold">
                        {selectedShelter.recommendation.water.toLocaleString()} Liters
                      </b>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center gap-2 font-semibold text-slate-800">
                        <Pill size={16} className="text-purple-600" />
                        <span>Medicine & First Aid</span>
                      </div>
                      <b className="text-slate-900 font-bold">
                        {selectedShelter.recommendation.medicine.toLocaleString()} units
                      </b>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center gap-2 font-semibold text-slate-800">
                        <BedDouble size={16} className="text-emerald-600" />
                        <span>Thermal Blankets</span>
                      </div>
                      <b className="text-slate-900 font-bold">
                        {selectedShelter.recommendation.blankets.toLocaleString()} pcs
                      </b>
                    </div>
                  </div>
                </div>

                {/* AI EXPLANATION / CONTRIBUTING FACTORS BREAKDOWN */}
                <div className="mt-5">
                  <div className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                    Key Drivers for Priority Score ({selectedShelter.priority}/100)
                  </div>
                  <div className="space-y-2">
                    {selectedShelter.factors.map((f, i) => (
                      <div key={i} className="p-2.5 rounded-xl bg-purple-50/60 border border-purple-100 text-xs">
                        <div className="flex items-center justify-between font-bold text-slate-800">
                          <span>{f.factor}</span>
                          <span className="text-purple-700 font-extrabold">{f.impact}</span>
                        </div>
                        <div className="text-slate-500 mt-0.5">{f.description}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-64 grid place-items-center text-sm text-slate-400">
                Select a shelter from the priority queue to view recommendation.
              </div>
            )}

            {/* ACTION BUTTONS */}
            {selectedShelter && (
              <div className="mt-6 pt-4 border-t border-slate-100 space-y-2">
                <button
                  onClick={() => setShowDispatchModal(true)}
                  className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold py-3 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-sm"
                >
                  <Truck size={17} />
                  <span>Approve & Dispatch Convoy</span>
                </button>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    onClick={() => setShowDispatchModal(true)}
                    className="border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold py-2 rounded-lg transition-all"
                  >
                    Modify Quantities
                  </button>
                  <button
                    onClick={() => setShowExplainModal(true)}
                    className="border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold py-2 rounded-lg transition-all"
                  >
                    Explain Algorithm
                  </button>
                </div>

                <div className="text-[11px] text-slate-400 text-center mt-3">
                  Model: XGBoost / Random Forest + Sphere Humanitarian Engine.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* DISPATCH CONFIRMATION / QUANTITY MODAL */}
        {showDispatchModal && selectedShelter && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl relative">
              <button
                onClick={() => setShowDispatchModal(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 grid place-items-center">
                  <Truck size={22} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Authorize Relief Convoy Dispatch</h3>
                  <div className="text-xs text-slate-500">Destination: {selectedShelter.name}</div>
                </div>
              </div>

              <form onSubmit={handleConfirmDispatch} className="mt-5 space-y-4 text-sm">
                <div className="p-3 bg-emerald-50 rounded-xl text-xs text-emerald-800 border border-emerald-200">
                  Recommended by AI based on {selectedShelter.occupancy} evacuees and current supply gaps. You can adjust final quantities before authorization.
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Food Packets</label>
                    <input
                      type="number"
                      value={dispatchFood}
                      onChange={(e) => setDispatchFood(Number(e.target.value))}
                      className="w-full mt-1 border border-slate-200 rounded-lg p-2 font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Water (Liters)</label>
                    <input
                      type="number"
                      value={dispatchWater}
                      onChange={(e) => setDispatchWater(Number(e.target.value))}
                      className="w-full mt-1 border border-slate-200 rounded-lg p-2 font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Medical Kits</label>
                    <input
                      type="number"
                      value={dispatchMedicine}
                      onChange={(e) => setDispatchMedicine(Number(e.target.value))}
                      className="w-full mt-1 border border-slate-200 rounded-lg p-2 font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Blankets (Pcs)</label>
                    <input
                      type="number"
                      value={dispatchBlankets}
                      onChange={(e) => setDispatchBlankets(Number(e.target.value))}
                      className="w-full mt-1 border border-slate-200 rounded-lg p-2 font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600">Dispatch Convoy Notes</label>
                  <textarea
                    rows={2}
                    value={dispatchNotes}
                    onChange={(e) => setDispatchNotes(e.target.value)}
                    placeholder="E.g., High tide route bypass, contact shelter lead Dr. Sneha upon arrival"
                    className="w-full mt-1 border border-slate-200 rounded-lg p-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowDispatchModal(false)}
                    className="px-4 py-2 border rounded-lg font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={dispatching}
                    className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-lg flex items-center gap-2 shadow"
                  >
                    <Send size={15} />
                    <span>{dispatching ? "Authorizing..." : "Confirm & Dispatch"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* SCORING EXPLANATION MODAL */}
        {showExplainModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl relative">
              <button
                onClick={() => setShowExplainModal(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 grid place-items-center">
                  <BrainCircuit size={22} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">MCDA AI Priority Algorithm</h3>
                  <div className="text-xs text-slate-500">How Shelter Scores (0–100) are Computed</div>
                </div>
              </div>

              <div className="mt-5 space-y-3 text-sm text-slate-700">
                <p>
                  ReliefSync evaluates relief urgency through <b>Multi-Criteria Decision Analysis (MCDA)</b> combining 4 weighted factors:
                </p>

                <div className="space-y-2 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                    <div>
                      <b className="text-slate-900">1. Supply Deficit Severity (35% Weight)</b>
                      <div className="text-slate-500">Shortage of water, food, and emergency medical kits compared to baseline.</div>
                    </div>
                    <span className="font-bold text-emerald-700">0–35 pts</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                    <div>
                      <b className="text-slate-900">2. Occupancy Pressure (25% Weight)</b>
                      <div className="text-slate-500">Current evacuees relative to total licensed shelter capacity.</div>
                    </div>
                    <span className="font-bold text-emerald-700">0–25 pts</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                    <div>
                      <b className="text-slate-900">3. District Disaster Hazard Threat (25% Weight)</b>
                      <div className="text-slate-500">CWC river level surges, IMD monsoon severity, and active flood alerts.</div>
                    </div>
                    <span className="font-bold text-emerald-700">0–25 pts</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                    <div>
                      <b className="text-slate-900">4. Nearby Citizen SOS Density (15% Weight)</b>
                      <div className="text-slate-500">Unresolved citizen emergency requests within proximity of the shelter.</div>
                    </div>
                    <span className="font-bold text-emerald-700">0–15 pts</span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-purple-50 text-purple-900 text-xs border border-purple-200">
                  <b>Human-in-the-Loop Safeguard:</b> Operations commanders can override any recommendation, adjust quantities, or reprioritize shelters manually at any time.
                </div>
              </div>

              <div className="mt-5 text-right">
                <button
                  onClick={() => setShowExplainModal(false)}
                  className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold"
                >
                  Close Explanation
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}
