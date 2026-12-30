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
  ArrowUpRight,
  Sparkles,
  Layers,
  ChevronRight,
  Info,
  ShieldCheck,
} from "lucide-react";

type ResourceKey = "Food" | "Water" | "Medicine" | "Blankets";

interface ResourceDetail {
  unit: string;
  stock: string;
  stock_num: number;
  demand: string;
  demand_num: number;
  short: string;
  short_num: number;
  daily_burn: number;
  days_left: number;
  status: "CRITICAL" | "WARNING" | "STABLE";
  suggested_procure: number;
  redistribution: number;
}

interface TimelinePoint {
  day: number;
  label: string;
  food_demand: number;
  food_upper: number;
  food_lower: number;
  water_demand: number;
  water_upper: number;
  water_lower: number;
  med_demand: number;
  med_upper: number;
  med_lower: number;
  remaining_food_stock: number;
  remaining_water_stock: number;
}

interface ShelterPrediction {
  id: string;
  name: string;
  district: string;
  capacity: number;
  occupancy: number;
  occupancy_rate: number;
  overall_status: "CRITICAL" | "WARNING" | "STABLE";
  risk_multiplier?: number;
  resources: Record<ResourceKey, ResourceDetail>;
  timeline: TimelinePoint[];
  ai_insight: string;
}

export default function DemandPredictionPage() {
  const [selectedShelterId, setSelectedShelterId] = useState<string>("all");
  const [days, setDays] = useState<number>(7);
  const [activeResource, setActiveResource] = useState<ResourceKey>("Food");
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const [sheltersList, setSheltersList] = useState<ShelterPrediction[]>([]);
  const [aggregateView, setAggregateView] = useState<ShelterPrediction | null>(null);
  const [selectedView, setSelectedView] = useState<ShelterPrediction | null>(null);
  const [hoveredPointIndex, setHoveredPointIndex] = useState<number | null>(null);

  async function fetchDemandData(shelterId: string = selectedShelterId, horizonDays: number = days) {
    setError("");
    try {
      const res = await fetch(`/api/ai/demand-prediction?shelter_id=${encodeURIComponent(shelterId)}&days=${horizonDays}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch demand forecast`);
      const json = await res.json();

      setSheltersList(json.shelters || []);
      setAggregateView(json.aggregate || null);
      setSelectedView(json.selected || json.aggregate || null);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to load demand predictions");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    fetchDemandData(selectedShelterId, days);
  }, [selectedShelterId, days]);

  function handleRefresh() {
    setRefreshing(true);
    fetchDemandData(selectedShelterId, days);
  }

  // Active resource detail for current selected view
  const currentResourceData = useMemo(() => {
    if (!selectedView || !selectedView.resources) return null;
    return selectedView.resources[activeResource] || null;
  }, [selectedView, activeResource]);

  // Compute SVG chart coordinates based on timeline points
  const chartData = useMemo(() => {
    if (!selectedView || !selectedView.timeline || selectedView.timeline.length === 0) return null;
    const timeline = selectedView.timeline;

    const values = timeline.map((pt) => {
      if (activeResource === "Food") return { demand: pt.food_demand, upper: pt.food_upper, lower: pt.food_lower, stock: pt.remaining_food_stock };
      if (activeResource === "Water") return { demand: pt.water_demand, upper: pt.water_upper, lower: pt.water_lower, stock: pt.remaining_water_stock };
      if (activeResource === "Medicine") return { demand: pt.med_demand, upper: pt.med_upper, lower: pt.med_lower, stock: pt.med_demand * 0.7 };
      return { demand: pt.food_demand * 0.1, upper: pt.food_upper * 0.1, lower: pt.food_lower * 0.1, stock: pt.remaining_food_stock * 0.1 };
    });

    const maxVal = Math.max(...values.map((v) => Math.max(v.upper, v.stock)), 100);
    const minVal = 0;

    const width = 640;
    const height = 220;
    const padX = 40;
    const padY = 25;

    const getX = (idx: number) => padX + (idx / Math.max(1, timeline.length - 1)) * (width - 2 * padX);
    const getY = (val: number) => height - padY - ((val - minVal) / (maxVal - minVal)) * (height - 2 * padY);

    const demandPoints = values.map((v, i) => `${getX(i)},${getY(v.demand)}`).join(" ");
    const upperPoints = values.map((v, i) => `${getX(i)},${getY(v.upper)}`);
    const lowerPoints = [...values].reverse().map((v, i) => `${getX(values.length - 1 - i)},${getY(v.lower)}`);
    const areaPoints = [...upperPoints, ...lowerPoints].join(" ");
    const stockPoints = values.map((v, i) => `${getX(i)},${getY(v.stock)}`).join(" ");

    return {
      width,
      height,
      timeline,
      values,
      maxVal,
      demandPoints,
      areaPoints,
      stockPoints,
      coords: values.map((v, i) => ({ x: getX(i), yDemand: getY(v.demand), yStock: getY(v.stock), ...v })),
    };
  }, [selectedView, activeResource]);

  const resourceIcon = (res: ResourceKey) => {
    switch (res) {
      case "Food":
        return <Utensils size={18} />;
      case "Water":
        return <Droplets size={18} />;
      case "Medicine":
        return <Pill size={18} />;
      case "Blankets":
        return <BedDouble size={18} />;
    }
  };

  const getStatusBadge = (status: "CRITICAL" | "WARNING" | "STABLE") => {
    switch (status) {
      case "CRITICAL":
        return <span className="status bg-red-100 text-red-700 font-bold border border-red-200">CRITICAL DEFICIT</span>;
      case "WARNING":
        return <span className="status bg-amber-100 text-amber-700 font-bold border border-amber-200">WARNING MARGIN</span>;
      default:
        return <span className="status bg-emerald-100 text-emerald-800 font-bold border border-emerald-200">STABLE BUFFER</span>;
    }
  };

  return (
    <Shell
      title="AI Demand Prediction & Stock Forecaster"
      subtitle="Per-shelter adaptive burn rates, Sphere humanitarian standard projections, and dynamic supply gap alerts."
    >
      <div className="space-y-6">
        {/* TOP CONTROLS BAR */}
        <div className="card p-5 text-slate-900 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-700">
                <BrainCircuit size={15} />
                <span>Multi-Horizon Predictive AI</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
              </div>
              <h2 className="text-2xl font-black mt-1 text-slate-900">Shelter-Wise Demand Forecasting</h2>
              <p className="text-slate-600 text-sm mt-1 max-w-2xl">
                Select any individual shelter to evaluate its unique population pressure, localized disaster hazard, and daily burn rate, or view consolidated network requirements.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Shelter Selector Dropdown */}
              <div className="flex flex-col">
                <label className="text-[11px] font-bold text-slate-700 uppercase mb-1">Target Shelter</label>
                <select
                  value={selectedShelterId}
                  onChange={(e) => setSelectedShelterId(e.target.value)}
                  className="bg-emerald-900/90 border border-emerald-500/40 text-white font-medium text-sm rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                >
                  <option value="all">🌐 All Shelters (Network Aggregate)</option>
                  {sheltersList.map((s) => (
                    <option key={s.id} value={s.id}>
                      📍 {s.name} ({s.occupancy} evacuees - {s.district})
                    </option>
                  ))}
                </select>
              </div>

              {/* Time Horizon Selector */}
              <div className="flex flex-col">
                <label className="text-[11px] font-bold text-slate-700 uppercase mb-1">Horizon</label>
                <div className="inline-flex rounded-xl bg-emerald-900/80 p-1 border border-emerald-500/40">
                  {[1, 3, 7, 14, 30].map((d) => (
                    <button
                      key={d}
                      onClick={() => setDays(d)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                        days === d
                          ? "bg-emerald-500 text-emerald-950 shadow-sm"
                          : "text-emerald-200 hover:text-white"
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>

              {/* Refresh Button */}
              <div className="flex flex-col justify-end">
                <button
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="mt-5 p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 flex items-center gap-2 text-xs font-bold transition-all"
                  title="Recalculate live forecasts"
                >
                  <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              </div>
            </div>
          </div>

          {/* ACTIVE SHELTER CONTEXT STRIP */}
          {selectedView && (
            <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <span className="font-bold text-slate-900 text-sm">
                  {selectedView.id === "all" ? "Consolidated Relief Network" : selectedView.name}
                </span>
                <span className="text-emerald-700 font-semibold flex items-center gap-1">
                  <MapPin size={13} /> {selectedView.district}
                </span>
                <span className="text-slate-700 font-medium flex items-center gap-1">
                  <Users size={13} /> {selectedView.occupancy.toLocaleString()} evacuees ({selectedView.occupancy_rate}% capacity)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-600 font-semibold">Status:</span>
                {getStatusBadge(selectedView.overall_status)}
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="card p-4 bg-red-50 border-red-200 text-red-800 flex items-center gap-3 text-sm">
            <AlertTriangle className="text-red-600 shrink-0" size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* RESOURCE TAB SELECTOR */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {(["Food", "Water", "Medicine", "Blankets"] as ResourceKey[]).map((r) => {
              const resStatus = selectedView?.resources?.[r]?.status;
              const isSelected = activeResource === r;
              return (
                <button
                  key={r}
                  onClick={() => setActiveResource(r)}
                  className={`px-4 py-2.5 rounded-xl border font-bold text-sm flex items-center gap-2.5 transition-all shadow-sm ${
                    isSelected
                      ? "bg-emerald-700 text-white border-emerald-700 shadow-emerald-700/20 shadow-md"
                      : "bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50"
                  }`}
                >
                  {resourceIcon(r)}
                  <span>{r}</span>
                  {resStatus && (
                    <span
                      className={`w-2 h-2 rounded-full ${
                        resStatus === "CRITICAL"
                          ? "bg-red-500 ring-2 ring-red-200"
                          : resStatus === "WARNING"
                          ? "bg-amber-400"
                          : "bg-emerald-400"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="text-xs text-slate-500 flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
            <Sparkles size={14} className="text-emerald-600" />
            <span>Sphere Standard: {activeResource === "Food" ? "3 meals/day" : activeResource === "Water" ? "5L/day" : activeResource === "Medicine" ? "0.35 kits/day" : "1 blanket/person"}</span>
          </div>
        </div>

        {/* METRICS CARDS ROW */}
        {currentResourceData && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="card p-5 relative overflow-hidden">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Current Stock at Shelter
              </div>
              <div className="metric mt-2 text-slate-900">
                {currentResourceData.stock}
              </div>
              <div className="mt-2 text-xs text-slate-500 flex items-center gap-1">
                <Package size={14} className="text-slate-400" />
                <span>Available immediately on premises</span>
              </div>
              <div className="absolute top-4 right-4 w-10 h-10 rounded-xl bg-slate-100 grid place-items-center text-slate-600">
                <Package size={20} />
              </div>
            </div>

            <div className="card p-5 relative overflow-hidden">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Predicted {days}-Day Demand
              </div>
              <div className="metric mt-2 text-blue-700">
                {currentResourceData.demand}
              </div>
              <div className="mt-2 text-xs text-slate-500 flex items-center gap-1">
                <TrendingUp size={14} className="text-blue-600" />
                <span>Burn rate: ~{currentResourceData.daily_burn.toLocaleString()} / day</span>
              </div>
              <div className="absolute top-4 right-4 w-10 h-10 rounded-xl bg-blue-50 grid place-items-center text-blue-600">
                <TrendingUp size={20} />
              </div>
            </div>

            <div className={`card p-5 relative overflow-hidden ${currentResourceData.short_num > 0 ? "border-red-200 bg-red-50/20" : ""}`}>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Projected Shortage Gap
              </div>
              <div className={`metric mt-2 ${currentResourceData.short_num > 0 ? "text-red-600" : "text-emerald-700"}`}>
                {currentResourceData.short}
              </div>
              <div className="mt-2 text-xs font-medium">
                {currentResourceData.short_num > 0 ? (
                  <span className="text-red-600 flex items-center gap-1">
                    <AlertTriangle size={14} /> Immediate replenishment required
                  </span>
                ) : (
                  <span className="text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 size={14} /> Buffer surplus maintains safety
                  </span>
                )}
              </div>
              <div className={`absolute top-4 right-4 w-10 h-10 rounded-xl grid place-items-center ${currentResourceData.short_num > 0 ? "bg-red-100 text-red-600" : "bg-emerald-100 text-emerald-700"}`}>
                <AlertTriangle size={20} />
              </div>
            </div>

            <div className="card p-5 relative overflow-hidden">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Days of Supply Remaining
              </div>
              <div className={`metric mt-2 ${currentResourceData.days_left <= 2.5 ? "text-red-600" : currentResourceData.days_left <= 5 ? "text-amber-600" : "text-emerald-700"}`}>
                {currentResourceData.days_left >= 99 ? "Ample" : `${currentResourceData.days_left} Days`}
              </div>
              <div className="mt-2 text-xs text-slate-500 flex items-center gap-1">
                <Clock size={14} className="text-slate-400" />
                <span>At current population consumption</span>
              </div>
              <div className="absolute top-4 right-4 w-10 h-10 rounded-xl bg-purple-50 grid place-items-center text-purple-600">
                <Clock size={20} />
              </div>
            </div>
          </div>
        )}

        {/* MAIN VISUALIZATION & AI INSIGHT GRID */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* FORECAST CURVE CHART */}
          <div className="card p-6 xl:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                  <span>{activeResource} Cumulative Demand vs Stock Burn-Down</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Dynamic {days}-day trajectory for {selectedView?.name || "Selected Shelter"} with Prophet 90% confidence bands.
                </p>
              </div>

              <div className="flex items-center gap-4 text-xs font-semibold">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-blue-600 inline-block"></span>
                  <span className="text-slate-600">Expected Demand</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-red-500 inline-block"></span>
                  <span className="text-slate-600">Remaining Stock</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 bg-blue-100 rounded inline-block"></span>
                  <span className="text-slate-600">Confidence Band</span>
                </div>
              </div>
            </div>

            {/* SVG Chart Container */}
            <div className="h-80 w-full rounded-2xl bg-slate-50 border border-slate-200/80 p-4 relative overflow-hidden flex flex-col justify-between">
              {chartData ? (
                <div className="relative w-full h-full">
                  {/* Grid lines */}
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-40">
                    <div className="border-b border-dashed border-slate-300 w-full"></div>
                    <div className="border-b border-dashed border-slate-300 w-full"></div>
                    <div className="border-b border-dashed border-slate-300 w-full"></div>
                    <div className="border-b border-slate-300 w-full"></div>
                  </div>

                  <svg
                    viewBox={`0 0 ${chartData.width} ${chartData.height}`}
                    className="w-full h-full overflow-visible"
                    preserveAspectRatio="none"
                  >
                    {/* Confidence Band Area */}
                    <polygon
                      points={chartData.areaPoints}
                      fill="rgba(37, 99, 235, 0.12)"
                      stroke="none"
                    />

                    {/* Expected Demand Line */}
                    <polyline
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={chartData.demandPoints}
                    />

                    {/* Stock Burn-Down Line */}
                    <polyline
                      fill="none"
                      stroke="#ef4444"
                      strokeWidth="2.5"
                      strokeDasharray="6 4"
                      strokeLinecap="round"
                      points={chartData.stockPoints}
                    />

                    {/* Interactive points */}
                    {chartData.coords.map((pt, idx) => (
                      <g key={idx}>
                        <circle
                          cx={pt.x}
                          cy={pt.yDemand}
                          r={hoveredPointIndex === idx ? 6 : 4}
                          className="fill-blue-600 stroke-white stroke-2 cursor-pointer transition-all hover:scale-125"
                          onMouseEnter={() => setHoveredPointIndex(idx)}
                          onMouseLeave={() => setHoveredPointIndex(null)}
                        />
                      </g>
                    ))}
                  </svg>

                  {/* Tooltip on Hover */}
                  {hoveredPointIndex !== null && chartData.coords[hoveredPointIndex] && (
                    <div
                      className="absolute bg-slate-900 text-white text-xs rounded-xl p-3 shadow-xl pointer-events-none z-10 -translate-x-1/2 -translate-y-full mb-3"
                      style={{
                        left: `${(chartData.coords[hoveredPointIndex].x / chartData.width) * 100}%`,
                        top: `${(chartData.coords[hoveredPointIndex].yDemand / chartData.height) * 100}%`,
                      }}
                    >
                      <div className="font-bold text-emerald-400">Day {chartData.timeline[hoveredPointIndex].day}</div>
                      <div className="mt-1">Demand: {chartData.coords[hoveredPointIndex].demand.toLocaleString()} units</div>
                      <div>Stock Remaining: {chartData.coords[hoveredPointIndex].stock.toLocaleString()} units</div>
                    </div>
                  )}

                  {/* Bottom Day Axis Labels */}
                  <div className="absolute -bottom-1 left-8 right-8 flex justify-between text-[11px] font-bold text-slate-400">
                    {chartData.timeline.map((pt, i) => (
                      <span key={i}>D{pt.day}</span>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="h-full grid place-items-center text-sm text-slate-400">
                  Loading forecast time series...
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <Info size={14} className="text-slate-400" />
                Dotted red curve illustrates depletion trajectory without additional supply dispatches.
              </span>
              <span className="font-semibold text-slate-600">
                Peak Consumption: Day {days}
              </span>
            </div>
          </div>

          {/* AI FORECAST INSIGHT & RECOMMENDATIONS */}
          <div className="card p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-purple-700">
                <div className="w-8 h-8 rounded-lg bg-purple-100 grid place-items-center">
                  <BrainCircuit size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">AI Predictive Intelligence</h3>
                  <div className="text-[11px] text-purple-700 font-semibold uppercase tracking-wider">
                    Contextual Analysis
                  </div>
                </div>
              </div>

              {/* Dynamic Narrative from Backend */}
              <div className="mt-4 p-4 rounded-xl bg-purple-50/70 border border-purple-100 text-slate-700 text-sm leading-relaxed">
                {selectedView?.ai_insight || "Calculating contextual demand metrics..."}
              </div>

              {/* Key Recommended Action Items */}
              {currentResourceData && (
                <div className="mt-5 space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 text-sm">
                    <span className="text-slate-600">Urgency Assessment</span>
                    {getStatusBadge(currentResourceData.status)}
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 text-sm">
                    <span className="text-slate-600">Suggested Procurement</span>
                    <b className="text-slate-900 font-bold">
                      {currentResourceData.suggested_procure > 0
                        ? `${currentResourceData.suggested_procure.toLocaleString()} ${currentResourceData.unit}`
                        : "0 units (Covered)"}
                    </b>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 text-sm">
                    <span className="text-slate-600">Inter-Shelter Transfer</span>
                    <b className="text-emerald-700 font-bold">
                      {currentResourceData.redistribution > 0
                        ? `${currentResourceData.redistribution.toLocaleString()} ${currentResourceData.unit} surplus`
                        : "No surplus to transfer"}
                    </b>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 text-sm">
                    <span className="text-slate-600">Hazard Surge Buffer</span>
                    <b className="text-blue-700 font-bold">
                      +{Math.round(((selectedView?.risk_multiplier || 1.15) - 1.0) * 100)}% weather allowance
                    </b>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 text-[11px] text-slate-400 flex items-center justify-between">
              <span>Model: LSTM/Prophet-compatible engine</span>
              <span className="text-emerald-600 font-bold">● Active Telemetry</span>
            </div>
          </div>
        </div>

        {/* COMPARATIVE PER-SHELTER DEMAND TABLE */}
        <div className="card p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                <Layers size={18} className="text-emerald-700" />
                <span>All Shelters Demand Comparison Matrix ({days}-Day Forecast)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Real-time breakdown of current occupancy and predicted requirements across all verified relief shelters.
              </p>
            </div>

            <button
              onClick={() => setSelectedShelterId("all")}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all ${
                selectedShelterId === "all"
                  ? "bg-emerald-700 text-white border-emerald-700"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              Reset to Network Consolidated
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase tracking-wider bg-slate-50/60">
                  <th className="p-3 font-semibold">Shelter Name</th>
                  <th className="p-3 font-semibold">District</th>
                  <th className="p-3 font-semibold">Occupancy</th>
                  <th className="p-3 font-semibold">Food Req.</th>
                  <th className="p-3 font-semibold">Water Req.</th>
                  <th className="p-3 font-semibold">Medicine Req.</th>
                  <th className="p-3 font-semibold">Overall Urgency</th>
                  <th className="p-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sheltersList.map((shelter) => {
                  const isCurrent = selectedShelterId === shelter.id;
                  const fData = shelter.resources?.Food;
                  const wData = shelter.resources?.Water;
                  const mData = shelter.resources?.Medicine;

                  return (
                    <tr
                      key={shelter.id}
                      className={`hover:bg-emerald-50/40 transition-colors ${
                        isCurrent ? "bg-emerald-50/70 font-medium" : ""
                      }`}
                    >
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{shelter.name}</div>
                        <div className="text-xs text-slate-400">ID: {shelter.id}</div>
                      </td>
                      <td className="p-3">
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <MapPin size={13} className="text-slate-400" />
                          {shelter.district}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-800">
                          {shelter.occupancy} / {shelter.capacity}
                        </div>
                        <div className="w-24 bg-slate-200 h-1.5 rounded-full overflow-hidden mt-1">
                          <div
                            className={`h-full ${
                              shelter.occupancy_rate >= 80 ? "bg-red-500" : "bg-emerald-600"
                            }`}
                            style={{ width: `${Math.min(100, shelter.occupancy_rate)}%` }}
                          />
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-800">{fData?.demand || "—"}</div>
                        <div className={`text-[11px] ${fData?.status === "CRITICAL" ? "text-red-600 font-bold" : "text-slate-500"}`}>
                          Short: {fData?.short || "0"}
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-800">{wData?.demand || "—"}</div>
                        <div className={`text-[11px] ${wData?.status === "CRITICAL" ? "text-red-600 font-bold" : "text-slate-500"}`}>
                          Short: {wData?.short || "0"}
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-800">{mData?.demand || "—"}</div>
                        <div className={`text-[11px] ${mData?.status === "CRITICAL" ? "text-red-600 font-bold" : "text-slate-500"}`}>
                          Short: {mData?.short || "0"}
                        </div>
                      </td>
                      <td className="p-3">{getStatusBadge(shelter.overall_status)}</td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => setSelectedShelterId(shelter.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1 ${
                            isCurrent
                              ? "bg-emerald-700 text-white"
                              : "bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-emerald-900"
                          }`}
                        >
                          <span>{isCurrent ? "Viewing" : "Analyze"}</span>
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
      </div>
    </Shell>
  );
}
