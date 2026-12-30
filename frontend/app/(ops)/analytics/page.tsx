"use client";

import { useEffect, useState } from "react";
import { Shell } from "../../../components/Shell";
import {
  BarChart3,
  TrendingUp,
  Download,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Users,
  ShieldAlert,
  Boxes,
  FileSpreadsheet,
  Clock,
  HeartHandshake,
} from "lucide-react";

type AnalyticsData = {
  requests: number;
  resolved: number;
  pending: number;
  in_progress: number;
  active_disasters: number;
  shelters_count: number;
  total_shelter_capacity: number;
  total_shelter_occupancy: number;
  shelter_occupancy_rate: number;
  volunteers_total: number;
  volunteers_on_duty: number;
  volunteers_available: number;
  resources_distributed: number;
  people_helped: number;
  total_donations_inr: number;
  critical_inventory_items: number;
  active_alerts_count: number;
};

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState(false);

  async function loadAnalytics() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/analytics");
      if (!res.ok) throw new Error("Failed to load analytics data");
      const json = await res.json();
      setData(json);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to load live metrics");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAnalytics();
  }, []);

  async function handleDownloadSITREP() {
    setDownloading(true);
    try {
      const res = await fetch("/api/reports/sitrep/csv");
      if (!res.ok) throw new Error("Failed to generate SITREP report");
      const json = await res.json();
      const csvContent = json.csv_content;
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", json.filename || "ReliefSync_SITREP.csv");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err: any) {
      alert(err.message || "Could not download SITREP");
    } finally {
      setDownloading(false);
    }
  }

  const resolutionRate =
    data && data.requests > 0 ? Math.round((data.resolved / data.requests) * 100) : 0;

  return (
    <Shell
      title="Intelligence, Analytics & SITREP Reports"
      subtitle="Operational key performance indicators, resource burn rates, and exportable situation reports for decision-makers."
    >
      <div className="space-y-6">
        {/* HEADER CONTROLS */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Autonomous KPI Metrics Engine
            </div>
            <div className="text-sm font-semibold text-slate-800 mt-0.5">
              Live calculated from MongoDB active disaster collections
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadAnalytics}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh Metrics
            </button>
            <button
              onClick={handleDownloadSITREP}
              disabled={downloading}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 flex items-center gap-2 shadow-sm"
            >
              <FileSpreadsheet size={15} />
              {downloading ? "Generating..." : "Download Official SITREP (CSV)"}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center gap-3">
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* PRIMARY METRICS GRID */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Distress Resolution Rate</span>
              <CheckCircle2 size={18} className="text-emerald-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900">{resolutionRate}%</span>
              <span className="text-xs font-semibold text-emerald-600">
                {data?.resolved || 0} / {data?.requests || 0}
              </span>
            </div>
            <div className="mt-2 w-full bg-slate-100 h-2 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${resolutionRate}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Shelter Occupancy Load</span>
              <Users size={18} className="text-blue-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900">
                {data?.shelter_occupancy_rate ?? 0}%
              </span>
              <span className="text-xs text-slate-500">
                {data?.total_shelter_occupancy} / {data?.total_shelter_capacity} beds
              </span>
            </div>
            <div className="mt-2 w-full bg-slate-100 h-2 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-300"
                style={{ width: `${Math.min(100, data?.shelter_occupancy_rate || 0)}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Volunteer Mobilization</span>
              <TrendingUp size={18} className="text-purple-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900">
                {data?.volunteers_on_duty ?? 0}
              </span>
              <span className="text-xs text-purple-700 font-semibold">
                / {data?.volunteers_total ?? 0} on-duty
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {data?.volunteers_available ?? 0} standby in Thane
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">People Rescued & Sheltered</span>
              <HeartHandshake size={18} className="text-emerald-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-emerald-600">
                {data?.people_helped ? data.people_helped.toLocaleString() : "—"}
              </span>
              <span className="text-xs text-slate-500">Lives impacted</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">Direct humanitarian impact</p>
          </div>
        </div>

        {/* DETAILED KPIS SECTION */}
        <div className="grid md:grid-cols-2 gap-5">
          {/* Operations Breakdown */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
              <Clock size={18} className="text-slate-600" />
              Emergency Response Pipeline
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Current state machine distribution of citizen distress calls.
            </p>

            <div className="mt-5 space-y-3 text-xs">
              <div>
                <div className="flex justify-between font-semibold text-slate-700 mb-1">
                  <span>Pending Triage & Verification</span>
                  <span className="text-orange-600 font-bold">{data?.pending ?? 0} requests</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-orange-500"
                    style={{
                      width: `${data && data.requests > 0 ? (data.pending / data.requests) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-semibold text-slate-700 mb-1">
                  <span>In-Progress Volunteer Field Response</span>
                  <span className="text-blue-600 font-bold">{data?.in_progress ?? 0} requests</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600"
                    style={{
                      width: `${data && data.requests > 0 ? (data.in_progress / data.requests) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-semibold text-slate-700 mb-1">
                  <span>Resolved / Safe Handover Completed</span>
                  <span className="text-emerald-600 font-bold">{data?.resolved ?? 0} requests</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600"
                    style={{
                      width: `${data && data.requests > 0 ? (data.resolved / data.requests) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Supply & Resource Health */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
              <Boxes size={18} className="text-slate-600" />
              Supply Chain & Logistics Health
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Central warehouse balances and monetary donation reserve.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3.5 text-xs">
              <div className="p-3.5 rounded-xl border border-slate-100 bg-slate-50">
                <span className="text-slate-500 text-[11px]">Resources Distributed</span>
                <div className="text-xl font-black text-slate-900 mt-1">
                  {data?.resources_distributed ? data.resources_distributed.toLocaleString() : 0}
                </div>
                <span className="text-[10px] text-slate-400">Total units delivered</span>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-100 bg-slate-50">
                <span className="text-slate-500 text-[11px]">Critical Stock Deficits</span>
                <div className="text-xl font-black text-red-600 mt-1">
                  {data?.critical_inventory_items ?? 0}
                </div>
                <span className="text-[10px] text-red-500">Items below minimum</span>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-100 bg-slate-50">
                <span className="text-slate-500 text-[11px]">Total Monetary Fund</span>
                <div className="text-xl font-black text-blue-700 mt-1">
                  ₹{data?.total_donations_inr ? data.total_donations_inr.toLocaleString("en-IN") : "0"}
                </div>
                <span className="text-[10px] text-slate-400">Verified donations</span>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-100 bg-slate-50">
                <span className="text-slate-500 text-[11px]">Active 5 km Hazard Zones</span>
                <div className="text-xl font-black text-orange-600 mt-1">
                  {data?.active_alerts_count ?? 0}
                </div>
                <span className="text-[10px] text-orange-600">Perimeters monitored</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}
