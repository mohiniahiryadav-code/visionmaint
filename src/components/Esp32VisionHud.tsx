"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, ExternalLink } from "lucide-react";
import type {
  HudLiveState,
  Industry,
  MaintenanceSnapshot,
  SmartGlassesModel,
} from "@/types";

const PRESET_ESP32_URLS = [
  { label: "192.168.1.50", url: "http://192.168.1.50:81/stream" },
  { label: "192.168.4.1", url: "http://192.168.4.1:81/stream" },
  { label: "10.0.0.42", url: "http://10.0.0.42:81/stream" },
];

interface Props {
  hudState: HudLiveState;
  selectedIndustry: Industry | null;
  recommendedGlasses: SmartGlassesModel | null;
  repairTimerSeconds: number;
  canPrevStep: boolean;
  canNextStep: boolean;
  savingRecord: boolean;
  onPrevStep: () => void;
  onNextStep: () => void;
  onLogRepair: () => void;
  onUpdateSettings: (patch: {
    overlayOpacity?: number;
    nightThermalFilter?: "none" | "night" | "thermal";
    telemetry?: Partial<HudLiveState["telemetry"]>;
  }) => Promise<void>;
  onCaptureSnapshot: (snapshot: MaintenanceSnapshot) => void;
}

export function Esp32VisionHud({
  hudState,
  selectedIndustry,
  recommendedGlasses,
  repairTimerSeconds,
  canPrevStep,
  canNextStep,
  savingRecord,
  onPrevStep,
  onNextStep,
  onLogRepair,
  onUpdateSettings,
  onCaptureSnapshot,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [streamInput, setStreamInput] = useState(
    hudState.telemetry.streamUrl || "http://192.168.1.50:81/stream"
  );
  const [includeHudInCapture, setIncludeHudInCapture] = useState(true);
  const [esp32Error, setEsp32Error] = useState<string | null>(null);
  const [captureFlash, setCaptureFlash] = useState(false);
  const [isHttps, setIsHttps] = useState(false);

  const mode = hudState.telemetry.mode;
  const filter = hudState.nightThermalFilter;
  const opacity = hudState.overlayOpacity;
  const payload = hudState.currentPayload;

  // Automatically default to Demo Simulator when served over HTTPS (mixed-content safe for cloud demos)
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.protocol === "https:") {
      setIsHttps(true);
      if (hudState.telemetry.mode !== "simulator") {
        onUpdateSettings({
          telemetry: { mode: "simulator", connected: true },
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mm = String(Math.floor(repairTimerSeconds / 60)).padStart(2, "0");
  const ss = String(repairTimerSeconds % 60).padStart(2, "0");

  // Studio Optical Calibration Feed (Neutral Obsidian #0B0D10)
  useEffect(() => {
    if (mode !== "simulator") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let tick = 0;

    const render = () => {
      tick += 0.015;
      const w = canvas.width;
      const h = canvas.height;

      if (filter === "thermal") {
        ctx.fillStyle = "#161117";
      } else if (filter === "night") {
        ctx.fillStyle = "#09130C";
      } else {
        ctx.fillStyle = "#0B0D10";
      }
      ctx.fillRect(0, 0, w, h);

      // Subtle technical framing grid
      ctx.strokeStyle =
        filter === "night"
          ? "rgba(74, 222, 128, 0.08)"
          : filter === "thermal"
          ? "rgba(234, 88, 12, 0.10)"
          : "rgba(226, 232, 240, 0.05)";
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
        ctx.stroke();
      }

      const cx = w / 2;
      const cy = h / 2;
      const strokeNeutral =
        filter === "night"
          ? "rgba(134, 239, 172, 0.45)"
          : filter === "thermal"
          ? "rgba(251, 146, 60, 0.50)"
          : "rgba(248, 250, 252, 0.30)";

      // Outer studio sensor frame corners
      const pad = 22;
      const cornerLen = 18;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.lineWidth = 1.5;
      [
        [pad, pad, 1, 1],
        [w - pad, pad, -1, 1],
        [pad, h - pad, 1, -1],
        [w - pad, h - pad, -1, -1],
      ].forEach(([x, y, dx, dy]) => {
        ctx.beginPath();
        ctx.moveTo(x + dx * cornerLen, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y + dy * cornerLen);
        ctx.stroke();
      });

      // Center optical reticle
      ctx.strokeStyle = strokeNeutral;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 110, cy);
      ctx.lineTo(cx - 24, cy);
      ctx.moveTo(cx + 24, cy);
      ctx.lineTo(cx + 110, cy);
      ctx.moveTo(cx, cy - 80);
      ctx.lineTo(cx, cy - 24);
      ctx.moveTo(cx, cy + 24);
      ctx.lineTo(cx, cy + 80);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle animated telemetry indicator ring
      ctx.strokeStyle = "#EA580C";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 52, tick, tick + Math.PI * 0.35);
      ctx.stroke();

      // Clean vector specimen wireframe per industry
      const slug = selectedIndustry?.slug || "medical";
      ctx.strokeStyle =
        filter === "night"
          ? "rgba(134, 239, 172, 0.65)"
          : filter === "thermal"
          ? "rgba(251, 146, 60, 0.70)"
          : "rgba(248, 250, 252, 0.45)";
      ctx.lineWidth = 1.2;

      if (slug.includes("aero") || slug.includes("wind")) {
        const count = slug.includes("wind") ? 3 : 8;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + tick * 0.35;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * 18, cy + Math.sin(ang) * 18);
          ctx.lineTo(cx + Math.cos(ang) * 78, cy + Math.sin(ang) * 78);
          ctx.stroke();
        }
      } else if (slug.includes("auto")) {
        for (let r = -1; r <= 1; r++) {
          for (let c = -2; c <= 2; c++) {
            const x = cx + c * 40 - 16;
            const y = cy + r * 30 - 11;
            const hot = r === 0 && c === 1;
            ctx.strokeStyle = hot ? "#DC2626" : strokeNeutral;
            ctx.strokeRect(x, y, 32, 22);
          }
        }
      } else {
        ctx.strokeRect(cx - 82, cy - 48, 164, 96);
      }

      if (filter === "thermal") {
        const rad = ctx.createRadialGradient(cx + 32, cy - 6, 4, cx + 32, cy - 6, 60);
        rad.addColorStop(0, "rgba(220, 38, 38, 0.42)");
        rad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, w, h);
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [mode, filter, selectedIndustry]);

  const handleCaptureSnapshot = () => {
    const canvas = canvasRef.current;
    let dataUrl = "";
    if (mode === "simulator" && canvas) {
      const snapCanvas = document.createElement("canvas");
      snapCanvas.width = canvas.width;
      snapCanvas.height = canvas.height;
      const sctx = snapCanvas.getContext("2d");
      if (sctx) {
        sctx.drawImage(canvas, 0, 0);
        if (includeHudInCapture && payload) {
          sctx.fillStyle = "rgba(11, 13, 16, 0.92)";
          sctx.fillRect(16, 16, snapCanvas.width - 32, 68);
          sctx.strokeStyle = "#EA580C";
          sctx.strokeRect(16, 16, snapCanvas.width - 32, 68);
          sctx.fillStyle = "#FFFFFF";
          sctx.font = "bold 12px monospace";
          sctx.fillText(
            `STEP ${payload.step}/${payload.totalSteps} • ${payload.warningLevel} • ${payload.title}`,
            26,
            38
          );
          sctx.fillStyle = "#CBD5E1";
          sctx.font = "12px sans-serif";
          sctx.fillText(payload.instruction.slice(0, 88), 26, 58);
          if (payload.specs) {
            sctx.fillStyle = "#FDBA74";
            sctx.font = "11px monospace";
            sctx.fillText(`SPEC: ${payload.specs}`, 26, 75);
          }
        }
        dataUrl = snapCanvas.toDataURL("image/png");
      }
    } else {
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 360;
      const ctx = c.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#0B0D10";
        ctx.fillRect(0, 0, 640, 360);
        ctx.strokeStyle = "#EA580C";
        ctx.strokeRect(16, 16, 608, 328);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 14px monospace";
        ctx.fillText("ESP32 STREAM CAPTURE LOG", 32, 52);
        ctx.fillStyle = "#94A3B8";
        ctx.font = "12px monospace";
        ctx.fillText(`STREAM: ${streamInput}`, 32, 86);
        ctx.fillText(`INDUSTRY: ${selectedIndustry?.name || "General"}`, 32, 112);
        ctx.fillText(`STEP: ${payload?.title || "Standby"}`, 32, 138);
        dataUrl = c.toDataURL("image/png");
      }
    }

    setCaptureFlash(true);
    setTimeout(() => setCaptureFlash(false), 200);

    onCaptureSnapshot({
      id: `snap-${Date.now()}`,
      dataUrl,
      caption: payload
        ? `${payload.title} (${selectedIndustry?.shortName || "HUD"})`
        : `ESP32 Inspection Frame (${selectedIndustry?.shortName || "HUD"})`,
      withHudOverlay: includeHudInCapture,
      capturedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="h-full rounded-2xl border border-[#E4E4E7] bg-white overflow-hidden text-white shadow-[0_20px_40px_-15px_rgba(0,0,0,0.06)]">
      {/* Studio Dark Hardware Connection Bar */}
      <div className="px-5 py-3.5 border-b border-[#E4E4E7] bg-white text-[#0D0D0F] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <span
            className={`px-2.5 py-0.5 rounded-full font-display text-[10px] font-semibold uppercase tracking-[0.12em] ${
              mode === "esp32"
                ? "bg-emerald-100 text-emerald-700"
                : "bg-blue-100 text-[#0284C7]"
            }`}
          >
            {mode === "esp32" ? "Live ESP32" : "Simulator"}
          </span>
          <span className="font-display text-[12px] font-bold uppercase tracking-[0.1em] text-[#0D0D0F]">
            Optical Camera &amp; HUD Studio
          </span>
          <span className="text-[11px] font-mono text-[#A1A1AA] hidden sm:inline">
            • {recommendedGlasses?.modelName || "Universal AR Headset"}
          </span>
        </div>

        <div className="inline-flex rounded-full border border-[#E4E4E7] bg-[#F4F4F5] p-0.5">
          <button
            type="button"
            onClick={() => {
              setEsp32Error(null);
              onUpdateSettings({
                telemetry: { mode: "simulator", connected: true },
              });
            }}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors ${
              mode === "simulator"
                ? "bg-white text-[#0D0D0F] shadow-sm"
                : "text-[#71717A] hover:text-[#0D0D0F]"
            }`}
          >
            Demo Simulator
          </button>
          <button
            type="button"
            onClick={() => {
              setEsp32Error(null);
              onUpdateSettings({
                telemetry: {
                  mode: "esp32",
                  streamUrl: streamInput,
                  connected: true,
                },
              });
            }}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors ${
              mode === "esp32"
                ? "bg-white text-[#0D0D0F] shadow-sm"
                : "text-[#71717A] hover:text-[#0D0D0F]"
            }`}
          >
            Live ESP32 IP
          </button>
        </div>
      </div>

      {/* Stream URL & Preset Row */}
      <div className="px-5 py-2.5 border-b border-[#E4E4E7] bg-[#FAFAFA] flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-mono text-[#A1A1AA] uppercase tracking-widest">Stream URL</span>
        <input
          type="text"
          value={streamInput}
          onChange={(e) => setStreamInput(e.target.value)}
          placeholder="http://192.168.1.50:81/stream"
          className="flex-1 min-w-[180px] bg-[#0B0D10] border border-[#262B36] rounded-[6px] px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-[#EA580C]"
        />
        <div className="flex items-center gap-1.5 flex-wrap">
          {PRESET_ESP32_URLS.map((preset) => (
            <button
              key={preset.url}
              type="button"
              onClick={() => setStreamInput(preset.url)}
              className="px-2 py-1 rounded-[6px] text-[11px] font-mono bg-[#12151B] hover:bg-[#1E2430] text-[#CBD5E1] border border-[#262B36]"
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setEsp32Error(null);
              onUpdateSettings({
                telemetry: { mode: "esp32", streamUrl: streamInput },
              });
            }}
            className="px-3 py-1.5 rounded-[6px] text-xs font-semibold bg-[#1E40AF] hover:bg-[#1D4ED8] text-white"
          >
            Connect
          </button>
        </div>
      </div>

      {/* Center Live/Simulated Camera Viewport (#0B0D10) */}
      <div className="relative aspect-video w-full bg-[#0B0D10] overflow-hidden">
        {mode === "simulator" ? (
          <canvas
            ref={canvasRef}
            width={800}
            height={450}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#0B0D10] relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={streamInput}
              alt="Live ESP32 Camera Stream"
              onError={() =>
                setEsp32Error(
                  `Unable to reach ESP32 MJPEG stream at ${streamInput}. Verify ESP32 IP or switch back to Demo Simulator.`
                )
              }
              onLoad={() => setEsp32Error(null)}
              className={`w-full h-full object-cover ${
                filter === "night"
                  ? "hue-rotate-90 saturate-150 contrast-125"
                  : filter === "thermal"
                  ? "invert hue-rotate-180 saturate-200 contrast-150"
                  : ""
              }`}
            />
            {esp32Error && (
              <div className="absolute inset-0 bg-[#0B0D10]/95 flex flex-col items-center justify-center p-6 text-center">
                <p className="text-xs font-mono text-[#E2E8F0] max-w-md">
                  {esp32Error}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEsp32Error(null);
                    onUpdateSettings({ telemetry: { mode: "simulator" } });
                  }}
                  className="mt-3 px-3.5 py-1.5 rounded-[6px] bg-[#EA580C] text-white text-xs font-semibold"
                >
                  Switch to Demo Simulator
                </button>
              </div>
            )}
          </div>
        )}

        {captureFlash && (
          <div className="pointer-events-none absolute inset-0 bg-white/75 transition-opacity" />
        )}

        {/* Optical HUD Overlay on Camera Viewport */}
        {hudState.active && payload ? (
          <div
            style={{ opacity }}
            className="pointer-events-none absolute inset-0 p-3.5 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 px-2.5 py-1 rounded-[6px] bg-[#12151B]/90 border border-[#262B36] font-mono text-[11px] text-white">
                <span className="h-2 w-2 rounded-full bg-[#EA580C]" />
                <span className="uppercase">
                  {payload.industryName || selectedIndustry?.name || "SYSTEM"}
                </span>
                <span className="text-[#64748B]">|</span>
                <span className="text-[#FDBA74]">
                  STEP {payload.step}/{payload.totalSteps}
                </span>
              </div>

              <div className="px-2.5 py-1 rounded-[6px] bg-[#12151B]/90 border border-[#262B36] font-mono text-[11px] text-[#CBD5E1]">
                {mm}:{ss} • {hudState.telemetry.fps} FPS
              </div>
            </div>

            {payload.arMarker && (
              <div className="self-center px-2.5 py-1 rounded-[6px] bg-[#12151B]/85 border border-[#EA580C]/70 text-[#FDBA74] font-mono text-[10px] tracking-wider">
                TARGET // {payload.arMarker}
              </div>
            )}

            <div
              className={`rounded-[6px] border-l-4 p-3 bg-[#12151B]/92 text-white ${
                payload.warningLevel === "CRITICAL"
                  ? "border-l-[#DC2626] border border-red-500/40"
                  : payload.warningLevel === "CAUTION"
                  ? "border-l-[#F59E0B] border border-amber-500/35"
                  : "border-l-[#1E40AF] border border-[#262B36]"
              } ${hudState.highlightedWarning ? "ring-2 ring-[#DC2626]" : ""}`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                <span className="font-semibold text-white truncate">
                  [{payload.warningLevel}] {payload.title}
                </span>
                {payload.specs && (
                  <span className="text-[#FDBA74] shrink-0">{payload.specs}</span>
                )}
              </div>
              <p className="text-xs text-[#E2E8F0] mt-1 leading-snug">
                {payload.instruction}
              </p>
            </div>
          </div>
        ) : (
          <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-[6px] bg-[#12151B]/90 border border-[#262B36] text-[10px] font-mono text-[#94A3B8]">
            HUD STANDBY
          </div>
        )}
      </div>

      {/* Optics & Snapshot Controls */}
      <div className="px-4 py-3 border-t border-[#1E2430] bg-[#12151B] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-mono text-[#94A3B8] mr-1">
            OPTICS:
          </span>
          {(["none", "night", "thermal"] as const).map((modeKey) => (
            <button
              key={modeKey}
              type="button"
              onClick={() => onUpdateSettings({ nightThermalFilter: modeKey })}
              className={`px-2.5 py-1 rounded-[6px] text-xs font-medium border transition-colors ${
                filter === modeKey
                  ? "bg-white border-white text-[#0F172A]"
                  : "bg-[#0B0D10] border-[#262B36] text-[#CBD5E1] hover:text-white"
              }`}
            >
              {modeKey === "none"
                ? "Standard"
                : modeKey === "night"
                ? "Night NVG"
                : "Thermal"}
            </button>
          ))}

          <div className="flex items-center gap-2 ml-2 pl-2 border-l border-[#262B36]">
            <span className="text-[11px] font-mono text-[#94A3B8]">
              HUD {Math.round(opacity * 100)}%
            </span>
            <input
              type="range"
              min={25}
              max={100}
              value={Math.round(opacity * 100)}
              onChange={(e) =>
                onUpdateSettings({
                  overlayOpacity: Number(e.target.value) / 100,
                })
              }
              className="w-20 accent-[#EA580C]"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              checked={includeHudInCapture}
              onChange={(e) => setIncludeHudInCapture(e.target.checked)}
              className="accent-[#EA580C]"
            />
            Bake HUD
          </label>
          <button
            type="button"
            onClick={handleCaptureSnapshot}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white hover:bg-[#E2E8F0] text-[#0F172A] font-semibold text-xs transition-colors"
          >
            <Camera className="h-3.5 w-3.5" /> Capture Snapshot
          </button>
        </div>
      </div>

      {/* Telemetry Strip */}
      <div className="grid grid-cols-3 sm:grid-cols-6 border-t border-[#1E2430] bg-[#0B0D10] divide-x divide-[#1E2430] text-[11px] font-mono">
        <div className="px-3 py-2">
          <span className="text-[#64748B] block text-[10px]">FPS</span>
          <span className="text-white font-semibold">{hudState.telemetry.fps}</span>
        </div>
        <div className="px-3 py-2">
          <span className="text-[#64748B] block text-[10px]">LATENCY</span>
          <span className="text-white font-semibold">
            {hudState.telemetry.latencyMs} ms
          </span>
        </div>
        <div className="px-3 py-2">
          <span className="text-[#64748B] block text-[10px]">RSSI</span>
          <span className="text-white font-semibold">
            {hudState.telemetry.rssiDbm} dBm
          </span>
        </div>
        <div className="px-3 py-2">
          <span className="text-[#64748B] block text-[10px]">BATTERY</span>
          <span className="text-[#4ADE80] font-semibold">
            {hudState.telemetry.batteryPct}%
          </span>
        </div>
        <div className="px-3 py-2">
          <span className="text-[#64748B] block text-[10px]">SOC TEMP</span>
          <span className="text-white font-semibold">
            {hudState.telemetry.deviceTempC}°C
          </span>
        </div>
        <div className="px-3 py-2">
          <span className="text-[#64748B] block text-[10px]">WS CLIENTS</span>
          <span className="text-white font-semibold">
            {hudState.telemetry.connectedHudClients}
          </span>
        </div>
      </div>

      {/* Bottom Physical Smart Glasses HUD / 0.96" OLED Module Preview */}
      <div className="border-t border-[#1E2430] bg-[#12151B] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="font-display text-[11px] font-semibold uppercase tracking-[0.14em] text-white">
              Smart Glasses 0.96&quot; OLED Preview
            </span>
            <span className="text-[10px] font-mono text-[#94A3B8] px-2 py-0.5 rounded-full border border-[#262B36] bg-[#0B0D10]">
              128×64
            </span>
            {isHttps && (
              <span className="text-[10px] font-mono text-[#7DD3FC] px-2 py-0.5 rounded-full border border-[#262B36] bg-[#0B0D10]">
                HTTPS DEMO MODE
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/glasses-display"
              className="inline-flex items-center gap-1 text-[11px] font-mono text-[#7DD3FC] hover:underline"
            >
              Open /glasses-display <ExternalLink className="h-3 w-3" />
            </Link>
            <span
              className="text-[11px] font-mono text-[#94A3B8]"
              suppressHydrationWarning
            >
              SYNC {new Date(hudState.telemetry.lastHeartbeat).toISOString().slice(11, 19)} UTC
            </span>
          </div>
        </div>

        {/* Physical OLED Active Screen */}
        <div className="rounded-[6px] bg-[#050608] border border-[#262B36] p-3.5 font-mono text-white min-h-[112px] flex flex-col justify-between">
          {hudState.active && payload ? (
            <>
              <div className="flex items-center justify-between bg-white text-[#050608] px-2 py-0.5 text-[11px] font-bold rounded-[2px]">
                <span>
                  STEP {payload.step}/{payload.totalSteps} • {payload.warningLevel}
                </span>
                <span className="truncate max-w-[200px]">
                  {payload.industryName || selectedIndustry?.shortName || "HUD"}
                </span>
              </div>
              <div className="py-2 space-y-1">
                <div className="text-xs font-bold text-white border-b border-white/15 pb-1 truncate">
                  {payload.title}
                </div>
                <div className="text-xs text-[#E2E8F0] leading-snug">
                  {payload.instruction}
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#FDBA74] border-t border-white/15 pt-1">
                <span>
                  {payload.specs ? `SPEC: ${payload.specs}` : "SPEC: NOMINAL"}
                </span>
                <span>{payload.arMarker || "READY"}</span>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-20 text-xs text-[#64748B]">
              [ OLED STANDBY — SEND INSTRUCTION FROM LEFT CONSOLE ]
            </div>
          )}
        </div>

        {/* Hardware Module Buttons: Prev / Next / Log Repair */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!canPrevStep}
              onClick={onPrevStep}
              className="px-4 py-1.5 rounded-full border border-[#262B36] bg-[#0B0D10] hover:bg-[#1E2430] disabled:opacity-40 text-xs font-mono text-white transition-colors"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={!canNextStep}
              onClick={onNextStep}
              className="px-4 py-1.5 rounded-full border border-[#262B36] bg-[#0B0D10] hover:bg-[#1E2430] disabled:opacity-40 text-xs font-mono text-white transition-colors"
            >
              Next
            </button>
          </div>
          <button
            type="button"
            disabled={savingRecord}
            onClick={onLogRepair}
            className="px-4 py-1.5 rounded-full bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-50 text-xs font-semibold text-white transition-colors"
          >
            {savingRecord ? "Logging..." : "Log Repair"}
          </button>
        </div>
      </div>
    </div>
  );
}
