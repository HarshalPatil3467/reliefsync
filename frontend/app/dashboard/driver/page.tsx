"use client";

import { useEffect, useRef, useState } from "react";
import { Shell } from "../../../components/Shell";
import { Truck, Camera, PenTool, CheckCircle2, RefreshCw, Package, MapPin } from "lucide-react";

export default function TruckDriverDashboardPage() {
  const [driverUser, setDriverUser] = useState<any>(null);
  const [convoys, setConvoys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedConvoy, setSelectedConvoy] = useState<any>(null);

  // Dispatch declaration form state
  const [vehicleNo, setVehicleNo] = useState("MH-04-TR-4412");
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [typedSignature, setTypedSignature] = useState("");
  const [declarationChecked, setDeclarationChecked] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasCanvasSig, setHasCanvasSig] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("reliefsync_user");
        if (raw) {
          const u = JSON.parse(raw);
          setDriverUser(u);
          if (u.vehicle_number) setVehicleNo(u.vehicle_number);
          if (u.name) setTypedSignature(u.name);
        }
      } catch {}
    }
    loadConvoys();
  }, []);

  async function loadConvoys() {
    setLoading(true);
    try {
      const res = await fetch("/api/distributions");
      if (res.ok) {
        const json = await res.json();
        setConvoys(json.items || json.data || []);
      }
    } finally {
      setLoading(false);
    }
  }

  function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      alert("Dispatch photo must be under 1 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function startDraw(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    drawingRef.current = true;
  }

  function onDraw(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
    setHasCanvasSig(true);
  }

  function stopDraw() {
    drawingRef.current = false;
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasCanvasSig(false);
  }

  async function handleSubmitDispatch(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedConvoy) return;
    if (!photoDataUrl) {
      alert("Please upload a photo of the loaded goods before dispatching.");
      return;
    }
    const sigValue = hasCanvasSig && canvasRef.current
      ? canvasRef.current.toDataURL("image/png")
      : typedSignature.trim();
    if (!sigValue) {
      alert("Please draw or type your signature.");
      return;
    }

    const itemSummary = (selectedConvoy.items || [])
      .map((i: any) => `${i.name} (${i.quantity} ${i.unit})`)
      .join(", ");
    const declarationText = `I, ${driverUser?.name || "Truck Driver"}, declare that I have received [${itemSummary}] in full quantity from ${selectedConvoy.origin_warehouse} for delivery to ${selectedConvoy.destination_name}.`;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/distributions/${selectedConvoy.id}/driver-dispatch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          driver_id: driverUser?.id || "u_driver",
          driver_name: driverUser?.name || "Truck Driver",
          vehicle_number: vehicleNo,
          dispatch_photo: photoDataUrl,
          driver_signature: sigValue,
          declaration_text: declarationText,
          accepted_declaration: declarationChecked,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.detail || "Failed to submit dispatch declaration");
        return;
      }
      setSelectedConvoy(null);
      setPhotoDataUrl("");
      clearCanvas();
      await loadConvoys();
    } finally {
      setSubmitting(false);
    }
  }

  const readyList = convoys.filter((c) => c.status === "READY_FOR_PICKUP" || c.status === "DRAFTED");
  const activeList = convoys.filter((c) => c.status === "IN_TRANSIT" || c.status === "DELIVERED");

  return (
    <Shell
      title="Truck Driver Dispatch & Handover Portal"
      subtitle="Verify warehouse goods, upload dispatch photo, sign digital handover declaration, and depart for disaster shelters."
    >
      <div className="space-y-6 max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <Truck size={22} />
            </div>
            <div>
              <div className="font-bold text-slate-900">{driverUser?.name || "Truck Driver"}</div>
              <div className="text-xs text-slate-500">
                Vehicle: <span className="font-mono font-bold text-slate-700">{vehicleNo}</span> · Ready Pickups: {readyList.length}
              </div>
            </div>
          </div>
          <button
            onClick={loadConvoys}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-1.5"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh Convoys
          </button>
        </div>

        {/* READY FOR PICKUP CONVOYS */}
        <div className="space-y-3">
          <h3 className="font-extrabold text-sm uppercase tracking-wider text-slate-700">
            Assigned Pickups Awaiting Photo &amp; Signature Declaration ({readyList.length})
          </h3>
          {readyList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
              No pending pickups assigned right now. Inventory Manager will assign pickups here when approving shelter requests.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {readyList.map((c) => (
                <div key={c.id} className="rounded-2xl border border-amber-200 bg-white p-5 shadow-xs space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                        {c.status}
                      </span>
                      <h4 className="font-bold text-sm text-slate-900 mt-1">{c.destination_name}</h4>
                      <div className="text-xs text-slate-500 flex items-center gap-1">
                        <MapPin size={12} /> From: {c.origin_warehouse}
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-600">{c.id}</span>
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1 text-xs">
                    <div className="font-bold text-slate-700 flex items-center gap-1">
                      <Package size={12} /> Goods Manifest:
                    </div>
                    {(c.items || []).map((itm: any, idx: number) => (
                      <div key={idx} className="flex justify-between">
                        <span>{itm.name}</span>
                        <span className="font-mono font-bold">{itm.quantity} {itm.unit}</span>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => {
                      setSelectedConvoy(c);
                      setPhotoDataUrl("");
                      clearCanvas();
                    }}
                    className="w-full rounded-xl bg-indigo-600 text-white font-bold text-xs py-2.5 hover:bg-indigo-700"
                  >
                    Upload Photo, Sign Declaration &amp; Dispatch
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* IN_TRANSIT & DELIVERED HISTORY */}
        <div className="space-y-3">
          <h3 className="font-extrabold text-sm uppercase tracking-wider text-slate-700">
            Dispatched &amp; Delivered Convoys ({activeList.length})
          </h3>
          <div className="grid md:grid-cols-2 gap-4">
            {activeList.map((c) => (
              <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{c.destination_name}</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                    c.status === "DELIVERED" ? "bg-emerald-100 text-emerald-800" : "bg-blue-100 text-blue-800"
                  }`}>
                    {c.status}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {c.id} · Vehicle: {c.vehicle_number || vehicleNo}
                </div>
                {c.declaration_text && (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2 text-[11px] text-emerald-900">
                    <CheckCircle2 size={12} className="inline mr-1" />
                    {c.declaration_text}
                  </div>
                )}
                {c.dispatch_photo && (
                  <div className="flex items-center gap-3 pt-1">
                    <img src={c.dispatch_photo} alt="Dispatch proof" className="h-14 w-20 object-cover rounded-lg border" />
                    {c.driver_signature?.startsWith("data:image") ? (
                      <img src={c.driver_signature} alt="Driver signature" className="h-12 bg-slate-50 rounded border px-2" />
                    ) : c.driver_signature ? (
                      <span className="font-serif italic text-sm text-slate-800 border-b border-slate-300 px-2">
                        {c.driver_signature}
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* DISPATCH DECLARATION MODAL */}
        {selectedConvoy && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
            <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b pb-3">
                <div>
                  <h3 className="font-bold text-base text-slate-900">
                    Goods Dispatch Handover Declaration
                  </h3>
                  <p className="text-xs text-slate-500">
                    {selectedConvoy.id} → {selectedConvoy.destination_name}
                  </p>
                </div>
                <button onClick={() => setSelectedConvoy(null)} className="text-slate-400 hover:text-slate-700">✕</button>
              </div>

              <form onSubmit={handleSubmitDispatch} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Vehicle Number</label>
                  <input
                    type="text"
                    required
                    value={vehicleNo}
                    onChange={(e) => setVehicleNo(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                    <Camera size={14} /> Dispatch Photo of Loaded Goods (JPG/PNG &lt; 1 MB) *
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    className="w-full rounded-lg border border-slate-300 p-2 text-xs"
                  />
                  {photoDataUrl && (
                    <img src={photoDataUrl} alt="Loaded goods preview" className="mt-2 h-28 w-full object-cover rounded-xl border" />
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-700 flex items-center gap-1.5">
                      <PenTool size={14} /> Truck Driver Signature *
                    </label>
                    <button type="button" onClick={clearCanvas} className="text-[11px] text-indigo-600 font-bold hover:underline">
                      Clear Pad
                    </button>
                  </div>
                  <canvas
                    ref={canvasRef}
                    width={420}
                    height={90}
                    onMouseDown={startDraw}
                    onMouseMove={onDraw}
                    onMouseUp={stopDraw}
                    onMouseLeave={stopDraw}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 cursor-crosshair"
                  />
                  <input
                    type="text"
                    value={typedSignature}
                    onChange={(e) => setTypedSignature(e.target.value)}
                    placeholder="Or type full signature name"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                </div>

                <label className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={declarationChecked}
                    onChange={(e) => setDeclarationChecked(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span className="text-[11px] text-amber-950 font-semibold">
                    I declare that I have verified and loaded all listed goods/medicines in full quantity for delivery to{" "}
                    <strong>{selectedConvoy.destination_name}</strong>.
                  </span>
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedConvoy(null)}
                    className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {submitting ? "Submitting..." : "Sign & Start Delivery (IN_TRANSIT)"}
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
