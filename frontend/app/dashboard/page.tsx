'use client';

import { useEffect, useState } from 'react';
import { Shell } from '../../components/Shell';
import { Metric } from '../../components/Metric';
import {
  Activity,
  AlertTriangle,
  Boxes,
  BrainCircuit,
  MapPinned,
  Users,
  ShieldCheck,
  Compass,
  Briefcase,
  BedDouble,
  HeartHandshake,
  Truck,
  CheckCircle2,
  FileSpreadsheet,
  Radio,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';

type Disaster = {
  id: string;
  name: string;
  severity: string;
  status: string;
};

type Shelter = {
  id: string;
  name: string;
  capacity: number;
  occupancy: number;
  priority_score: number;
};

type Resource = {
  name: string;
  available: number;
  status: string;
  unit?: string;
};

type RequestItem = {
  id: string;
  citizen_name?: string;
  category?: string;
  severity: string;
  status: string;
};

type AlertItem = {
  id: string;
  title: string;
  message: string;
  score: number;
  hazard_type: string;
  radius_km: number;
  epicenter?: { district: string };
};

import CitizenDashboard from './citizen/page';
import { Broadcast5KmModal } from '../../components/Broadcast5KmModal';

export default function Dashboard() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [disasters, setDisasters] = useState<Disaster[]>([]);
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // 5 km SMS Broadcast Modal State (Super Admin)
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [broadcastDisasterId, setBroadcastDisasterId] = useState<string>('');

  function handleOpenBroadcast(disasterId?: string) {
    setBroadcastDisasterId(disasterId || '');
    setIsBroadcastModalOpen(true);
  }

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const u = localStorage.getItem('reliefsync_user');
        if (u) setCurrentUser(JSON.parse(u));
      } catch (e) {}
    }
  }, []);


  useEffect(() => {
    async function loadDashboard() {
      try {
        setLoading(true);
        setError('');

        const [
          disastersRes,
          sheltersRes,
          inventoryRes,
          requestsRes,
          alertsRes,
          analyticsRes,
        ] = await Promise.all([
          fetch('/api/disasters'),
          fetch('/api/shelters'),
          fetch('/api/inventory'),
          fetch('/api/emergency-requests'),
          fetch('/api/alerts'),
          fetch('/api/analytics'),
        ]);

        if (
          !disastersRes.ok ||
          !sheltersRes.ok ||
          !inventoryRes.ok ||
          !requestsRes.ok
        ) {
          throw new Error('Failed to fetch telemetry streams');
        }

        const [
          disastersData,
          sheltersData,
          inventoryData,
          requestsData,
          alertsData,
          analyticsData,
        ] = await Promise.all([
          disastersRes.json(),
          sheltersRes.json(),
          inventoryRes.json(),
          requestsRes.json(),
          alertsRes.json(),
          analyticsRes.json(),
        ]);

        setDisasters(disastersData.items || disastersData.data || []);
        setShelters(sheltersData.items || sheltersData.data || []);
        setResources(inventoryData.items || inventoryData.data || []);
        setRequests(requestsData.items || requestsData.data || []);
        setAlerts(alertsData.items || alertsData.data || []);
        setAnalytics(analyticsData);
      } catch (err) {
        console.error('Dashboard telemetry error:', err);
        setError(
          'Unable to reach live operational backend. Ensure FastAPI server is running on port 8000.'
        );
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  const activeDisasters = disasters.filter((d) => d.status === 'ACTIVE').length;
  const criticalShortages = resources.filter(
    (r) => r.status === 'Critical' || r.status === 'Out of Stock'
  ).length;

  if (currentUser?.role === 'citizen') {
    return <CitizenDashboard />;
  }

  return (
    <Shell
      title="National Incident Command Center"
      subtitle="Multi-hazard situational intelligence, 5km geofence monitoring, and inter-agency asset orchestration."
    >
      <div className="space-y-6 max-w-[1600px] mx-auto">
        {/* 1. ROLE PERSPECTIVE SWITCHER (Clean Minimalist Pills) */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-1 py-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Perspective:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href="/dashboard/citizen"
                className="px-3 py-1 rounded-full bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs border border-slate-200 shadow-2xs flex items-center gap-1.5 transition"
              >
                <Compass size={13} className="text-slate-500" />
                <span>Citizen</span>
              </Link>

              <Link
                href="/dashboard/volunteer"
                className="px-3 py-1 rounded-full bg-white hover:bg-orange-50 hover:text-orange-700 text-slate-700 font-medium text-xs border border-slate-200 shadow-2xs flex items-center gap-1.5 transition"
              >
                <Briefcase size={13} className="text-orange-500" />
                <span>Volunteer</span>
              </Link>

              <Link
                href="/dashboard/shelter"
                className="px-3 py-1 rounded-full bg-white hover:bg-sky-50 hover:text-sky-700 text-slate-700 font-medium text-xs border border-slate-200 shadow-2xs flex items-center gap-1.5 transition"
              >
                <BedDouble size={13} className="text-sky-500" />
                <span>Shelter Hub</span>
              </Link>

              <Link
                href="/donations"
                className="px-3 py-1 rounded-full bg-white hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 font-medium text-xs border border-slate-200 shadow-2xs flex items-center gap-1.5 transition"
              >
                <HeartHandshake size={13} className="text-emerald-500" />
                <span>Donor</span>
              </Link>

              <Link
                href="/distributions"
                className="px-3 py-1 rounded-full bg-white hover:bg-purple-50 hover:text-purple-700 text-slate-700 font-medium text-xs border border-slate-200 shadow-2xs flex items-center gap-1.5 transition"
              >
                <Truck size={13} className="text-purple-500" />
                <span>Logistics</span>
              </Link>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Live Telemetry Active · Thane Basin</span>
          </div>
        </div>

        {/* 2. 5 KM ACTIVE HAZARD GEOFENCE BANNER */}
        {alerts.length > 0 && (
          <div className="rounded-xl border border-red-200/90 bg-red-50/60 p-5 text-slate-900 flex flex-wrap items-center justify-between gap-4 shadow-xs">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-red-600 text-white shrink-0 flex items-center justify-center shadow-xs">
                <AlertTriangle size={20} strokeWidth={2} />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide uppercase bg-red-100 text-red-800 border border-red-200/80">
                    5.0 km Threat Zone
                  </span>
                  <h3 className="font-bold text-sm text-red-950">
                    {alerts[0].title}
                  </h3>
                </div>
                <p className="text-xs text-slate-600 mt-1 max-w-3xl leading-relaxed">
                  {alerts[0].message}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 ml-auto sm:ml-0">
              {(currentUser?.role === 'super_admin' || currentUser?.role === 'admin') && (
                <button
                  onClick={() => handleOpenBroadcast(disasters[0]?.id)}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-xs flex items-center gap-2 transition cursor-pointer"
                >
                  <Radio size={14} className="animate-pulse" />
                  <span>Broadcast 5km SMS</span>
                </button>
              )}

              <Link
                href="/risk-heatmap"
                className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold border border-slate-200 shadow-2xs flex items-center gap-1.5 transition"
              >
                <MapPinned size={14} className="text-slate-500" />
                <span>GIS Radar</span>
                <ArrowRight size={13} className="text-slate-400" />
              </Link>
            </div>
          </div>
        )}

        {/* API ERROR BANNER */}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 flex items-center gap-2">
            <AlertTriangle size={15} className="text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 3. MODERN 4-COLUMN KPI METRIC CARDS */}
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-5">
          <Metric
            label="Active Disaster Incidents"
            value={loading ? '...' : String(activeDisasters)}
            delta="+2 Critical Corridors"
            source="IMD & CWC Telemetry"
            icon={<AlertTriangle size={18} className="text-red-600" />}
          />

          <Metric
            label="Shelter Network Occupancy"
            value={loading ? '...' : `${analytics?.shelter_occupancy_rate ?? 63.5}%`}
            delta={`${analytics?.total_shelter_occupancy ?? 400}/${analytics?.total_shelter_capacity ?? 630} Beds`}
            source="Municipal EOC Sensors"
            icon={<BedDouble size={18} className="text-sky-600" />}
          />

          <Metric
            label="Evacuated & Sheltered"
            value={loading ? '...' : analytics?.people_helped ? String(analytics.people_helped.toLocaleString()) : '404'}
            delta="Verified Citizens"
            source="Shelter Intake Logs"
            icon={<Users size={18} className="text-emerald-600" />}
          />

          <Metric
            label="Critical Supply Deficits"
            value={loading ? '...' : String(criticalShortages)}
            delta="Action Required"
            source="NDRF Supply Fleet"
            icon={<Boxes size={18} className="text-orange-600" />}
          />
        </div>

        {/* 4. MAIN COMMAND GRID: DISASTER TELEMETRY & DISTRESS CALLS */}
        <div className="grid xl:grid-cols-5 gap-5">
          {/* ACTIVE DISASTER OPERATIONS */}
          <div className="card p-5 rounded-xl xl:col-span-3 flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center pb-3.5 border-b border-slate-100">
                <div>
                  <h2 className="font-bold text-sm text-slate-900 tracking-tight">
                    Active Multi-Hazard Operations
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Live ground incident telemetry & flood stage tracking
                  </p>
                </div>

                <Link
                  href="/risk-heatmap"
                  className="text-xs font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1 transition"
                >
                  <span>Open GIS Map</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              {/* INCIDENTS LIST */}
              <div className="mt-3.5 space-y-1.5 text-xs">
                {disasters.length === 0 && !loading && (
                  <div className="py-6 text-center text-slate-400">
                    No active disaster incidents currently logged.
                  </div>
                )}

                {disasters.map((disaster) => (
                  <div
                    key={disaster.id}
                    className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 hover:bg-slate-50 flex items-center justify-between gap-3 transition"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900">
                          {disaster.name}
                        </span>
                        <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase bg-red-50 text-red-700 border border-red-200/60">
                          {disaster.severity}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        Thane & Mumbai Coastal Corridor · Ulhas River Surge Warning
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {(currentUser?.role === 'super_admin' || currentUser?.role === 'admin') && (
                        <button
                          onClick={() => handleOpenBroadcast(disaster.id)}
                          className="px-2.5 py-1 rounded-md bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold border border-red-200/80 flex items-center gap-1 transition cursor-pointer"
                        >
                          <Radio size={12} />
                          <span>5km SMS</span>
                        </button>
                      )}

                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                        {disaster.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
              <span>Station: Ulhas Confluence</span>
              <span className="text-emerald-600 font-medium">Synced just now</span>
            </div>
          </div>

          {/* DISTRESS CALLS (SOS INGESTION) */}
          <div className="card p-5 rounded-xl xl:col-span-2 flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center pb-3.5 border-b border-slate-100">
                <div>
                  <h2 className="font-bold text-sm text-slate-900 tracking-tight">
                    Field SOS Distress Queue
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Real-time citizen rescue requests
                  </p>
                </div>
                <Link
                  href="/requests"
                  className="text-xs font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1 transition"
                >
                  <span>View All ({requests.length})</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              <div className="mt-3.5 space-y-1.5 text-xs">
                {requests.slice(0, 4).map((request) => (
                  <div
                    key={request.id}
                    className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 hover:bg-slate-50 flex items-center justify-between gap-3 transition"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-900">
                          {request.citizen_name || 'Citizen SOS'}
                        </span>
                        <span className="text-slate-400 text-xs">· {request.category || 'Rescue'}</span>
                      </div>
                      <div className="text-slate-500 text-xs mt-0.5">
                        Priority: <span className="font-medium text-slate-700">{request.severity}</span>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 border ${
                        request.status === 'RESOLVED'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : request.status === 'IN_PROGRESS'
                          ? 'bg-sky-50 text-sky-800 border-sky-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {request.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
              <span>Nearest Responder Protocol</span>
              <span className="text-slate-600 font-medium">48 Volunteers Active</span>
            </div>
          </div>
        </div>

        {/* 5. SECONDARY OPERATIONAL MODULES */}
        <div className="grid xl:grid-cols-3 gap-5">
          {/* SHELTER CAPACITIES */}
          <div className="card p-5 rounded-xl flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Shelter Occupancy
                </h3>
                <BedDouble className="text-sky-600" size={17} />
              </div>

              <div className="mt-3.5 space-y-3 text-xs">
                {shelters.slice(0, 3).map((s) => {
                  const pct = Math.round((s.occupancy / s.capacity) * 100);
                  return (
                    <div key={s.id} className="p-3 rounded-lg bg-slate-50/70 border border-slate-100">
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-slate-800">{s.name}</span>
                        <span className="text-slate-500 font-medium">
                          {s.occupancy}/{s.capacity} beds ({pct}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-200/80 h-2 rounded-full overflow-hidden mt-2">
                        <div
                          className={`h-full rounded-full transition-all ${pct > 85 ? 'bg-red-500' : 'bg-emerald-500'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <Link
              href="/shelters"
              className="mt-4 pt-3 border-t border-slate-100 text-center text-xs font-semibold text-orange-600 hover:text-orange-700 block transition"
            >
              Open Shelter Command Hub →
            </Link>
          </div>

          {/* INVENTORY DEFICITS */}
          <div className="card p-5 rounded-xl flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Critical Supplies
                </h3>
                <Boxes className="text-orange-600" size={17} />
              </div>

              <div className="mt-3.5 space-y-2.5 text-xs">
                {resources.slice(0, 4).map((r) => (
                  <div
                    key={r.name}
                    className="flex justify-between items-center py-1.5 border-b border-slate-100/80"
                  >
                    <span className="font-medium text-slate-700">{r.name}</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        r.status === 'Critical'
                          ? 'text-red-600'
                          : r.status === 'Low Stock'
                          ? 'text-orange-600'
                          : 'text-emerald-700'
                      }`}
                    >
                      {r.available.toLocaleString()} {r.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <Link
              href="/inventory"
              className="mt-4 pt-3 border-t border-slate-100 text-center text-xs font-semibold text-orange-600 hover:text-orange-700 block transition"
            >
              Open Supply Logistics Portal →
            </Link>
          </div>

          {/* SITUATION REPORT (SITREP) */}
          <div className="card p-5 rounded-xl flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Operational Summary
                </h3>
                <FileSpreadsheet className="text-slate-600" size={17} />
              </div>

              <div className="mt-3.5 p-3.5 bg-slate-900 rounded-lg text-slate-200 text-xs space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Distress Calls:</span>
                  <span className="font-bold text-orange-400">{analytics?.requests ?? 4} Active</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Shelter Capacity:</span>
                  <span className="font-bold text-sky-400">{analytics?.shelter_occupancy_rate ?? 63.5}% Filled</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Rations Dispatched:</span>
                  <span className="font-bold text-emerald-400">
                    {analytics?.resources_distributed ?? 2200} units
                  </span>
                </div>
              </div>
            </div>

            <Link
              href="/analytics"
              className="mt-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs text-center block transition shadow-xs"
            >
              Generate Full SitRep →
            </Link>
          </div>
        </div>
      </div>

      {/* 5 KM EMERGENCY SMS BROADCAST MODAL (SUPERADMIN ONLY) */}
      <Broadcast5KmModal
        isOpen={isBroadcastModalOpen}
        onClose={() => setIsBroadcastModalOpen(false)}
        initialDisasterId={broadcastDisasterId}
      />
    </Shell>
  );
}