"use client";

import { useEffect, useState } from "react";
import { Shell } from "../../../components/Shell";
import {
  BedDouble,
  Users,
  ShieldAlert,
  Boxes,
  Plus,
  Minus,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Truck,
  Layers,
  DoorOpen,
  Package,
  UserCheck,
  Edit3,
  Trash2,
} from "lucide-react";

type ShelterRoom = {
  id: string;
  shelter_id: string;
  floor_number: number;
  floor_name: string;
  room_name: string;
  room_type: "WARD" | "MEDICAL" | "STORAGE";
  total_beds: number;
  filled_beds: number;
  assigned_volunteer_id?: string | null;
  assigned_volunteer_name?: string | null;
};

type StorageItem = {
  id: string;
  item_name: string;
  category: string;
  quantity: number;
  unit: string;
};

type MaterialRequest = {
  id: string;
  room_id: string;
  room_name: string;
  requested_by_name?: string;
  item_name: string;
  quantity: number;
  unit: string;
  urgency: string;
  notes?: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  handled_by_name?: string;
  created_at: string;
};

type Shelter = {
  id: string;
  name: string;
  district: string;
  capacity: number;
  occupancy: number;
  available_beds: number;
  supplies: {
    food: number;
    water: number;
    medicine: number;
    blankets: number;
  };
  status: string;
  contact_person?: string;
  contact_phone?: string;
  active_disaster_id?: string | null;
  active_disaster_name?: string | null;
  active_disaster_type?: string | null;
  active_disaster_severity?: string | null;
  disaster_activation_status?: string | null;
};

export default function ShelterManagerDashboard() {
  const [shelter, setShelter] = useState<Shelter | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [reqSent, setReqSent] = useState(false);
  const [shelterId, setShelterId] = useState("s1");

  // Blueprint State
  const [rooms, setRooms] = useState<ShelterRoom[]>([]);
  const [storageItems, setStorageItems] = useState<StorageItem[]>([]);
  const [materialRequests, setMaterialRequests] = useState<MaterialRequest[]>([]);
  const [volunteers, setVolunteers] = useState<any[]>([]);

  // Add / Edit Room Modal
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<ShelterRoom | null>(null);
  const [rmFloorNum, setRmFloorNum] = useState(0);
  const [rmFloorName, setRmFloorName] = useState("Ground Floor");
  const [rmName, setRmName] = useState("");
  const [rmType, setRmType] = useState<"WARD" | "MEDICAL" | "STORAGE">("WARD");
  const [rmTotalBeds, setRmTotalBeds] = useState(25);
  const [rmFilledBeds, setRmFilledBeds] = useState(0);
  const [rmVolId, setRmVolId] = useState("");

  // Add Storage Stock
  const [newStockName, setNewStockName] = useState("");
  const [newStockQty, setNewStockQty] = useState(50);
  const [newStockUnit, setNewStockUnit] = useState("Units");

  // Incoming Convoys & My Requisitions
  const [incomingConvoys, setIncomingConvoys] = useState<any[]>([]);
  const [confirmingConvoyId, setConfirmingConvoyId] = useState<string | null>(null);
  const [peerIncoming, setPeerIncoming] = useState<any[]>([]);
  const [peerOutgoing, setPeerOutgoing] = useState<any[]>([]);
  const [shelterAlerts, setShelterAlerts] = useState<any[]>([]);

  // Bed-wise Patient / Refugee Registry
  const [shelterBeds, setShelterBeds] = useState<any[]>([]);
  const [bedSearch, setBedSearch] = useState("");
  const [selectedPatientBed, setSelectedPatientBed] = useState<any>(null);
  const [centralInventory, setCentralInventory] = useState<any[]>([]);
  const [myInventoryRequests, setMyInventoryRequests] = useState<any[]>([]);
  const [reqInvItemId, setReqInvItemId] = useState("");
  const [reqInvQty, setReqInvQty] = useState(50);
  const [reqInvUrgency, setReqInvUrgency] = useState("HIGH");
  const [reqInvNotes, setReqInvNotes] = useState("");

  // Cross-Shelter Patient Search & Inquiry Coordination
  const [crossSearchQuery, setCrossSearchQuery] = useState("");
  const [crossSearchResults, setCrossSearchResults] = useState<any[]>([]);
  const [crossSearched, setCrossSearched] = useState(false);
  const [allSheltersList, setAllSheltersList] = useState<any[]>([]);
  const [inqTargetShelter, setInqTargetShelter] = useState("ALL");
  const [inqNotes, setInqNotes] = useState("");
  const [incomingInquiries, setIncomingInquiries] = useState<any[]>([]);
  const [outgoingInquiries, setOutgoingInquiries] = useState<any[]>([]);
  const [shMsgTargetType, setShMsgTargetType] = useState<"ALL_SHELTERS" | "SHELTER" | "INVENTORY" | "ROOM" | "VOLUNTEER" | "INCIDENT_OFFICER">("INVENTORY");
  const [shMsgTargetId, setShMsgTargetId] = useState("");
  const [shMsgBody, setShMsgBody] = useState("");
  const [shMessages, setShMessages] = useState<any[]>([]);

  async function loadShelter(targetId = shelterId) {
    setLoading(true);
    try {
      const [res, distRes, peerRes, notifRes, invRes, invReqRes, inqRes, allShRes, msgRes] = await Promise.all([
        fetch(`/api/shelters/${targetId}/blueprint`),
        fetch("/api/distributions").catch(() => null),
        fetch(`/api/shelters/${targetId}/peer-help`).catch(() => null),
        fetch("/api/notifications").catch(() => null),
        fetch("/api/inventory").catch(() => null),
        fetch(`/api/inventory/requests?shelter_id=${targetId}`).catch(() => null),
        fetch(`/api/shelters/patient-inquiries?shelter_id=${targetId}`).catch(() => null),
        fetch("/api/shelters").catch(() => null),
        fetch(`/api/messages?role=shelter_manager&shelter_id=${targetId}`).catch(() => null),
      ]);
      if (msgRes && msgRes.ok) {
        const mj = await msgRes.json();
        setShMessages(mj.items || []);
      }
      if (inqRes && inqRes.ok) {
        const iq = await inqRes.json();
        setIncomingInquiries(iq.incoming || []);
        setOutgoingInquiries(iq.outgoing || []);
      }
      if (allShRes && allShRes.ok) {
        const shj = await allShRes.json();
        setAllSheltersList(shj.items || shj.data || []);
      }
      if (invRes && invRes.ok) {
        const ij = await invRes.json();
        const invList = ij.items || ij.data || [];
        setCentralInventory(invList);
        if (invList.length > 0 && !reqInvItemId) setReqInvItemId(invList[0].id);
      }
      if (invReqRes && invReqRes.ok) {
        const irj = await invReqRes.json();
        setMyInventoryRequests(irj.items || []);
      }
      if (res.ok) {
        const json = await res.json();
        setShelter(json.shelter);
        setRooms(json.rooms || []);
        setShelterBeds(json.beds || []);
        setStorageItems(json.storage_items || []);
        setMaterialRequests(json.material_requests || []);
        setVolunteers(json.volunteers || []);
      }
      if (distRes && distRes.ok) {
        const dJson = await distRes.json();
        const allDist = dJson.items || dJson.data || [];
        setIncomingConvoys(
          allDist.filter(
            (d: any) =>
              d.destination_id === targetId ||
              (d.destination_name || "").toLowerCase().includes((shelter?.name || "").toLowerCase())
          )
        );
      }
      if (peerRes && peerRes.ok) {
        const pJson = await peerRes.json();
        setPeerIncoming(pJson.incoming || []);
        setPeerOutgoing(pJson.outgoing || []);
      }
      if (notifRes && notifRes.ok) {
        const nJson = await notifRes.json();
        const allN = nJson.items || nJson.data || [];
        setShelterAlerts(
          allN
            .filter((n: any) => n.shelter_id === targetId || n.target_role === "shelter_manager")
            .slice(0, 3)
        );
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function confirmShelterIntake(distId: string) {
    setConfirmingConvoyId(distId);
    try {
      const res = await fetch(`/api/distributions/${distId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "DELIVERED" }),
      });
      if (!res.ok) throw new Error("Failed to confirm intake");
      await loadShelter();
    } catch (err: any) {
      alert(err?.message || "Failed to confirm shelter intake");
    } finally {
      setConfirmingConvoyId(null);
    }
  }

  useEffect(() => {
    let target = "s1";
    if (typeof window !== "undefined") {
      try {
        const u = localStorage.getItem("reliefsync_user");
        if (u) {
          const parsed = JSON.parse(u);
          if (parsed.shelter_id) target = parsed.shelter_id;
        }
      } catch { }
    }
    setShelterId(target);
    loadShelter(target);
  }, []);

  function openAddRoomModal() {
    setEditingRoom(null);
    setRmFloorNum(0);
    setRmFloorName("Ground Floor");
    setRmName("");
    setRmType("WARD");
    setRmTotalBeds(25);
    setRmFilledBeds(0);
    setRmVolId("");
    setShowRoomModal(true);
  }

  function openEditRoomModal(room: ShelterRoom) {
    setEditingRoom(room);
    setRmFloorNum(room.floor_number);
    setRmFloorName(room.floor_name);
    setRmName(room.room_name);
    setRmType(room.room_type);
    setRmTotalBeds(room.total_beds);
    setRmFilledBeds(room.filled_beds);
    setRmVolId(room.assigned_volunteer_id || "");
    setShowRoomModal(true);
  }

  async function handleSaveRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!rmName.trim()) return;
    const payload = {
      floor_number: Number(rmFloorNum),
      floor_name: rmFloorName.trim() || `Floor ${rmFloorNum}`,
      room_name: rmName.trim(),
      room_type: rmType,
      total_beds: rmType === "STORAGE" ? 0 : Number(rmTotalBeds),
      filled_beds: rmType === "STORAGE" ? 0 : Number(rmFilledBeds),
      assigned_volunteer_id: rmVolId || null,
    };
    const url = editingRoom
      ? `/api/shelters/${shelterId}/rooms/${editingRoom.id}`
      : `/api/shelters/${shelterId}/rooms`;
    const method = editingRoom ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setShowRoomModal(false);
      loadShelter();
    } else {
      alert("Failed to save room");
    }
  }

  async function quickRoomPatch(roomId: string, body: any) {
    const res = await fetch(`/api/shelters/${shelterId}/rooms/${roomId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) loadShelter();
  }

  async function handleDeleteRoom(roomId: string) {
    if (!window.confirm("Delete this room from the shelter blueprint?")) return;
    const res = await fetch(`/api/shelters/${shelterId}/rooms/${roomId}`, { method: "DELETE" });
    if (res.ok) loadShelter();
  }

  async function handleAddStorageStock(e: React.FormEvent) {
    e.preventDefault();
    if (!newStockName.trim()) return;
    const res = await fetch(`/api/shelters/${shelterId}/storage/stock`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        item_name: newStockName.trim(),
        quantity: Number(newStockQty) || 10,
        unit: newStockUnit.trim() || "Units",
      }),
    });
    if (res.ok) {
      setNewStockName("");
      loadShelter();
    }
  }

  async function handleMaterialDecision(reqId: string, decision: "APPROVE" | "REJECT") {
    const res = await fetch(`/api/shelters/${shelterId}/material-requests/${reqId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        decision,
        actor_name: shelter?.contact_person || "Shelter Manager",
      }),
    });
    if (res.ok) {
      loadShelter();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.detail || "Action failed");
    }
  }

  async function adjustOccupancy(change: number) {
    if (!shelter) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/shelters/${shelterId}/occupancy`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ occupancy_change: change }),
      });
      if (res.ok) {
        const result = await res.json();
        setShelter((prev) =>
          prev
            ? {
              ...prev,
              occupancy: result.occupancy,
              available_beds: result.available_beds,
              status: result.status,
            }
            : null
        );
      }
    } catch (e) {
      console.error(e);
    } finally {
      setUpdating(false);
    }
  }

  async function handleLowStockRequisition() {
    if (!shelter) return;
    setReqSent(true);
    try {
      await fetch("/api/distributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin_warehouse: "Thane Central Warehouse",
          destination_type: "Shelter",
          destination_id: shelter.id,
          destination_name: shelter.name,
          items: [
            { item_id: "inv_2", name: "Potable Drinking Water (1L)", quantity: 500, unit: "Bottles" },
            { item_id: "inv_1", name: "Food Packets (Ready-to-Eat)", quantity: 500, unit: "Packets" },
          ],
          transporter_name: "Quick Response Fleet #3",
          notes: "Automated emergency replenishment triggered by Shelter Manager",
        }),
      });
      alert("Emergency Stock Requisition Dispatched to Central Warehouse! 500 Water bottles & 500 Food packets reserved.");
    } catch (e) {
      console.error(e);
    }
  }

  const occPct = shelter ? Math.round((shelter.occupancy / shelter.capacity) * 100) : 0;

  return (
    <Shell
      title="Shelter Manager Command"
      subtitle={`Facility: ${shelter?.name || "Central Relief Shelter - Thane West"}. Live evacuee intake and supply gauges.`}
    >
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* DISASTER ACTIVATION STATUS BANNER */}
        {shelter?.active_disaster_id ? (
          <div className="rounded-2xl border-2 border-red-400 bg-red-50 p-4 shadow-sm space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-red-600 animate-ping" />
                <span className="text-xs font-extrabold uppercase tracking-wider text-red-800">
                  SHELTER ACTIVATED FOR DISASTER: {shelter.active_disaster_name}
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-red-600 text-white uppercase">
                {shelter.active_disaster_type} · {shelter.active_disaster_severity}
              </span>
            </div>
            <p className="text-xs text-red-900">
              Your shelter is currently in <strong>ACTIVE RESPONSE</strong> for{" "}
              <strong>{shelter.active_disaster_name}</strong>. Keep beds &amp; storage room ready.
            </p>
            {shelterAlerts.length > 0 && (
              <div className="rounded-xl bg-white/90 border border-red-200 p-2.5 text-[11px] text-slate-700">
                <strong className="text-red-700">Latest Alert:</strong> {shelterAlerts[0].message}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 flex items-center justify-between">
            <span>
              Disaster Activation Status: <strong className="text-emerald-700">STANDBY (No Active Nearby Disaster)</strong>
            </span>
          </div>
        )}

        {/* TOP STATUS CARD */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              {shelter?.active_disaster_id ? (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold border bg-red-50 text-red-700 border-red-200">
                  ACTIVE FOR: {shelter.active_disaster_name}
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold border bg-emerald-50 text-emerald-700 border-emerald-200">
                  STANDBY FACILITY
                </span>
              )}
              <h2 className="text-xl font-extrabold text-slate-900 mt-2">{shelter?.name}</h2>
              <p className="text-xs text-slate-500 mt-0.5">Manager in-charge: Anand Kadam · +91 93200 05645</p>
            </div>

            <button
              onClick={() => loadShelter()}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
            </button>
          </div>

          {/* OCCUPANCY GAUGES */}
          <div className="mt-6 p-5 rounded-2xl bg-slate-50 border border-slate-100">
            <div className="flex justify-between items-center text-xs">
              <span className="font-bold text-slate-700 text-sm">Bed Capacity Dial</span>
              <span className="font-extrabold text-slate-900 text-sm">
                {shelter?.occupancy} / {shelter?.capacity} Beds Occupied ({occPct}%)
              </span>
            </div>

            <div className="mt-3 w-full bg-slate-200 h-3 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${occPct >= 90 ? "bg-red-600" : occPct >= 70 ? "bg-orange-500" : "bg-emerald-600"
                  }`}
                style={{ width: `${Math.min(100, occPct)}%` }}
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span>Free Beds: <b className="text-emerald-700 text-base">{shelter?.available_beds}</b></span>
                <span>Total Capacity: <b className="text-slate-800">{shelter?.capacity}</b></span>
              </div>

              {/* RAPID CHECK-IN / CHECKOUT BUTTONS */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => adjustOccupancy(-5)}
                  disabled={updating || (shelter?.occupancy || 0) < 5}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold hover:bg-slate-50 disabled:opacity-40"
                >
                  -5 Checkout
                </button>
                <button
                  onClick={() => adjustOccupancy(-1)}
                  disabled={updating || (shelter?.occupancy || 0) < 1}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold hover:bg-slate-50 disabled:opacity-40"
                >
                  -1
                </button>
                <button
                  onClick={() => adjustOccupancy(1)}
                  disabled={updating || (shelter?.available_beds || 0) < 1}
                  className="px-4 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 disabled:opacity-40 shadow-sm"
                >
                  +1 Intake
                </button>
                <button
                  onClick={() => adjustOccupancy(5)}
                  disabled={updating || (shelter?.available_beds || 0) < 5}
                  className="px-4 py-1.5 rounded-xl bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900 disabled:opacity-40 shadow-sm"
                >
                  +5 Intake
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* SUPPLY LEVELS & REQUISITION */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
            <div>
              <h3 className="font-bold text-base text-slate-900">Humanitarian Rations & Medical Reserves</h3>
              <p className="text-xs text-slate-500">Live inventory levels inside the facility</p>
            </div>

            <button
              onClick={handleLowStockRequisition}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 flex items-center gap-1.5 shadow-sm"
            >
              <Truck size={14} />
              Requisition Supplies from Central Warehouse
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div className="p-4 rounded-xl border border-slate-100 bg-slate-50">
              <div className="flex justify-between font-bold text-slate-700 mb-1.5">
                <span>Food Rations</span>
                <span>{shelter?.supplies?.food ?? 80}%</span>
              </div>
              <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                <div className="h-full bg-amber-500" style={{ width: `${shelter?.supplies?.food ?? 80}%` }} />
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-100 bg-slate-50">
              <div className="flex justify-between font-bold text-slate-700 mb-1.5">
                <span>Drinking Water</span>
                <span>{shelter?.supplies?.water ?? 78}%</span>
              </div>
              <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500" style={{ width: `${shelter?.supplies?.water ?? 78}%` }} />
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-100 bg-slate-50">
              <div className="flex justify-between font-bold text-slate-700 mb-1.5">
                <span>Medical Kits</span>
                <span>{shelter?.supplies?.medicine ?? 65}%</span>
              </div>
              <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500" style={{ width: `${shelter?.supplies?.medicine ?? 65}%` }} />
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-100 bg-slate-50">
              <div className="flex justify-between font-bold text-slate-700 mb-1.5">
                <span>Blankets</span>
                <span>{shelter?.supplies?.blankets ?? 70}%</span>
              </div>
              <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                <div className="h-full bg-purple-500" style={{ width: `${shelter?.supplies?.blankets ?? 70}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* INCOMING SUPPLY CONVOYS & MY SHELTER REQUISITIONS */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div>
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <Truck size={18} className="text-emerald-700" />
                Incoming Supply Convoys &amp; Requisition Status ({incomingConvoys.length})
              </h3>
              <p className="text-xs text-slate-500">
                Track supplies you requested from Central Warehouses and confirm intake when convoys arrive at your shelter.
              </p>
            </div>
          </div>

          {incomingConvoys.length === 0 ? (
            <div className="text-xs text-slate-400 py-6 text-center">
              No supply convoys or requisitions for this shelter yet.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {incomingConvoys.map((conv) => (
                <div key={conv.id} className="rounded-xl border border-slate-200 p-4 text-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono font-bold text-slate-500">{conv.requisition_id}</span>
                      <div className="font-bold text-slate-900 text-sm">
                        From: {conv.origin_warehouse}
                      </div>
                      {conv.transporter_name && (
                        <div className="text-[11px] text-slate-500">Carrier: {conv.transporter_name}</div>
                      )}
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase border ${conv.status === "DELIVERED"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : conv.status === "IN_TRANSIT"
                            ? "bg-blue-50 text-blue-700 border-blue-200"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}
                    >
                      {conv.status}
                    </span>
                  </div>

                  <div className="space-y-1 bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                    {(conv.items || []).map((itm: any, idx: number) => (
                      <div key={idx} className="flex justify-between font-medium text-slate-700">
                        <span>{itm.name || itm.item_name}</span>
                        <span className="font-bold text-slate-900">
                          {itm.quantity} {itm.unit}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-400">
                      {conv.status === "DRAFTED"
                        ? "Pending Warehouse Dispatch"
                        : conv.status === "IN_TRANSIT"
                          ? "Convoy arriving — confirm intake to credit Storage Room"
                          : "Delivered & Added to Storage Room"}
                    </span>
                    {conv.status === "IN_TRANSIT" && (
                      <button
                        onClick={() => confirmShelterIntake(conv.id)}
                        disabled={confirmingConvoyId === conv.id}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold hover:bg-emerald-800 flex items-center gap-1"
                      >
                        <CheckCircle2 size={13} />
                        {confirmingConvoyId === conv.id ? "Confirming..." : "Confirm Shelter Intake"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* REQUEST GOODS / MEDICINES FROM CENTRAL INVENTORY */}
        <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div>
              <h3 className="font-bold text-sm text-slate-900">
                Request Goods / Medicines from Central Inventory ({myInventoryRequests.length})
              </h3>
              <p className="text-xs text-slate-500">
                Submit supply requisitions to Inventory Manager — assigned Truck Driver will upload photo &amp; signature before departure.
              </p>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const itm = centralInventory.find((i) => i.id === reqInvItemId) || centralInventory[0];
              if (!itm) return;
              const r = await fetch("/api/inventory/requests", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  shelter_id: shelterId,
                  shelter_name: shelter?.name,
                  requested_by_name: shelter?.contact_person || "Shelter Manager",
                  items: [{ item_id: itm.id, name: itm.name, quantity: Number(reqInvQty) || 10, unit: itm.unit || "Units" }],
                  urgency: reqInvUrgency,
                  notes: reqInvNotes,
                }),
              });
              if (r.ok) {
                setReqInvNotes("");
                loadShelter();
              } else {
                const err = await r.json().catch(() => ({}));
                alert(err.detail || "Failed to submit inventory request");
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-6 gap-2 text-xs bg-indigo-50/50 border border-indigo-100 rounded-xl p-3"
          >
            <select
              value={reqInvItemId}
              onChange={(e) => setReqInvItemId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 sm:col-span-2"
            >
              {centralInventory.map((itm) => (
                <option key={itm.id} value={itm.id}>
                  {itm.name} ({itm.available} {itm.unit} avail)
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={reqInvQty}
              onChange={(e) => setReqInvQty(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
              placeholder="Qty"
            />
            <select
              value={reqInvUrgency}
              onChange={(e) => setReqInvUrgency(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
            >
              <option value="CRITICAL">CRITICAL</option>
              <option value="HIGH">HIGH</option>
              <option value="NORMAL">NORMAL</option>
            </select>
            <input
              type="text"
              value={reqInvNotes}
              onChange={(e) => setReqInvNotes(e.target.value)}
              placeholder="Notes / Patient ward..."
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
            />
            <button type="submit" className="rounded-lg bg-indigo-600 text-white font-bold px-3 py-2 hover:bg-indigo-700">
              + Send Request
            </button>
          </form>

          {myInventoryRequests.length > 0 && (
            <div className="grid md:grid-cols-2 gap-3 text-xs">
              {myInventoryRequests.slice(0, 6).map((mr) => (
                <div key={mr.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">
                      {(mr.items || []).map((i: any) => `${i.name} (${i.quantity} ${i.unit})`).join(", ")}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {mr.id} · {mr.assigned_driver_name ? `Driver: ${mr.assigned_driver_name}` : "Awaiting Inventory Approval"}
                    </div>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${mr.status === "DELIVERED"
                      ? "bg-emerald-100 text-emerald-800"
                      : mr.status === "IN_TRANSIT"
                        ? "bg-blue-100 text-blue-800"
                        : mr.status === "APPROVED_FOR_PICKUP"
                          ? "bg-indigo-100 text-indigo-800"
                          : "bg-amber-100 text-amber-800"
                    }`}>
                    {mr.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* SHELTER-TO-SHELTER MUTUAL AID (INCOMING & OUTGOING HELP REQUESTS) */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="font-bold text-sm text-slate-900">
              Incoming Help Requests from Nearby Shelters ({peerIncoming.length})
            </h3>
            {peerIncoming.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center">No incoming mutual-aid requests.</div>
            ) : (
              <div className="space-y-2.5">
                {peerIncoming.map((pr) => (
                  <div key={pr.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-900">From: {pr.from_shelter_name}</div>
                        <div className="text-[11px] text-slate-500">
                          {pr.help_type} · Qty: <strong>{pr.quantity}</strong> · {pr.details}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px]">{pr.status}</span>
                    </div>
                    {pr.status === "PENDING" && (
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={async () => {
                            await fetch(`/api/shelters/peer-help/${pr.id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ decision: "DECLINE", actor_name: shelter?.contact_person }),
                            });
                            loadShelter();
                          }}
                          className="px-2.5 py-1 rounded-lg border border-red-200 text-red-700 font-bold"
                        >
                          Decline
                        </button>
                        <button
                          onClick={async () => {
                            await fetch(`/api/shelters/peer-help/${pr.id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ decision: "ACCEPT", actor_name: shelter?.contact_person }),
                            });
                            loadShelter();
                          }}
                          className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                        >
                          Accept Help
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="font-bold text-sm text-slate-900">
              My Outgoing Help Requests to Other Shelters ({peerOutgoing.length})
            </h3>
            {peerOutgoing.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center">
                Go to Shelter Network to request help from any nearby shelter.
              </div>
            ) : (
              <div className="space-y-2.5">
                {peerOutgoing.map((pr) => (
                  <div key={pr.id} className="rounded-xl border border-slate-200 p-3 text-xs flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-900">To: {pr.to_shelter_name}</div>
                      <div className="text-[11px] text-slate-500">
                        {pr.help_type} · Qty: <strong>{pr.quantity}</strong> · {pr.details}
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded bg-indigo-50 text-indigo-800 font-bold text-[10px]">
                      {pr.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* SHELTER BLUEPRINT: FLOORS, ROOMS, BEDS & VOLUNTEER ASSIGNMENT */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
            <div>
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <Layers size={18} className="text-indigo-600" />
                Shelter Blueprint (Floors, Rooms, Beds &amp; Volunteer Access)
              </h3>
              <p className="text-xs text-slate-500">
                Edit floors, room bed capacity, assign room volunteers, and designate a Storage Room volunteer.
              </p>
            </div>
            <button
              onClick={openAddRoomModal}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 flex items-center gap-1.5 shadow-sm"
            >
              <Plus size={15} />
              Add Floor / Room
            </button>
          </div>

          {(() => {
            const floorGroups: Record<string, { floorNum: number; floorName: string; rooms: ShelterRoom[] }> = {};
            rooms.forEach((r) => {
              const key = `${r.floor_number}|${r.floor_name}`;
              if (!floorGroups[key]) {
                floorGroups[key] = { floorNum: r.floor_number, floorName: r.floor_name, rooms: [] };
              }
              floorGroups[key].rooms.push(r);
            });
            const sortedFloors = Object.values(floorGroups).sort((a, b) => a.floorNum - b.floorNum);

            return sortedFloors.map((fl) => (
              <div key={`${fl.floorNum}-${fl.floorName}`} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-xs uppercase tracking-wider text-slate-700 flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono">F{fl.floorNum}</span>
                    {fl.floorName}
                  </div>
                  <span className="text-[11px] text-slate-500">{fl.rooms.length} room(s)</span>
                </div>

                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {fl.rooms.map((room) => {
                    const isStorage = room.room_type === "STORAGE";
                    const freeBeds = Math.max(0, room.total_beds - room.filled_beds);
                    const pct = room.total_beds > 0 ? Math.round((room.filled_beds / room.total_beds) * 100) : 0;

                    return (
                      <div
                        key={room.id}
                        className={`rounded-xl border p-4 bg-white space-y-3 ${isStorage ? "border-indigo-300 ring-1 ring-indigo-100" : "border-slate-200"
                          }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${isStorage
                                  ? "bg-indigo-100 text-indigo-800"
                                  : room.room_type === "MEDICAL"
                                    ? "bg-rose-100 text-rose-800"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                            >
                              {room.room_type}
                            </span>
                            <h4 className="font-bold text-sm text-slate-900 mt-1 flex items-center gap-1.5">
                              {isStorage ? <Package size={14} className="text-indigo-600" /> : <DoorOpen size={14} className="text-slate-500" />}
                              {room.room_name}
                            </h4>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => openEditRoomModal(room)}
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600"
                              title="Edit Room / Floor / Beds"
                            >
                              <Edit3 size={12} />
                            </button>
                            <button
                              onClick={() => handleDeleteRoom(room.id)}
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-red-50 text-red-600"
                              title="Delete Room"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>

                        {!isStorage ? (
                          <div className="space-y-2 text-xs">
                            <div className="flex justify-between text-slate-600">
                              <span>
                                Beds Filled: <strong className="text-slate-900">{room.filled_beds}</strong> / {room.total_beds}
                              </span>
                              <span className="font-bold text-emerald-700">{freeBeds} free</span>
                            </div>
                            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                              <div
                                className={`h-full ${pct >= 90 ? "bg-red-500" : "bg-emerald-500"}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between pt-1">
                              <span className="text-[11px] text-slate-400">Quick Bed Update:</span>
                              <div className="flex gap-1">
                                <button
                                  onClick={() => quickRoomPatch(room.id, { filled_beds: Math.max(0, room.filled_beds - 1) })}
                                  className="px-2 py-0.5 rounded border border-slate-200 hover:bg-slate-100 font-bold"
                                >
                                  -1
                                </button>
                                <button
                                  onClick={() => quickRoomPatch(room.id, { filled_beds: Math.min(room.total_beds, room.filled_beds + 1) })}
                                  className="px-2 py-0.5 rounded bg-emerald-600 text-white hover:bg-emerald-700 font-bold"
                                >
                                  +1
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="text-[11px] text-indigo-800 bg-indigo-50 rounded-lg p-2.5">
                            <strong>Storage Room Access:</strong> Assigned volunteer manages shelter relief stock &amp; approves room material requests.
                          </div>
                        )}

                        <div className="pt-2 border-t border-slate-100 text-xs space-y-1">
                          <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                            <UserCheck size={12} className="text-indigo-600" />
                            Assigned Volunteer
                          </label>
                          <select
                            value={room.assigned_volunteer_id || ""}
                            onChange={(e) => quickRoomPatch(room.id, { assigned_volunteer_id: e.target.value })}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                          >
                            <option value="">-- Unassigned --</option>
                            {volunteers.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.name} ({v.specialization || v.district})
                              </option>
                            ))}
                          </select>
                          {shelter?.disaster_activation_status === "ACTIVE_FOR_DISASTER" && (
                            <p className="text-[10px] text-slate-500">
                              {volunteers.length === 0
                                ? `No volunteers have accepted ${shelter.active_disaster_name} yet.`
                                : `Showing only volunteers opted-in for ${shelter.active_disaster_name}.`}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ));
          })()}
        </div>

        {/* STORAGE ROOM STOCK & IN-SHELTER MATERIAL REQUESTS */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Package size={16} className="text-indigo-600" />
              Storage Room Stock ({storageItems.length} items)
            </h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {storageItems.map((st) => (
                <div key={st.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                  <div>
                    <div className="font-bold text-slate-800">{st.item_name}</div>
                    <div className="text-[10px] text-slate-500">{st.category}</div>
                  </div>
                  <div className="font-mono font-bold text-indigo-700">
                    {st.quantity} {st.unit}
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handleAddStorageStock} className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 text-xs">
              <input
                type="text"
                required
                value={newStockName}
                onChange={(e) => setNewStockName(e.target.value)}
                placeholder="Item name..."
                className="flex-1 min-w-[120px] rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
              <input
                type="number"
                min={1}
                value={newStockQty}
                onChange={(e) => setNewStockQty(Number(e.target.value))}
                className="w-20 rounded-lg border border-slate-300 px-2 py-1.5"
              />
              <input
                type="text"
                value={newStockUnit}
                onChange={(e) => setNewStockUnit(e.target.value)}
                placeholder="Unit"
                className="w-20 rounded-lg border border-slate-300 px-2 py-1.5"
              />
              <button type="submit" className="rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white hover:bg-indigo-700">
                + Restock
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-slate-900">
              Room-to-Storage Material Requests ({materialRequests.length})
            </h3>
            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {materialRequests.length === 0 ? (
                <div className="text-xs text-slate-400 py-8 text-center">
                  No material requests from rooms yet.
                </div>
              ) : (
                materialRequests.map((mr) => (
                  <div key={mr.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-bold text-slate-900">{mr.item_name}</span>{" "}
                        <span className="font-mono text-indigo-700 font-bold">
                          ({mr.quantity} {mr.unit})
                        </span>
                        <div className="text-[11px] text-slate-500">
                          From: <strong>{mr.room_name}</strong> · By {mr.requested_by_name}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${mr.status === "APPROVED"
                            ? "bg-emerald-50 text-emerald-700"
                            : mr.status === "REJECTED"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-800"
                          }`}
                      >
                        {mr.status}
                      </span>
                    </div>
                    {mr.status === "PENDING" && (
                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          onClick={() => handleMaterialDecision(mr.id, "REJECT")}
                          className="px-2.5 py-1 rounded-lg border border-red-200 text-red-700 font-bold hover:bg-red-50"
                        >
                          Reject
                        </button>
                        <button
                          onClick={() => handleMaterialDecision(mr.id, "APPROVE")}
                          className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                        >
                          Approve &amp; Issue
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* ACQUIRED PATIENTS / OCCUPIED BEDS REGISTRY (CLICK BOX FOR FULL DETAILS) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
            <div>
              <h3 className="font-bold text-base text-slate-900">
                Acquired Patients &amp; Occupied Beds ({shelterBeds.filter((b) => b.status === "OCCUPIED").length})
              </h3>
              <p className="text-xs text-slate-500">
                Live patient/refugee records synced from room volunteers — click any patient box to view full details.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-800">
                Acquired: {shelterBeds.filter((b) => b.status === "OCCUPIED").length}
              </span>
              <span className="px-3 py-1 rounded-lg bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                Critical: {shelterBeds.filter((b) => b.status === "OCCUPIED" && b.condition === "CRITICAL").length}
              </span>
              <input
                type="text"
                value={bedSearch}
                onChange={(e) => setBedSearch(e.target.value)}
                placeholder="Filter by patient, bed #, room..."
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs w-56"
              />
            </div>
          </div>

          {(() => {
            const filteredBeds = shelterBeds
              .filter((b) => b.status === "OCCUPIED")
              .filter((b) => {
                const q = bedSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  (b.patient_name || "").toLowerCase().includes(q) ||
                  (b.bed_number || "").toLowerCase().includes(q) ||
                  (b.room_name || "").toLowerCase().includes(q) ||
                  (b.phone_or_contact || "").toLowerCase().includes(q)
                );
              });

            if (filteredBeds.length === 0) {
              return (
                <div className="text-xs text-slate-400 py-8 text-center border border-dashed border-slate-200 rounded-xl">
                  No patients/refugees recorded on beds yet. Room volunteers can admit patients from their Volunteer Portal.
                </div>
              );
            }

            return (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-96 overflow-y-auto pr-1">
                {filteredBeds.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedPatientBed(b)}
                    className="text-left rounded-xl border border-slate-200 bg-slate-50 hover:bg-indigo-50/50 hover:border-indigo-300 p-3.5 text-xs transition space-y-1.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-indigo-600 text-white font-mono font-bold text-[10px]">
                        {b.bed_number}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${b.condition === "CRITICAL"
                            ? "bg-red-100 text-red-700"
                            : b.condition === "INJURED"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                      >
                        {b.condition}
                      </span>
                    </div>
                    <div className="font-bold text-sm text-slate-900 truncate">{b.patient_name}</div>
                    <div className="text-[11px] text-slate-600 truncate">
                      {b.room_name}
                    </div>
                    <div className="text-[10px] font-semibold text-indigo-700 pt-0.5">
                      Click to view full patient details →
                    </div>
                  </button>
                ))}
              </div>
            );
          })()}
        </div>

        {/* PATIENT FULL DETAILS MODAL */}
        {selectedPatientBed && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-start justify-between border-b pb-3">
                <div>
                  <span className="px-2 py-0.5 rounded bg-indigo-600 text-white font-mono font-bold text-[10px]">
                    BED {selectedPatientBed.bed_number}
                  </span>
                  <h3 className="font-bold text-lg text-slate-900 mt-1">
                    {selectedPatientBed.patient_name}
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedPatientBed(null)}
                  className="text-slate-400 hover:text-slate-700 text-sm font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Condition</div>
                  <div className="font-bold text-slate-900 mt-0.5">{selectedPatientBed.condition}</div>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Age / Gender</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {selectedPatientBed.age ? `${selectedPatientBed.age} yrs` : "N/A"} · {selectedPatientBed.gender || "Other"}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Room / Ward</div>
                  <div className="font-bold text-slate-900 mt-0.5">{selectedPatientBed.room_name}</div>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Family Contact</div>
                  <div className="font-bold text-slate-900 mt-0.5">{selectedPatientBed.phone_or_contact || "Not provided"}</div>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100 col-span-2">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Recorded By &amp; Admitted At</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {selectedPatientBed.recorded_by_name || "Volunteer"} ·{" "}
                    {selectedPatientBed.admitted_at ? new Date(selectedPatientBed.admitted_at).toLocaleString() : "Active"}
                  </div>
                </div>
                {selectedPatientBed.notes && (
                  <div className="rounded-lg bg-amber-50 p-2.5 border border-amber-100 col-span-2">
                    <div className="text-[10px] font-bold uppercase text-amber-700">Medical / Triage Notes</div>
                    <div className="text-amber-950 mt-0.5">{selectedPatientBed.notes}</div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setSelectedPatientBed(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/shelters/${shelterId}/beds/${selectedPatientBed.id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ status: "AVAILABLE" }),
                    });
                    setSelectedPatientBed(null);
                    loadShelter();
                  }}
                  className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700"
                >
                  Discharge / Free Bed
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CROSS-SHELTER PATIENT SEARCH & INQUIRY COORDINATION */}
        <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div>
              <h3 className="font-bold text-base text-slate-900">
                Cross-Shelter Patient Search &amp; Inquiry Coordination
              </h3>
              <p className="text-xs text-slate-500">
                Search across all shelters first; if not listed, ask other shelters whether a patient is available there.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-800 text-xs font-bold">
              {incomingInquiries.filter((i) => i.status === "PENDING").length} Incoming Inquiry
            </span>
          </div>

          {/* STEP 1: SEARCH BEFORE ASKING */}
          <div className="flex flex-wrap gap-2 text-xs">
            <input
              type="text"
              value={crossSearchQuery}
              onChange={(e) => setCrossSearchQuery(e.target.value)}
              placeholder="Search patient name or phone across ALL shelters..."
              className="flex-1 min-w-[220px] rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                const r = await fetch(`/api/refugees/search?q=${encodeURIComponent(crossSearchQuery)}`);
                if (r.ok) {
                  const d = await r.json();
                  setCrossSearchResults(d.items || []);
                  setCrossSearched(true);
                }
              }}
              className="rounded-xl bg-slate-900 text-white font-bold px-4 py-2 text-xs hover:bg-slate-800"
            >
              Search All Shelters
            </button>
          </div>

          {crossSearched && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 text-xs">
              <div className="font-bold text-slate-800">
                Search Results ({crossSearchResults.length})
              </div>
              {crossSearchResults.length > 0 ? (
                <div className="grid sm:grid-cols-2 gap-2">
                  {crossSearchResults.map((r) => (
                    <div key={r.id} className="rounded-lg bg-white border border-emerald-200 p-2.5 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-900">{r.patient_name}</div>
                        <div className="text-[11px] text-slate-600">
                          {r.shelter_name} · {r.room_name} ({r.bed_number})
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-extrabold text-[10px]">
                        AVAILABLE
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-slate-500">
                  No direct bed match found for &ldquo;{crossSearchQuery}&rdquo;. Send an inquiry to other shelters below.
                </div>
              )}

              {/* STEP 2: SEND INQUIRY TO SHELTER(S) */}
              {crossSearchQuery.trim() && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
                  <select
                    value={inqTargetShelter}
                    onChange={(e) => setInqTargetShelter(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">Ask All Shelters</option>
                    {allSheltersList
                      .filter((sh) => sh.id !== shelterId)
                      .map((sh) => (
                        <option key={sh.id} value={sh.id}>
                          {sh.name}
                        </option>
                      ))}
                  </select>
                  <input
                    type="text"
                    value={inqNotes}
                    onChange={(e) => setInqNotes(e.target.value)}
                    placeholder="Optional note (age, clothing, family contact)..."
                    className="flex-1 min-w-[180px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const r = await fetch("/api/shelters/patient-inquiries", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          from_id: shelterId,
                          from_name: shelter?.name || "Shelter Manager",
                          from_role: "shelter_manager",
                          to_shelter_id: inqTargetShelter,
                          patient_name: crossSearchQuery.trim(),
                          notes: inqNotes,
                        }),
                      });
                      if (r.ok) {
                        setInqNotes("");
                        loadShelter();
                      }
                    }}
                    className="rounded-lg bg-indigo-600 text-white font-bold px-3.5 py-1.5 text-xs hover:bg-indigo-700"
                  >
                    Send Patient Inquiry
                  </button>
                </div>
              )}
            </div>
          )}

          {/* INCOMING & SENT INQUIRIES */}
          <div className="grid lg:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <div className="font-bold text-slate-700 uppercase text-[11px]">
                Incoming Inquiries from Other Shelters / Officer ({incomingInquiries.length})
              </div>
              {incomingInquiries.length === 0 ? (
                <div className="text-slate-400 py-4 text-center border border-dashed rounded-xl">No incoming patient inquiries.</div>
              ) : (
                incomingInquiries.slice(0, 5).map((iq) => (
                  <div key={iq.id} className="rounded-xl border border-slate-200 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-slate-900">Looking for: {iq.patient_name}</span>
                        <div className="text-[11px] text-slate-500">From: {iq.from_name}</div>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${iq.status === "AVAILABLE_HERE"
                          ? "bg-emerald-100 text-emerald-800"
                          : iq.status === "NOT_HERE"
                            ? "bg-slate-200 text-slate-700"
                            : "bg-amber-100 text-amber-800"
                        }`}>
                        {iq.status}
                      </span>
                    </div>
                    {iq.status === "PENDING" && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/shelters/patient-inquiries/${iq.id}/respond`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                status: "AVAILABLE_HERE",
                                responding_shelter_id: shelterId,
                                responding_shelter_name: shelter?.name,
                                responded_by_name: shelter?.contact_person || "Shelter Manager",
                              }),
                            });
                            loadShelter();
                          }}
                          className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                        >
                          Yes, Available Here
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/shelters/patient-inquiries/${iq.id}/respond`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                status: "NOT_HERE",
                                responding_shelter_id: shelterId,
                                responding_shelter_name: shelter?.name,
                              }),
                            });
                            loadShelter();
                          }}
                          className="px-3 py-1 rounded-lg border border-slate-300 text-slate-700 font-bold hover:bg-slate-100"
                        >
                          Not Here
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <div className="font-bold text-slate-700 uppercase text-[11px]">
                Sent Inquiries &amp; Replies ({outgoingInquiries.length})
              </div>
              {outgoingInquiries.length === 0 ? (
                <div className="text-slate-400 py-4 text-center border border-dashed rounded-xl">No inquiries sent yet.</div>
              ) : (
                outgoingInquiries.slice(0, 5).map((iq) => (
                  <div key={iq.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900">{iq.patient_name}</div>
                      <div className="text-[11px] text-slate-500">
                        To: {iq.to_shelter_name}
                        {iq.responding_shelter_name ? ` · Reply from ${iq.responding_shelter_name}` : ""}
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${iq.status === "AVAILABLE_HERE"
                        ? "bg-emerald-100 text-emerald-800"
                        : iq.status === "NOT_HERE"
                          ? "bg-slate-200 text-slate-700"
                          : "bg-amber-100 text-amber-800"
                      }`}>
                      {iq.status === "AVAILABLE_HERE" ? "AVAILABLE HERE" : iq.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* ADD / EDIT ROOM MODAL */}
        {showRoomModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="font-bold text-base text-slate-900">
                  {editingRoom ? "Edit Shelter Room / Floor" : "Add Floor / Room to Blueprint"}
                </h3>
                <button onClick={() => setShowRoomModal(false)} className="text-slate-400 hover:text-slate-700">
                  ✕
                </button>
              </div>
              <form onSubmit={handleSaveRoom} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700">Floor Number</label>
                    <input
                      type="number"
                      value={rmFloorNum}
                      onChange={(e) => setRmFloorNum(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700">Floor Name</label>
                    <input
                      type="text"
                      required
                      value={rmFloorName}
                      onChange={(e) => setRmFloorName(e.target.value)}
                      placeholder="e.g. Ground Floor, Floor 1"
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700">Room Name</label>
                    <input
                      type="text"
                      required
                      value={rmName}
                      onChange={(e) => setRmName(e.target.value)}
                      placeholder="e.g. Room 102, Storage S-01"
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700">Room Type</label>
                    <select
                      value={rmType}
                      onChange={(e) => setRmType(e.target.value as any)}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2 bg-white"
                    >
                      <option value="WARD">WARD (Evacuee Beds)</option>
                      <option value="MEDICAL">MEDICAL (Care Bay)</option>
                      <option value="STORAGE">STORAGE (Relief Material)</option>
                    </select>
                  </div>
                </div>
                {rmType !== "STORAGE" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700">Total Beds</label>
                      <input
                        type="number"
                        min={1}
                        value={rmTotalBeds}
                        onChange={(e) => setRmTotalBeds(Number(e.target.value))}
                        className="mt-1 w-full rounded-xl border border-slate-300 p-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700">Filled Beds</label>
                      <input
                        type="number"
                        min={0}
                        value={rmFilledBeds}
                        onChange={(e) => setRmFilledBeds(Number(e.target.value))}
                        className="mt-1 w-full rounded-xl border border-slate-300 p-2"
                      />
                    </div>
                  </div>
                )}
                <div>
                  <label className="font-bold text-slate-700">Assign Volunteer</label>
                  <select
                    value={rmVolId}
                    onChange={(e) => setRmVolId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2 bg-white"
                  >
                    <option value="">-- Unassigned --</option>
                    {volunteers.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.specialization || v.district})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowRoomModal(false)} className="rounded-xl border px-4 py-2 font-semibold">
                    Cancel
                  </button>
                  <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700">
                    Save Room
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
