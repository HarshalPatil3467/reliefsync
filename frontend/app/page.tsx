import Link from 'next/link';
import {
  ArrowRight,
  BrainCircuit,
  MapPinned,
  Boxes,
  ShieldAlert,
  Radio,
  Activity,
  ShieldCheck,
  Compass,
} from 'lucide-react';

export default function Home() {
  return (
    <main className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col justify-between">
      {/* 1. TOP TELEMETRY STRIP */}
      <div className="h-8 bg-[#070D18] border-b border-slate-800 text-slate-400 px-6 lg:px-14 flex items-center justify-between text-[11px] font-mono select-none">
        <div className="flex items-center gap-2 text-emerald-400 font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
          <span>LIVE COMMAND NETWORK ACTIVE</span>
          <span className="text-slate-700 hidden sm:inline">|</span>
          <span className="text-slate-400 hidden sm:inline">5KM GEOFENCED SMS ALERT GATEWAY READY</span>
        </div>
        <div className="font-mono text-[10px] text-slate-500 hidden md:block">
          FEEDS: IMD · CWC · INCOIS · USGS · OPEN-METEO
        </div>
      </div>

      {/* 2. HEADER */}
      <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 lg:px-14 sticky top-0 z-30 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-[#0B1120] text-orange-500 border border-slate-800 grid place-items-center shadow-xs">
            <ShieldAlert size={18} strokeWidth={2} />
          </div>
          <div>
            <div className="text-base font-black tracking-tight text-slate-900 flex items-center gap-2">
              RELIEFSYNC
              <span className="text-[10px] font-mono font-bold text-orange-600 bg-orange-50 border border-orange-300 px-1.5 py-0.2 rounded">
                EOC
              </span>
            </div>
            <div className="text-[9px] font-mono text-slate-500 tracking-wider">
              CIVIC DISASTER COMMAND PLATFORM
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/login"
            className="px-4 py-1.5 rounded-md border border-slate-300 text-slate-800 font-bold text-xs hover:bg-slate-50 transition font-mono"
          >
            LOGIN
          </Link>
          <Link
            href="/register"
            className="px-4 py-1.5 rounded-md bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-xs transition font-mono"
          >
            REGISTER
          </Link>
        </div>
      </header>

      {/* 3. HERO SECTION (DEEP TACTICAL OBSIDIAN CANVAS) */}
      <section className="bg-[#0B1120] text-white py-16 lg:py-24 px-6 lg:px-14 border-b border-slate-800 relative overflow-hidden tactical-grid">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 items-center relative z-10">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 bg-orange-950/80 border border-orange-800 px-3 py-1 rounded text-orange-300 text-[11px] font-mono font-semibold">
              <Radio size={13} className="text-orange-400" />
              <span>MISSION-CRITICAL EMERGENCY OPERATIONS CENTER</span>
            </div>

            <h1 className="text-4xl lg:text-6xl font-black leading-tight tracking-tight mt-5">
              Precision Disaster Intel.<br />
              <span className="text-orange-500">Autonomous 5km Alerting.</span>
            </h1>

            <p className="text-sm lg:text-base text-slate-300 mt-4 max-w-xl leading-relaxed">
              ReliefSync fuses real-time river telemetry, multi-hazard risk ensembles, and automated Indian telecom batch SMS broadcasts to safeguard citizens within critical 5 km flood and disaster perimeters.
            </p>

            <div className="flex flex-wrap gap-3 mt-7 font-mono text-xs">
              <Link
                href="/login"
                className="bg-orange-600 hover:bg-orange-500 text-white px-5 py-3 rounded-md font-bold flex items-center gap-2 shadow-xs transition"
              >
                <span>LOGIN TO PORTAL</span>
                <ArrowRight size={15} />
              </Link>
              <Link
                href="/register"
                className="border border-slate-700 hover:border-slate-500 bg-slate-900/80 px-5 py-3 rounded-md font-bold text-slate-200 transition flex items-center gap-2"
              >
                <Compass size={14} className="text-orange-400" />
                <span>CITIZEN / VOLUNTEER REGISTRATION</span>
              </Link>
            </div>
          </div>

          {/* TELEMETRY RADAR SIMULATION CARD */}
          <div className="lg:col-span-5 card p-4 rounded-md bg-[#070D18] border border-slate-800 text-slate-200 shadow-md">
            <div className="flex justify-between items-center pb-2.5 border-b border-slate-800 text-[11px] font-mono text-slate-400">
              <span className="text-orange-400 font-bold">● ACTIVE 5KM INCIDENT TELEMETRY</span>
              <span>THANE BASIN #4</span>
            </div>

            <div className="p-4 rounded bg-[#0B1120] border border-slate-800 my-3 font-mono text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-400">EPICENTER:</span>
                <span className="font-bold text-slate-200">19.2183° N, 72.9781° E</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">HAZARD SEVERITY:</span>
                <span className="font-bold text-red-400">SURGE LEVEL 88/100</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">IMPACT PERIMETER:</span>
                <span className="font-bold text-orange-400">5.0 KM GEOFENCE RADIUS</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">CARRIER DISPATCH:</span>
                <span className="font-bold text-emerald-400">BATCH TELECOM SMS OK</span>
              </div>
            </div>

            <div className="text-[10px] font-mono text-slate-500 flex justify-between items-center pt-2 border-t border-slate-800/80">
              <span>SYNC LATENCY: 12ms</span>
              <span>ENCRYPTION: TLS 1.3</span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. CORE ARCHITECTURAL CAPABILITIES */}
      <section className="max-w-7xl mx-auto px-6 lg:px-14 py-16 w-full">
        <div className="text-center max-w-xl mx-auto">
          <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500">
            SYSTEM CAPABILITY MATRIX
          </div>
          <h2 className="text-2xl lg:text-3xl font-black text-slate-900 tracking-tight mt-1">
            Three Integrated Tactical Engines
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-4 mt-8">
          <div className="card p-5 rounded-md border-l-4 border-l-red-600 flex flex-col justify-between">
            <div>
              <div className="w-8 h-8 rounded-md bg-red-50 text-red-700 border border-red-200 grid place-items-center mb-3">
                <MapPinned size={17} strokeWidth={2} />
              </div>
              <div className="text-[11px] font-mono font-bold text-slate-400 uppercase">
                ENGINE 01
              </div>
              <h3 className="text-base font-black text-slate-900 mt-1">
                5km GIS Hazard Radar
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Hyper-local geographical risk heatmap tracking flash floods, landslides, and river discharge danger levels.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 text-[10px] font-mono text-slate-400">
              OPEN-METEO · SRTM DEM DATA
            </div>
          </div>

          <div className="card p-5 rounded-md border-l-4 border-l-orange-600 flex flex-col justify-between">
            <div>
              <div className="w-8 h-8 rounded-md bg-orange-50 text-orange-700 border border-orange-200 grid place-items-center mb-3">
                <BrainCircuit size={17} strokeWidth={2} />
              </div>
              <div className="text-[11px] font-mono font-bold text-slate-400 uppercase">
                ENGINE 02
              </div>
              <h3 className="text-base font-black text-slate-900 mt-1">
                Resource Allocation AI
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Autonomous shelter prioritization and vehicle consignment routing based on vulnerable citizen density.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 text-[10px] font-mono text-slate-400">
              LINEAR OPTIMIZATION ENGINE
            </div>
          </div>

          <div className="card p-5 rounded-md border-l-4 border-l-sky-600 flex flex-col justify-between">
            <div>
              <div className="w-8 h-8 rounded-md bg-sky-50 text-sky-700 border border-sky-200 grid place-items-center mb-3">
                <Boxes size={17} strokeWidth={2} />
              </div>
              <div className="text-[11px] font-mono font-bold text-slate-400 uppercase">
                ENGINE 03
              </div>
              <h3 className="text-base font-black text-slate-900 mt-1">
                Demand Forecasting
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                72-hour predictive stockpile models for rations, potable water, blankets, and essential medical supplies.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 text-[10px] font-mono text-slate-400">
              TIME-SERIES ML ESTIMATION
            </div>
          </div>
        </div>
      </section>

      {/* 5. FOOTER */}
      <footer className="border-t border-slate-200 bg-white py-6 px-6 lg:px-14 text-center text-xs font-mono text-slate-500">
        RELIEFSYNC DISASTER COMMAND NETWORK · NATIONAL CIVIC DEFENSE SYSTEM ARCHITECTURE
      </footer>
    </main>
  );
}
