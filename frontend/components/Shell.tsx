'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  MapPinned,
  BrainCircuit,
  Boxes,
  Truck,
  Users,
  ClipboardList,
  HeartHandshake,
  BarChart3,
  Bell,
  Settings,
  ShieldAlert,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Radio,
  Activity,
  AlertTriangle,
  Flame,
  Terminal,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  MessageSquare,
} from 'lucide-react';
import { useState, useEffect } from 'react';

const adminNavItems = [
  ['Command Dashboard', '/dashboard', LayoutDashboard],
  ['Disaster Incidents', '/disasters', ShieldAlert],
  ['AI Risk Heatmap', '/risk-heatmap', MapPinned],
  ['AI Resource Allocation', '/resource-allocation', BrainCircuit],
  ['AI Demand Prediction', '/demand-prediction', BarChart3],
  ['5km SMS Gateway', '/sms-gateway', Radio],
  ['Shelter Network', '/shelters', ShieldCheck],
  ['Relief Inventory', '/inventory', Boxes],
  ['Supply Distribution', '/distributions', Truck],
  ['Volunteer Roster', '/volunteers', Users],
  ['Volunteer KYC Verification', '/volunteer-verification', ShieldCheck],
  ['SOS Emergency Requests', '/requests', ClipboardList],
  ['Donation Registry', '/donations', HeartHandshake],
  ['Mission Analytics', '/analytics', BarChart3],
  ['Messaging', '/messaging', MessageSquare],
  ['System Audit Logs', '/notifications', Bell],
  ['Access & Security', '/settings', Settings],
] as const;

const citizenNavItems = [
  ['Safety Dashboard', '/dashboard', LayoutDashboard],
  ['Live AI Risk & Alert Map', '/risk-heatmap', MapPinned],
  ['Shelter Network', '/shelters', ShieldCheck],
  ['SOS Emergency Help', '/requests', ClipboardList],
  ['Volunteer Portal', '/volunteers', Users],
  ['Donations', '/donations', HeartHandshake],
  ['Safety Notifications', '/notifications', Bell],
] as const;

const ngoNavItems = [
  ['NGO Operations Hub', '/dashboard/ngo', LayoutDashboard],
  ['Donations & Receipts', '/donations', HeartHandshake],
  ['Messaging', '/messaging', MessageSquare],
  ['Live AI Risk Heatmap', '/risk-heatmap', MapPinned],
  ['Audit & Notifications', '/notifications', Bell],
] as const;

const volunteerNavItems = [
  ['Field Responder Portal', '/dashboard/volunteer', LayoutDashboard],
  ['SOS Distress Queue', '/requests', ClipboardList],
  ['Live AI Risk Heatmap', '/risk-heatmap', MapPinned],
  ['Donations', '/donations', HeartHandshake],
  ['Messaging', '/messaging', MessageSquare],
  ['Audit & Notifications', '/notifications', Bell],
] as const;

const shelterManagerNavItems = [
  ['Shelter Operations Hub', '/dashboard/shelter', LayoutDashboard],
  ['SOS Emergency Requests', '/requests', ClipboardList],
  ['Live AI Risk Heatmap', '/risk-heatmap', MapPinned],
  ['Messaging', '/messaging', MessageSquare],
  ['Audit & Notifications', '/notifications', Bell],
] as const;

const inventoryManagerNavItems = [
  ['Relief Inventory', '/inventory', Boxes],
  ['AI Demand Prediction', '/demand-prediction', BarChart3],
  ['Supply Distributions', '/distributions', Truck],
  ['Messaging', '/messaging', MessageSquare],
  ['Audit & Notifications', '/notifications', Bell],
] as const;

const donorNavItems = [
  ['Donor Impact Hub', '/dashboard/donor', LayoutDashboard],
  ['Donations & 80G Receipts', '/donations', HeartHandshake],
  ['Shelter Network', '/shelters', ShieldCheck],
  ['Live AI Risk Heatmap', '/risk-heatmap', MapPinned],
  ['Audit & Notifications', '/notifications', Bell],
] as const;

const verificationAuthorityNavItems = [
  ['Volunteer KYC Verification', '/volunteer-verification', ShieldCheck],
  ['Volunteer Roster', '/volunteers', Users],
  ['Messaging', '/messaging', MessageSquare],
  ['Audit & Notifications', '/notifications', Bell],
] as const;

const incidentOfficerNavItems = [
  ['My Disaster Command', '/disasters', ShieldAlert],
  ['Nearby Shelters', '/shelters', ShieldCheck],
  ['SOS Emergency Requests', '/requests', ClipboardList],
  ['Live AI Risk Heatmap', '/risk-heatmap', MapPinned],
  ['Field Volunteers', '/volunteers', Users],
  ['Supply Convoys', '/distributions', Truck],
  ['Messaging', '/messaging', MessageSquare],
  ['Audit & Notifications', '/notifications', Bell],
] as const;

const truckDriverNavItems = [
  ['Driver Dispatch Portal', '/dashboard/driver', Truck],
  ['Supply Convoys', '/distributions', Boxes],
  ['Messaging', '/messaging', MessageSquare],
  ['Audit & Notifications', '/notifications', Bell],
] as const;

const CITIZEN_BLOCKED_ROUTES = [
  '/resource-allocation',
  '/demand-prediction',
  '/sms-gateway',
  '/inventory',
  '/distributions',
  '/analytics',
  '/settings',
  '/messaging',
  '/disasters',
];

const SUPER_ADMIN_ONLY_ROUTES = [
  '/sms-gateway',
  '/settings',
];

export function Shell({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [urgentDisasterAlert, setUrgentDisasterAlert] = useState<any>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const u = localStorage.getItem('reliefsync_user');
        if (u) {
          const parsed = JSON.parse(u);
          setCurrentUser(parsed);
          fetch('/api/notifications')
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (!data) return;
              const items: any[] = data.items || data.data || [];
              const DISASTER_TYPES = new Set([
                'PUBLIC_DISASTER_ALERT',
                'SHELTER_ALERT',
                'VOLUNTEER_MOBILIZATION',
                'DISASTER_ASSIGNED',
                'INVENTORY_ALERT',
              ]);
              const uRole = (parsed?.role || '').toLowerCase();
              const match = items.find(
                (n) =>
                  !n.read &&
                  DISASTER_TYPES.has(n.type || n.category || '') &&
                  (!n.target_role || n.target_role.toLowerCase() === uRole || (uRole === 'admin' && n.target_role === 'incident_officer')) &&
                  (!n.user_id || n.user_id === 'all' || n.user_id === parsed?.id || n.volunteer_id === parsed?.volunteer_id)
              );
              if (match) setUrgentDisasterAlert(match);
            })
            .catch(() => {});
        }
        const savedCollapsed = localStorage.getItem('reliefsync_sidebar_collapsed');
        if (savedCollapsed === 'true') setCollapsed(true);
      } catch (e) {
        // Fallback
      }
    }
  }, []);

  function toggleSidebarCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('reliefsync_sidebar_collapsed', String(next));
        } catch (e) { }
      }
      return next;
    });
  }

  async function handleLogout() {
    if (typeof window !== 'undefined') {
      await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
      localStorage.removeItem('reliefsync_token');
      localStorage.removeItem('reliefsync_user');
      window.location.href = '/login';
    }
  }

  const role = (currentUser?.role || 'admin').toLowerCase();
  const isSuperAdmin = role === 'super_admin' || role === 'admin';
  const isCitizen = role === 'citizen';
  const isNgo = role === 'ngo';
  const isVolunteer = role === 'volunteer';
  const isShelterManager = role === 'shelter_manager';
  const isDonor = role === 'donor';
  const isVerificationAuthority = role === 'verification_authority';
  const isIncidentOfficer = role === 'incident_officer';
  const isInventoryManager = role === 'inventory_manager';
  const isTruckDriver = role === 'truck_driver';

  const roleDisplay = isNgo
    ? 'NGO PARTNER'
    : isVolunteer
      ? 'FIELD VOLUNTEER'
      : isShelterManager
        ? 'SHELTER MANAGER'
        : isInventoryManager
          ? 'INVENTORY MANAGER'
          : isTruckDriver
            ? 'TRUCK DRIVER'
            : isVerificationAuthority
              ? 'VERIFICATION AUTHORITY'
              : isIncidentOfficer
                ? 'INCIDENT OFFICER'
                : isDonor
                  ? 'HUMANITARIAN DONOR'
                  : (currentUser?.role || 'SUPER_ADMIN').toUpperCase().replace('_', ' ');

  // Dynamic Navigation based on Role (Only Super Admin gets adminNavItems with 5km SMS Gateway)
  const activeNavItems = isSuperAdmin
    ? adminNavItems
    : isIncidentOfficer
      ? incidentOfficerNavItems
      : isInventoryManager
        ? inventoryManagerNavItems
        : isTruckDriver
          ? truckDriverNavItems
          : isVerificationAuthority
          ? verificationAuthorityNavItems
          : isCitizen
            ? citizenNavItems
            : isNgo
              ? ngoNavItems
              : isVolunteer
                ? volunteerNavItems
                : isShelterManager
                  ? shelterManagerNavItems
                  : isDonor
                    ? donorNavItems
                    : citizenNavItems;

  // Header Title Customization for Citizen / NGO / Volunteer / Shelter / Donor
  const resolvedTitle =
    title ||
    (isCitizen
      ? 'Citizen Safety & Emergency Portal'
      : isNgo
        ? 'NGO Partner Operations & Logistics Hub'
        : isVolunteer
          ? 'Field Responder Command & Rescue Hub'
          : isShelterManager
            ? 'Shelter Operations & Evacuee Intake Hub'
            : isDonor
              ? 'Humanitarian Donor & Impact Transparency Portal'
              : 'Command Operations Center');

  const resolvedSubtitle =
    subtitle ||
    (isCitizen
      ? 'Hyper-local 5 km disaster threat early warning, verified nearby safe shelters, and direct emergency SOS rescue dispatch.'
      : isNgo
        ? 'Darpan-verified ground dispatch, bulk humanitarian supply chains, and coordinated shelter relief fleets.'
        : isVolunteer
          ? 'Live field rescue dispatch queue, rapid victim casualty triage, and real-time duty status telemetry.'
          : isShelterManager
            ? 'Real-time shelter capacity tracking, evacuee check-in registry, and critical ration replenishment.'
            : isDonor
              ? 'Direct disaster relief contributions, 80G tax exemption certificates, and live warehouse allocation tracking.'
              : 'Mission-critical disaster telemetry, 5km geofenced alert broadcast, and resource coordination.');

  // Guard: Each role can only access routes in their own navigation scope (+ Super Admin has full oversight)
  const isRouteInRoleNav = activeNavItems.some(
    ([, href]) => path === href || path.startsWith(`${href}/`)
  );
  const isBlockedForCitizen =
    (!isSuperAdmin && !isRouteInRoleNav) ||
    (isCitizen && CITIZEN_BLOCKED_ROUTES.some((route) => path.startsWith(route))) ||
    (!isSuperAdmin && SUPER_ADMIN_ONLY_ROUTES.some((route) => path.startsWith(route)));

  const activeNavEntry = activeNavItems.find(
    ([, href]) =>
      path === href ||
      (href !== '/dashboard' &&
        href !== '/dashboard/ngo' &&
        href !== '/dashboard/volunteer' &&
        path.startsWith(href))
  );

  return (
    <div className="h-screen overflow-hidden bg-[#F8FAFC] flex flex-col text-slate-900">
      {/* 1. TOP LIVE TELEMETRY STRIP (Clean & Subtle Mission Bar) */}
      <div className="h-9 shrink-0 bg-[#070D18] border-b border-slate-800 text-slate-300 px-4 lg:px-6 flex items-center justify-between text-xs font-mono z-40 select-none">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 font-medium text-emerald-400">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span>Live Telemetry</span>
          </div>
          <span className="text-slate-700">|</span>
          <span className="hidden sm:inline text-slate-400 text-[11px]">Sync: 15m · IMD / CWC / INCOIS</span>
          <span className="hidden md:inline text-slate-700">|</span>
          <span className="hidden md:inline text-slate-400 text-[11px]">Thane Basin (19.2183° N, 72.9781° E)</span>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Active 5km Threat Badge */}
          <Link
            href="/risk-heatmap"
            className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-950/70 border border-red-800/80 text-red-300 text-[11px] font-semibold hover:bg-red-900/80 transition"
          >
            <span className="relative flex h-1.5 w-1.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-red-500"></span>
            </span>
            <span>5km Hazard: 2 Active</span>
          </Link>

          {/* Quick SOS Trigger in Rescue Orange */}
          <Link
            href="/requests"
            className="hidden sm:flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-orange-600 hover:bg-orange-500 text-white font-semibold text-[11px] transition shadow-xs"
          >
            <AlertTriangle size={11} strokeWidth={2.5} />
            <span>Dispatch SOS</span>
          </Link>
        </div>
      </div>

      {/* HIGH-URGENCY NEARBY DISASTER ALERT BANNER */}
      {urgentDisasterAlert && (
        <div className="shrink-0 bg-gradient-to-r from-red-700 via-red-600 to-orange-600 text-white px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 border-b border-red-800 shadow-md z-30">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/20 animate-pulse shrink-0">
              <AlertTriangle size={14} />
            </span>
            <div>
              <span className="font-black uppercase tracking-wide mr-2">
                {urgentDisasterAlert.title}
              </span>
              <span className="text-red-50 font-medium">{urgentDisasterAlert.message}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 text-xs">
            <Link
              href="/notifications"
              className="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-bold border border-white/30 transition"
            >
              View Details →
            </Link>
            <button
              type="button"
              onClick={async () => {
                await fetch(`/api/notifications/${urgentDisasterAlert.id}/read`, { method: 'PATCH' }).catch(() => {});
                setUrgentDisasterAlert(null);
              }}
              className="px-3 py-1 rounded-lg bg-white text-red-700 font-extrabold hover:bg-red-50 transition"
            >
              Acknowledge
            </button>
          </div>
        </div>
      )}

      {/* 2. BODY CONTAINER (Locked Sidebar + Locked Top Header + Independent Scrollable Page Surface) */}
      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        {/* Mobile Overlay Backdrop */}
        {open && (
          <div
            className="fixed inset-0 top-9 bg-slate-950/60 backdrop-blur-xs z-20 lg:hidden"
            onClick={() => setOpen(false)}
          />
        )}

        {/* COMMAND SIDEBAR (Collapsible inward on desktop + drawer on mobile) */}
        <aside
          className={`fixed lg:static z-30 inset-y-0 left-0 top-9 lg:top-0 h-[calc(100vh-2.25rem)] lg:h-full shrink-0 bg-[#0B1120] text-slate-300 border-r border-slate-800 flex flex-col justify-between overflow-y-auto overflow-x-hidden transition-all duration-200 ease-in-out ${open ? 'translate-x-0 w-64 p-3.5' : '-translate-x-full lg:translate-x-0'
            } ${collapsed ? 'lg:w-[72px] lg:p-2.5' : 'lg:w-64 lg:p-3.5'}`}
        >
          <div>
            {/* Sidebar Brand Header + Inward Minimize Toggle */}
            <div
              className={`h-12 flex items-center ${collapsed ? ' lg:justify-center px-1' : 'justify-between px-2'
                } mb-3 border-b border-slate-800/80 pb-3`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  onClick={() => collapsed && toggleSidebarCollapse()}
                  title={collapsed ? 'Expand Sidebar' : 'ReliefSync Command'}
                  className={`w-8 h-8 shrink-0 rounded-md bg-orange-600/15 border border-orange-500/30 text-orange-500 grid place-items-center shadow-xs ${collapsed ? 'cursor-pointer hover:bg-orange-600/25' : ''
                    }`}
                >
                  <ShieldAlert size={17} strokeWidth={2} />
                </div>

                <div className={`${collapsed ? 'lg:hidden' : 'block'} min-w-0`}>
                  <div className="text-sm font-extrabold tracking-tight text-white flex items-center gap-1.5">
                    <span className="truncate">RELIEFSYNC</span>
                    <span
                      className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded shrink-0 ${isCitizen
                          ? 'text-emerald-400 bg-emerald-950/60 border border-emerald-800/80'
                          : isNgo
                            ? 'text-indigo-400 bg-indigo-950/60 border border-indigo-800/80'
                            : isVolunteer
                              ? 'text-amber-400 bg-amber-950/60 border border-amber-800/80'
                              : 'text-orange-500 bg-orange-950/60 border border-orange-800/80'
                        }`}
                    >
                      {isCitizen ? 'CITIZEN' : isNgo ? 'NGO' : isVolunteer ? 'VOLUNTEER' : 'EOC'}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 tracking-wider truncate">
                    {isCitizen
                      ? 'CIVIC SAFETY PORTAL'
                      : isNgo
                        ? 'DARPAN VERIFIED LOGISTICS'
                        : isVolunteer
                          ? 'RAPID RESPONSE FORCE'
                          : 'DISASTER COMMAND NETWORK'}
                  </div>
                </div>
              </div>

              {/* Desktop Inward Minimize Button inside Sidebar */}
              {!collapsed && (
                <button
                  type="button"
                  onClick={toggleSidebarCollapse}
                  title="Minimize Sidebar"
                  className="hidden lg:flex items-center justify-center w-7 h-7 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition cursor-pointer shrink-0"
                >
                  <PanelLeftClose size={15} />
                </button>
              )}
            </div>

            {/* Navigation List */}
            <nav className="space-y-1 pb-4">
              {activeNavItems.map(([label, href, Icon]) => {
                const isActive =
                  path === href ||
                  (href !== '/dashboard' &&
                    href !== '/dashboard/ngo' &&
                    href !== '/dashboard/volunteer' &&
                    path.startsWith(href));
                const isSms = href === '/sms-gateway';

                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setOpen(false)}
                    title={collapsed ? label : undefined}
                    className={`nav-item ${isActive ? 'active' : ''} ${collapsed ? 'lg:justify-center lg:px-0 lg:py-2.5' : ''
                      }`}
                  >
                    <Icon
                      size={16}
                      strokeWidth={isActive ? 2 : 1.6}
                      className={`shrink-0 ${isActive ? 'text-orange-500' : 'text-slate-400'}`}
                    />
                    <span className={`truncate ${collapsed ? 'lg:hidden' : 'inline'}`}>
                      {label}
                    </span>

                    {isSms && (
                      <span
                        className={`ml-auto text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-orange-950 text-orange-400 border border-orange-800 ${collapsed ? 'lg:hidden' : 'inline'
                          }`}
                      >
                        TEL-SMS
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Bottom Operator Section */}
          <div className="border-t border-slate-800 pt-3 mt-2">
            {/* Expand button when collapsed */}
            {collapsed && (
              <button
                type="button"
                onClick={toggleSidebarCollapse}
                title="Expand Sidebar"
                className="hidden lg:flex w-full items-center justify-center py-2 mb-2 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 border border-slate-800 transition cursor-pointer"
              >
                <PanelLeftOpen size={15} />
              </button>
            )}

            <div
              className={`p-2.5 rounded-md bg-slate-900/90 border border-slate-800 mb-2 ${collapsed ? 'lg:hidden' : 'block'
                }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-slate-400">OPERATOR:</span>
                <span
                  className={
                    isNgo
                      ? 'text-indigo-400 font-bold'
                      : isVolunteer
                        ? 'text-amber-400 font-bold'
                        : 'text-emerald-400 font-bold'
                  }
                >
                  {roleDisplay}
                </span>
              </div>
              <div className="text-[10px] font-mono text-slate-300 truncate mt-0.5 font-semibold">
                {currentUser?.name ||
                  currentUser?.organization_name ||
                  currentUser?.email ||
                  'citizen@reliefsync.org'}
              </div>
              {isNgo && currentUser?.darpan_id && (
                <div className="text-[9px] font-mono text-indigo-300 mt-1 flex items-center gap-1">
                  <span className="text-slate-500">DARPAN:</span>
                  <span className="font-bold">{currentUser.darpan_id}</span>
                </div>
              )}
              {isVolunteer && (
                <div className="text-[9px] font-mono text-amber-300/80 mt-1 flex items-center gap-1">
                  <span className="text-slate-500">DISTRICT:</span>
                  <span className="font-bold">{currentUser?.district || 'THANE'}</span>
                </div>
              )}
            </div>

            <div
              className={`text-[10px] font-mono text-slate-500 flex items-center justify-between px-1 mb-2 ${collapsed ? 'lg:hidden' : 'flex'
                }`}
            >
              <span>● COMM-LINK: SECURE</span>
              <span>TLS 1.3</span>
            </div>

            <button
              type="button"
              title="Terminate Session (Sign Out)"
              className={`w-full flex items-center ${collapsed ? 'lg:justify-center lg:px-0' : 'gap-2 px-3'
                } py-2 rounded-md text-xs font-semibold text-slate-400 hover:text-red-400 hover:bg-red-950/30 border border-transparent hover:border-red-900/40 transition cursor-pointer`}
              onClick={handleLogout}
            >
              <LogOut size={14} strokeWidth={1.8} className="shrink-0" />
              <span className={collapsed ? 'lg:hidden' : 'inline'}>
                Terminate Session (Sign Out)
              </span>
            </button>
          </div>
        </aside>

        {/* 3. MAIN COMMAND SURFACE (Locked Top Navbar + Scrollable Page Area) */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {/* Locked Top Header Bar (Always fixed at top of main area, without fixing the large Page Heading) */}
          <header className="h-12 shrink-0 bg-white border-b border-slate-200 flex items-center justify-between px-4 lg:px-6 z-20 shadow-2xs">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* Mobile Drawer Toggle */}
              <button
                type="button"
                onClick={() => setOpen(!open)}
                className="lg:hidden p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100"
                aria-label="Toggle navigation menu"
              >
                {open ? <X size={17} /> : <Menu size={17} />}
              </button>

              {/* Desktop Sidebar Minimize / Expand Button */}
              <button
                type="button"
                onClick={toggleSidebarCollapse}
                title={collapsed ? 'Expand Sidebar' : 'Minimize Sidebar'}
                className="hidden lg:flex items-center justify-center p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
                aria-label="Toggle sidebar collapse"
              >
                {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
              </button>

              {/* Compact Breadcrumb / Active Module Indicator */}
              <div className="flex items-center gap-1.5 text-xs font-mono text-slate-500 truncate">
                <span className="font-bold text-slate-700 hidden sm:inline">RELIEFSYNC</span>
                <ChevronRight size={13} className="text-slate-400 hidden sm:inline shrink-0" />
                <span className="font-semibold text-slate-900 truncate">
                  {activeNavEntry ? activeNavEntry[0] : resolvedTitle}
                </span>
              </div>
            </div>

            {/* Header Right Actions */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-600">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                <span>STATUS: OPERATIONAL</span>
              </div>

              <Link
                href="/notifications"
                className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 relative"
                aria-label="Notifications & Audit Logs"
              >
                <Bell size={15} strokeWidth={1.8} />
                <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-orange-600 rounded-full"></span>
              </Link>

              <div
                title={currentUser?.name || roleDisplay}
                className="w-7 h-7 rounded-md bg-slate-900 text-white font-mono font-bold text-xs grid place-items-center border border-slate-700"
              >
                {currentUser?.name
                  ? currentUser.name.substring(0, 2).toUpperCase()
                  : isCitizen
                    ? 'CZ'
                    : 'CC'}
              </div>
            </div>
          </header>

          {/* Scrollable Page Content Surface (Page Heading scrolls naturally with content!) */}
          <main className="flex-1 overflow-y-auto p-5 sm:p-6 lg:p-8">
            {/* Page Heading Banner (Clean, modern typography & airy spacing) */}
            <div className="mb-6 pb-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-lg lg:text-xl font-bold tracking-tight text-slate-900">
                  {resolvedTitle}
                </h1>
                {resolvedSubtitle && (
                  <p className="text-xs text-slate-500 mt-1 max-w-3xl leading-relaxed">
                    {resolvedSubtitle}
                  </p>
                )}
              </div>
            </div>

            {isBlockedForCitizen ? (
              <div className="rounded-lg border border-red-200 bg-white p-8 text-center max-w-md mx-auto my-12 shadow-sm">
                <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 grid place-items-center mx-auto mb-3">
                  <ShieldAlert size={24} />
                </div>
                <h2 className="text-sm font-black text-slate-900 uppercase">
                  Restricted Administrative Module
                </h2>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  This operational command system is restricted to Disaster Commanders and official Shelter Managers.
                  As a citizen, please use your Safety Dashboard or Shelter Network.
                </p>
                <div className="mt-5">
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 transition"
                  >
                    Return to Citizen Dashboard
                  </Link>
                </div>
              </div>
            ) : (
              children
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

