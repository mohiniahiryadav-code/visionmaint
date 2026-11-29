"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, ArrowRight, Zap, Eye, Mic, ChevronDown } from "lucide-react";
import { Esp32VisionHud } from "./Esp32VisionHud";
import { FieldWorkflowSuite } from "./FieldWorkflowSuite";
import type {
  HudLiveState,
  HudPushEntry,
  Industry,
  MaintenanceSnapshot,
  RepairGuide,
  SmartGlassesModel,
  WarningLevel,
} from "@/types";

const QUICK_SEARCHES = [
  "ventilator O2",
  "OBD P0300",
  "pitch actuator",
  "CNC spindle",
  "turbine blade",
  "6-axis servo",
  "HVAC compressor",
];

const INDUSTRY_CATEGORIES = ["All", "Medical", "Aviation", "Robotics", "Manufacturing", "Automobile", "Wind Energy"];

interface Props {
  initialIndustries: Industry[];
  initialGuides: RepairGuide[];
  initialGlasses: SmartGlassesModel[];
  initialHudState: HudLiveState;
  initialIndustryFilter?: string;
}

// ─────────────────────────────────────────────────────────────
// Smart Glasses SVG Showcase with interactive hotspot pins
// ─────────────────────────────────────────────────────────────
function SmartGlassesShowcase({ onSimulate }: { onSimulate: (q: string) => void }) {
  const [activePin, setActivePin] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<"studio" | "hud" | "xray">("studio");

  const pins = [
    {
      id: 1,
      x: "28%",
      y: "42%",
      label: "Pin 01",
      title: "OV2640 Micro-Optics",
      desc: "Streams live 60fps visual inspection & fault-code recognition over Wi-Fi.",
      color: "#0284C7",
    },
    {
      id: 2,
      x: "62%",
      y: "35%",
      label: "Pin 02",
      title: "0.96\" OLED Micro-HUD",
      desc: "Projects high-contrast step-by-step repair instructions directly in your line of sight.",
      color: "#F59E0B",
    },
    {
      id: 3,
      x: "86%",
      y: "52%",
      label: "Pin 03",
      title: "INMP441 Voice Array",
      desc: "Hands-free voice logging & diagnostic queries in noisy factory floors.",
      color: "#10B981",
    },
  ];

  return (
    <div className="relative w-full flex flex-col items-center gap-6">
      {/* View Mode Toggle */}
      <div className="flex items-center gap-1 p-1 bg-white/80 backdrop-blur-sm border border-[#E4E4E7] rounded-full shadow-sm">
        {(["studio", "hud", "xray"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setViewMode(m)}
            className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold tracking-wide transition-all ${
              viewMode === m ? "bg-[#0D0D0F] text-white" : "text-[#52525B] hover:bg-[#F4F4F5]"
            }`}
          >
            {m === "studio" ? "Studio View" : m === "hud" ? "Lens HUD Overlay" : "X-Ray Internal"}
          </button>
        ))}
      </div>

      {/* Glasses Stage */}
      <div className="relative w-full max-w-[520px]">
        {/* Studio radial glow */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-80 h-40 rounded-full bg-[#0284C7]/8 blur-3xl" />
        </div>

        {/* Glasses SVG */}
        <svg viewBox="0 0 500 220" className="w-full drop-shadow-2xl" style={{ filter: "drop-shadow(0 24px 48px rgba(0,0,0,0.12))" }}>
          {/* Pedestal shadow */}
          <ellipse cx="250" cy="205" rx="180" ry="12" fill="rgba(0,0,0,0.08)" />

          {viewMode === "xray" ? (
            /* X-Ray mode — wireframe */
            <g opacity="0.9">
              <rect x="30" y="80" width="170" height="90" rx="22" fill="#0A0B0E" stroke="#0284C7" strokeWidth="1.5" strokeDasharray="4 2" />
              <rect x="300" y="80" width="170" height="90" rx="22" fill="#0A0B0E" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="4 2" />
              <path d="M200 125 H300" stroke="#94A3B8" strokeWidth="2" />
              <path d="M30 125 L10 95" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
              <path d="M470 125 L490 95" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
              {/* Internal components */}
              <rect x="60" y="92" width="30" height="18" rx="4" fill="none" stroke="#0284C7" strokeWidth="1" />
              <text x="68" y="103" fill="#38BDF8" fontSize="6" fontFamily="monospace">CAM</text>
              <rect x="140" y="92" width="40" height="18" rx="4" fill="none" stroke="#F59E0B" strokeWidth="1" />
              <text x="148" y="103" fill="#F59E0B" fontSize="6" fontFamily="monospace">OLED</text>
              <rect x="380" y="92" width="50" height="18" rx="4" fill="none" stroke="#10B981" strokeWidth="1" />
              <text x="388" y="103" fill="#10B981" fontSize="6" fontFamily="monospace">MIC ARR</text>
              <circle cx="115" cy="130" r="12" fill="none" stroke="#0284C7" strokeWidth="1" strokeDasharray="2 2" />
              <circle cx="385" cy="130" r="12" fill="none" stroke="#F59E0B" strokeWidth="1" strokeDasharray="2 2" />
            </g>
          ) : viewMode === "hud" ? (
            /* HUD Overlay mode */
            <g>
              {/* Frame */}
              <rect x="30" y="80" width="170" height="90" rx="22" fill="#0A0B0E" />
              <rect x="300" y="80" width="170" height="90" rx="22" fill="#0A0B0E" />
              <path d="M200 125 H300" stroke="#4B5563" strokeWidth="3" />
              <path d="M30 125 L10 95" stroke="#374151" strokeWidth="3" strokeLinecap="round" />
              <path d="M470 125 L490 95" stroke="#374151" strokeWidth="3" strokeLinecap="round" />
              {/* HUD overlay on right lens */}
              <text x="315" y="102" fill="#38BDF8" fontSize="7" fontFamily="monospace">▶ STEP 2/4</text>
              <text x="315" y="114" fill="#FFFFFF" fontSize="6.5" fontFamily="monospace">CHECK TORQUE</text>
              <text x="315" y="124" fill="#F59E0B" fontSize="6" fontFamily="monospace">⚠ 45 N·m TARGET</text>
              <rect x="310" y="130" width="140" height="1" fill="#38BDF8" opacity="0.4" />
              <text x="315" y="142" fill="#6EE7B7" fontSize="6" fontFamily="monospace">◉ AR MARKER LOCKED</text>
              {/* Scanning reticle */}
              <circle cx="115" cy="125" r="30" fill="none" stroke="#0284C7" strokeWidth="1" strokeDasharray="4 3" />
              <line x1="85" y1="125" x2="95" y2="125" stroke="#0284C7" strokeWidth="1" />
              <line x1="135" y1="125" x2="145" y2="125" stroke="#0284C7" strokeWidth="1" />
              <line x1="115" y1="95" x2="115" y2="105" stroke="#0284C7" strokeWidth="1" />
              <line x1="115" y1="145" x2="115" y2="155" stroke="#0284C7" strokeWidth="1" />
            </g>
          ) : (
            /* Studio mode — realistic */
            <g>
              {/* Left lens */}
              <rect x="30" y="80" width="170" height="90" rx="22" fill="#0A0B0E" />
              <rect x="38" y="88" width="154" height="74" rx="17" fill="#111318" />
              <rect x="38" y="88" width="154" height="74" rx="17" fill="url(#lensGrad)" opacity="0.3" />
              {/* Left lens glare */}
              <ellipse cx="90" cy="102" rx="30" ry="8" fill="white" opacity="0.04" transform="rotate(-15 90 102)" />
              {/* Right lens */}
              <rect x="300" y="80" width="170" height="90" rx="22" fill="#0A0B0E" />
              <rect x="308" y="88" width="154" height="74" rx="17" fill="#111318" />
              <rect x="308" y="88" width="154" height="74" rx="17" fill="url(#lensGrad2)" opacity="0.3" />
              {/* OLED text sim */}
              <text x="318" y="128" fill="#38BDF8" fontSize="8" fontFamily="monospace" opacity="0.7">SYSTEM READY</text>
              {/* Bridge */}
              <path d="M200 125 H300" stroke="#1E293B" strokeWidth="4" strokeLinecap="round" />
              {/* Temple arms */}
              <path d="M30 125 L10 95" stroke="#1E293B" strokeWidth="4" strokeLinecap="round" />
              <path d="M470 125 L490 95" stroke="#1E293B" strokeWidth="4" strokeLinecap="round" />
              {/* Camera module on left lens */}
              <rect x="45" y="97" width="22" height="16" rx="4" fill="#0A0B0E" stroke="#0284C7" strokeWidth="1" />
              <circle cx="56" cy="105" r="4" fill="#1E3A5F" stroke="#38BDF8" strokeWidth="0.8" />
              <circle cx="56" cy="105" r="2" fill="#0A0B0E" />
              <circle cx="57" cy="104" r="0.6" fill="#38BDF8" />
              {/* ESP32 chip */}
              <rect x="80" y="140" width="28" height="18" rx="3" fill="#1A2332" stroke="#334155" strokeWidth="0.8" />
              <text x="85" y="151" fill="#64748B" fontSize="5" fontFamily="monospace">ESP32</text>
              {/* Corner registration marks */}
              <path d="M32 82 L32 88 L38 88" stroke="#0284C7" strokeWidth="0.8" fill="none" opacity="0.5" />
              <path d="M198 82 L198 88 L192 88" stroke="#0284C7" strokeWidth="0.8" fill="none" opacity="0.5" />
              <path d="M32 168 L32 162 L38 162" stroke="#0284C7" strokeWidth="0.8" fill="none" opacity="0.5" />
              <path d="M198 168 L198 162 L192 162" stroke="#0284C7" strokeWidth="0.8" fill="none" opacity="0.5" />
            </g>
          )}

          <defs>
            <radialGradient id="lensGrad" cx="30%" cy="30%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#0A0B0E" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="lensGrad2" cx="30%" cy="30%">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#0A0B0E" stopOpacity="0" />
            </radialGradient>
          </defs>
        </svg>

        {/* Hotspot Pins */}
        {pins.map((pin) => (
          <div
            key={pin.id}
            className="absolute"
            style={{ left: pin.x, top: pin.y, transform: "translate(-50%, -50%)" }}
          >
            <button
              onClick={() => setActivePin(activePin === pin.id ? null : pin.id)}
              className="group relative flex items-center justify-center w-7 h-7 rounded-full border-2 bg-white shadow-lg hover:scale-110 transition-transform"
              style={{ borderColor: pin.color }}
            >
              <span className="text-[10px] font-bold font-mono" style={{ color: pin.color }}>
                {String(pin.id).padStart(2, "0")}
              </span>
              {/* Ping ring */}
              <span
                className="absolute inline-flex h-full w-full rounded-full animate-ping opacity-40"
                style={{ backgroundColor: pin.color }}
              />
            </button>

            {activePin === pin.id && (
              <div
                className="absolute z-20 w-56 p-3.5 rounded-xl bg-white/90 backdrop-blur-md border shadow-xl text-left"
                style={{
                  borderColor: pin.color,
                  top: pin.id === 3 ? "auto" : "calc(100% + 8px)",
                  bottom: pin.id === 3 ? "calc(100% + 8px)" : "auto",
                  left: pin.id === 3 ? "auto" : "0",
                  right: pin.id === 3 ? "0" : "auto",
                }}
              >
                <div className="font-mono text-[9px] font-bold tracking-widest mb-1" style={{ color: pin.color }}>
                  {pin.label}
                </div>
                <div className="font-display text-[13px] font-bold text-[#0D0D0F] mb-1">{pin.title}</div>
                <div className="text-[11px] text-[#52525B] leading-relaxed">{pin.desc}</div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Quick Simulate Pills */}
      <div className="flex flex-wrap justify-center gap-2 mt-2">
        <button
          onClick={() => onSimulate("HVAC compressor")}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E4E4E7] bg-white hover:bg-[#FFF7ED] hover:border-[#F59E0B] text-[11px] font-semibold text-[#52525B] hover:text-[#B45309] transition-all shadow-sm"
        >
          <Zap className="w-3 h-3 text-[#F59E0B]" /> Overheating Compressor
        </button>
        <button
          onClick={() => onSimulate("ventilator O2")}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E4E4E7] bg-white hover:bg-[#F0FDF4] hover:border-[#10B981] text-[11px] font-semibold text-[#52525B] hover:text-[#059669] transition-all shadow-sm"
        >
          <Eye className="w-3 h-3 text-[#10B981]" /> Ventilator O2 Drop
        </button>
        <button
          onClick={() => onSimulate("6-axis servo")}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E4E4E7] bg-white hover:bg-[#EFF6FF] hover:border-[#0284C7] text-[11px] font-semibold text-[#52525B] hover:text-[#0284C7] transition-all shadow-sm"
        >
          <Mic className="w-3 h-3 text-[#0284C7]" /> 6-Axis Servo Fault
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Hero Section
// ─────────────────────────────────────────────────────────────
function HeroSection({ onSimulate }: { onSimulate: (q: string) => void }) {
  return (
    <section className="relative overflow-hidden bg-[#F6F6F4]">
      {/* Subtle radial studio background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: "radial-gradient(ellipse 60% 50% at 70% 50%, rgba(2,132,199,0.05) 0%, transparent 70%), radial-gradient(ellipse 40% 60% at 20% 60%, rgba(245,158,11,0.03) 0%, transparent 60%)",
        }}
      />
      {/* Grid registration marks */}
      <div className="absolute inset-0 pointer-events-none opacity-20">
        {[0, 25, 50, 75, 100].map((x) =>
          [0, 50, 100].map((y) => (
            <span
              key={`${x}-${y}`}
              className="absolute text-[#A1A1AA] font-mono text-[10px] select-none"
              style={{ left: `${x}%`, top: `${y}%`, transform: "translate(-50%, -50%)" }}
            >+</span>
          ))
        )}
      </div>

      <div className="relative max-w-7xl mx-auto px-6 py-16 lg:py-24">
        <div className="grid lg:grid-cols-[45fr_55fr] gap-10 lg:gap-16 items-center">

          {/* LEFT — Copy */}
          <div className="flex flex-col gap-6">
            {/* Eyebrow badge */}
            <div className="inline-flex items-center gap-2 self-start">
              <span className="font-mono text-[10px] tracking-[0.2em] text-[#52525B] uppercase bg-white border border-[#E4E4E7] px-3 py-1.5 rounded-full shadow-sm">
                Wearable AI Field Intelligence • ESP32-CAM + Micro-OLED
              </span>
            </div>

            {/* Display headline */}
            <div>
              <h1 className="font-display text-[52px] sm:text-[64px] lg:text-[72px] font-bold leading-[0.95] tracking-tight text-[#0D0D0F]">
                SEE THE
                <br />
                UNSEEN.
              </h1>
              <h2 className="font-display text-[52px] sm:text-[64px] lg:text-[72px] font-bold leading-[0.95] tracking-tight text-[#A1A1AA] mt-1">
                FIX IT FASTER.
              </h2>
            </div>

            {/* Value hook */}
            <p className="text-[15px] text-[#52525B] leading-relaxed max-w-md">
              Turn any standard safety frame into an AI-guided diagnostic HUD. Point your gaze at failing machinery — get step-by-step repair intelligence projected straight onto your lens.
            </p>

            {/* CTAs */}
            <div className="flex flex-wrap gap-3">
              <a
                href="#studio"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#0D0D0F] hover:bg-[#1C1C1E] text-white text-[13px] font-semibold tracking-wide transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5"
              >
                Launch Optical Studio <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#why"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-[#D4D4D8] bg-white hover:bg-[#F4F4F5] text-[#0D0D0F] text-[13px] font-semibold tracking-wide transition-all"
              >
                See How It Works <ChevronDown className="w-4 h-4" />
              </a>
            </div>

            {/* Telemetry strip */}
            <div className="flex flex-wrap gap-3 pt-2">
              {[
                { label: "LATENCY", val: "18ms", color: "#0284C7" },
                { label: "FPS", val: "60", color: "#10B981" },
                { label: "COVERAGE", val: "9 Industries", color: "#F59E0B" },
              ].map((m) => (
                <div key={m.label} className="flex items-center gap-2 bg-white border border-[#E4E4E7] rounded-lg px-3 py-2 shadow-sm">
                  <span className="font-mono text-[9px] tracking-widest text-[#A1A1AA]">{m.label}</span>
                  <span className="font-mono text-[13px] font-bold" style={{ color: m.color }}>{m.val}</span>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT — Glasses Showcase */}
          <SmartGlassesShowcase onSimulate={onSimulate} />
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────
// Storytelling Strip
// ─────────────────────────────────────────────────────────────
function StorytellingStrip() {
  const cards = [
    {
      num: "01",
      tag: "WHY THIS MATTERS",
      text: "Technicians lose 40% of repair time flipping through PDF manuals with greasy hands. VisionMaint puts critical diagnostics right in their field of view.",
      color: "#F59E0B",
    },
    {
      num: "02",
      tag: "HOW IT WORKS",
      text: "Camera captures fault → Edge AI diagnoses root cause → Micro-OLED projects instant step-by-step fix hands-free. Zero touchpoints. Full flow.",
      color: "#0284C7",
    },
    {
      num: "03",
      tag: "WHAT'S NEXT",
      text: "Real-time multi-technician remote assist, voice-to-repair-report generation, and predictive failure alerts before machinery goes down.",
      color: "#10B981",
    },
  ];

  return (
    <section id="why" className="bg-[#F6F6F4] py-6">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid sm:grid-cols-3 gap-0 border border-[#E4E4E7] rounded-2xl overflow-hidden bg-white shadow-[0_20px_40px_-15px_rgba(0,0,0,0.06)]">
          {cards.map((card, i) => (
            <div
              key={card.num}
              className={`relative p-8 flex flex-col gap-4 ${i < 2 ? "sm:border-r border-[#E4E4E7]" : ""} ${i > 0 ? "border-t sm:border-t-0 border-[#E4E4E7]" : ""}`}
            >
              {/* Large faded number */}
              <span
                className="absolute top-4 right-6 font-display text-[72px] font-bold leading-none select-none pointer-events-none"
                style={{ color: card.color, opacity: 0.07 }}
              >
                {card.num}
              </span>
              <div>
                <span className="font-mono text-[9px] tracking-[0.18em]" style={{ color: card.color }}>
                  {card.num} /
                </span>
                <div className="font-display text-[13px] font-bold tracking-tight text-[#0D0D0F] mt-1 uppercase">
                  {card.tag}
                </div>
              </div>
              <p className="text-[13px] text-[#52525B] leading-relaxed">{card.text}</p>
              {/* Bottom accent line */}
              <div className="absolute bottom-0 left-8 right-8 h-px" style={{ backgroundColor: card.color, opacity: 0.2 }} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────
// Main Command Center Client
// ─────────────────────────────────────────────────────────────
export function CommandCenterClient({
  initialIndustries,
  initialGuides,
  initialGlasses,
  initialHudState,
  initialIndustryFilter = "all",
}: Props) {
  const [industries] = useState<Industry[]>(initialIndustries);
  const [selectedIndustryId, setSelectedIndustryId] = useState<string>(initialIndustryFilter);
  const [searchQuery, setSearchQuery] = useState("");
  const [guides, setGuides] = useState<RepairGuide[]>(initialGuides);
  const [selectedGuide, setSelectedGuide] = useState<RepairGuide | null>(initialGuides[0] || null);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState("All");

  const [customTitle, setCustomTitle] = useState(initialGuides[0]?.steps[0]?.title || "Direct Diagnostic Instruction");
  const [customInstruction, setCustomInstruction] = useState(
    initialGuides[0]?.steps[0]?.instruction || "Inspect assembly and verify target specification on Smart Glasses HUD."
  );
  const [customWarning, setCustomWarning] = useState<WarningLevel>(initialGuides[0]?.steps[0]?.warningLevel || "INFO");
  const [customSpecs, setCustomSpecs] = useState(initialGuides[0]?.steps[0]?.specs || "");
  const [customMarker, setCustomMarker] = useState(initialGuides[0]?.steps[0]?.arMarker || "");

  const [hudState, setHudState] = useState<HudLiveState>(initialHudState);
  const [pushing, setPushing] = useState(false);
  const [pushPulse, setPushPulse] = useState(false);

  const [repairTimerSeconds, setRepairTimerSeconds] = useState(0);
  const [sessionSnapshots, setSessionSnapshots] = useState<MaintenanceSnapshot[]>([]);
  const [savedRecordIds, setSavedRecordIds] = useState<string[]>([]);
  const [sessionPushes, setSessionPushes] = useState<HudPushEntry[]>([]);
  const [technicianName, setTechnicianName] = useState("Alex Morgan");
  const [assetId, setAssetId] = useState("UNIT-2026-A1");
  const [sessionNotes, setSessionNotes] = useState("");
  const [savingRecord, setSavingRecord] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  useEffect(() => {
    const onHeaderSelect = (e: Event) => {
      const custom = e as CustomEvent<string>;
      if (custom.detail) setSelectedIndustryId(custom.detail);
    };
    window.addEventListener("visionmaint:select-industry", onHeaderSelect);
    return () => window.removeEventListener("visionmaint:select-industry", onHeaderSelect);
  }, []);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("visionmaint:industry-changed", { detail: selectedIndustryId }));
  }, [selectedIndustryId]);

  const syncHudBroadcast = useCallback((nextState: HudLiveState) => {
    try {
      localStorage.setItem("visionmaint_hud_state", JSON.stringify(nextState));
      const bc = new BroadcastChannel("visionmaint-hud");
      bc.postMessage(nextState);
      bc.close();
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const es = new EventSource("/api/hud/stream");
    es.onmessage = (event) => {
      try {
        const nextState = JSON.parse(event.data) as HudLiveState;
        setHudState(nextState);
      } catch { /* ignore */ }
    };
    const poll = setInterval(() => {
      fetch("/api/display/state", { cache: "no-store" })
        .then((r) => r.json())
        .then((data) => {
          if (data?.state?.currentPayload?.timestamp) {
            setHudState((prev) => {
              if (
                prev.currentPayload?.timestamp !== data.state.currentPayload.timestamp ||
                prev.active !== data.state.active
              ) return data.state;
              return prev;
            });
          }
        })
        .catch(() => {});
    }, 3000);
    return () => { clearInterval(poll); es.close(); };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setRepairTimerSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (selectedIndustryId !== "all") params.set("industryId", selectedIndustryId);
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    fetch(`/api/repairs?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => { if (active && Array.isArray(data.guides)) setGuides(data.guides); })
      .catch(() => {});
    return () => { active = false; };
  }, [selectedIndustryId, searchQuery]);

  const activeIndustry = useMemo(() => {
    if (selectedIndustryId !== "all") return industries.find((i) => i.id === selectedIndustryId) || industries[0];
    if (selectedGuide) return industries.find((i) => i.id === selectedGuide.industryId) || industries[0];
    return industries[0] || null;
  }, [industries, selectedIndustryId, selectedGuide]);

  const recommendedGlasses = useMemo(() => {
    if (!activeIndustry) return initialGlasses[0] || null;
    return initialGlasses.find((g) => g.industryId === activeIndustry.id) || initialGlasses[0] || null;
  }, [activeIndustry, initialGlasses]);

  const filteredGuides = useMemo(() => {
    if (categoryFilter === "All") return guides;
    return guides.filter((g) => {
      const ind = industries.find((i) => i.id === g.industryId);
      return ind?.shortName === categoryFilter || ind?.name?.toLowerCase().includes(categoryFilter.toLowerCase());
    });
  }, [guides, categoryFilter, industries]);

  const pushToHud = useCallback(
    async (payload: {
      step: number; totalSteps: number; title: string; instruction: string;
      warningLevel: WarningLevel; specs?: string; arMarker?: string;
      source: "guide" | "custom"; industryId?: string; industryName?: string;
    }) => {
      setPushing(true);
      setPushPulse(true);
      setTimeout(() => setPushPulse(false), 800);
      try {
        const res = await fetch("/api/display/push", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "push",
            ...payload,
            industryId: payload.industryId || activeIndustry?.id,
            industryName: payload.industryName || activeIndustry?.name,
          }),
        });
        const data = await res.json();
        if (data.state) {
          setHudState(data.state);
          syncHudBroadcast(data.state);
          if (data.state.currentPayload) setSessionPushes((prev) => [data.state.currentPayload, ...prev]);
        }
      } finally { setPushing(false); }
    },
    [activeIndustry, syncHudBroadcast]
  );

  const selectGuideAndStep = (guide: RepairGuide, stepIdx: number, autoPush = true) => {
    setSelectedGuide(guide);
    const bounded = Math.max(0, Math.min(stepIdx, guide.steps.length - 1));
    setActiveStepIndex(bounded);
    const step = guide.steps[bounded];
    const guideInd = industries.find((i) => i.id === guide.industryId);
    if (step) {
      setCustomTitle(step.title);
      setCustomInstruction(step.instruction);
      setCustomWarning(step.warningLevel);
      setCustomSpecs(step.specs || "");
      setCustomMarker(step.arMarker || "");
      if (autoPush) {
        pushToHud({
          step: step.stepNumber, totalSteps: guide.steps.length,
          title: step.title, instruction: step.instruction,
          warningLevel: step.warningLevel, specs: step.specs, arMarker: step.arMarker,
          source: "guide", industryId: guideInd?.id, industryName: guideInd?.name,
        });
      }
    }
  };

  const handleUpdateSettings = async (patch: {
    overlayOpacity?: number;
    nightThermalFilter?: "none" | "night" | "thermal";
    telemetry?: Partial<HudLiveState["telemetry"]>;
    highlightedWarning?: boolean;
  }) => {
    const res = await fetch("/api/display/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "settings", ...patch }),
    });
    const data = await res.json();
    if (data.state) { setHudState(data.state); syncHudBroadcast(data.state); }
  };

  const handleClearHud = async () => {
    const res = await fetch("/api/display/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "clear" }),
    });
    const data = await res.json();
    if (data.state) { setHudState(data.state); syncHudBroadcast(data.state); }
  };

  const handleSaveMaintenanceRecord = async () => {
    if (!activeIndustry) return;
    setSavingRecord(true);
    try {
      const res = await fetch("/api/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          industryId: activeIndustry.id,
          industryName: activeIndustry.name,
          assetId,
          equipmentName: selectedGuide?.equipmentName || `${activeIndustry.shortName} Unit`,
          problemSearched: searchQuery.trim() || selectedGuide?.title || customTitle,
          repairGuideId: selectedGuide?.id || null,
          technicianName,
          glassesModel: recommendedGlasses?.modelName || "VisionMaint XR Headset",
          status: "Completed",
          durationMinutes: Math.max(1, Math.round(repairTimerSeconds / 60)),
          instructionsSent: sessionPushes,
          checklistResults: (selectedGuide?.steps || [])
            .filter((s) => s.checklistItem)
            .map((s) => ({ item: s.checklistItem!, passed: true, timestamp: new Date().toISOString() })),
          notes: sessionNotes,
        }),
      });
      const data = await res.json();
      if (data.record) {
        setSavedRecordIds((prev) => [data.record.id, ...prev]);
        setSaveToast("✓ Maintenance record saved");
        setTimeout(() => setSaveToast(null), 3000);
      }
    } catch { setSaveToast("Failed to save record"); setTimeout(() => setSaveToast(null), 3000); }
    finally { setSavingRecord(false); }
  };

  const handleSimulate = useCallback((q: string) => {
    setSearchQuery(q);
    document.getElementById("studio")?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const activeStep = selectedGuide?.steps[activeStepIndex] || null;
  const canPrevStep = activeStepIndex > 0;
  const canNextStep = selectedGuide ? activeStepIndex < selectedGuide.steps.length - 1 : false;

  const severityColors: Record<string, string> = {
    INFO: "bg-blue-50 text-blue-700 border-blue-200",
    CAUTION: "bg-amber-50 text-amber-700 border-amber-200",
    CRITICAL: "bg-red-50 text-red-700 border-red-200",
  };

  return (
    <>
      {/* HERO */}
      <HeroSection onSimulate={handleSimulate} />

      {/* STORYTELLING STRIP */}
      <StorytellingStrip />

      {/* STUDIO SECTION */}
      <section id="studio" className="bg-[#F6F6F4] py-12">
        <div className="max-w-7xl mx-auto px-6">
          {/* Section header */}
          <div className="flex items-end justify-between mb-8">
            <div>
              <div className="font-mono text-[10px] tracking-[0.2em] text-[#A1A1AA] uppercase mb-2">04 / Live Studio</div>
              <h2 className="font-display text-[32px] font-bold tracking-tight text-[#0D0D0F]">
                Optical Camera &amp; HUD Studio
              </h2>
              <p className="text-[13px] text-[#52525B] mt-1">
                Select a fault scenario · Push diagnostic steps · Watch them appear on the smart glasses OLED.
              </p>
            </div>
            <Link
              href="/glasses-display"
              target="_blank"
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0A0B0E] text-white text-[12px] font-semibold hover:bg-[#1C1C1E] transition-colors shadow-lg"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Open Glasses Display ↗
            </Link>
          </div>

          {/* Two-column studio layout */}
          <div className="grid xl:grid-cols-[420px_1fr] gap-6">

            {/* ── LEFT: Diagnostic Configurator ── */}
            <div className="rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_20px_40px_-15px_rgba(0,0,0,0.06)] flex flex-col overflow-hidden">
              {/* Search bar */}
              <div className="p-4 border-b border-[#F4F4F5]">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A1A1AA]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search fault scenarios…"
                    className="w-full h-10 pl-9 pr-4 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] text-[13px] text-[#0D0D0F] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#0284C7] focus:bg-white transition-colors font-mono"
                  />
                </div>
                {/* Quick searches */}
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {QUICK_SEARCHES.map((q) => (
                    <button
                      key={q}
                      onClick={() => setSearchQuery(q)}
                      className="px-2.5 py-1 rounded-full bg-[#F4F4F5] hover:bg-[#0284C7]/10 hover:text-[#0284C7] border border-transparent hover:border-[#0284C7]/20 text-[10px] text-[#52525B] font-mono transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Category pills */}
              <div className="flex gap-1.5 px-4 py-3 overflow-x-auto border-b border-[#F4F4F5] no-scrollbar">
                {INDUSTRY_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategoryFilter(cat)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all whitespace-nowrap ${
                      categoryFilter === cat
                        ? "bg-[#0284C7] text-white"
                        : "bg-[#F4F4F5] text-[#52525B] hover:bg-[#E4E4E7]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Guide List */}
              <div className="flex-1 overflow-y-auto divide-y divide-[#F4F4F5] max-h-[380px]">
                {filteredGuides.length === 0 ? (
                  <div className="p-8 text-center text-[13px] text-[#A1A1AA]">No fault scenarios match your search.</div>
                ) : (
                  filteredGuides.slice(0, 20).map((guide) => {
                    const isActive = selectedGuide?.id === guide.id;
                    const sev = guide.steps[0]?.warningLevel || "INFO";
                    const ind = industries.find((i) => i.id === guide.industryId);
                    return (
                      <button
                        key={guide.id}
                        onClick={() => selectGuideAndStep(guide, 0)}
                        className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors ${
                          isActive ? "bg-[#EFF6FF] border-l-2 border-[#0284C7]" : "hover:bg-[#FAFAFA]"
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border ${severityColors[sev] || severityColors.INFO}`}>
                              {sev}
                            </span>
                            {ind && (
                              <span className="text-[9px] font-mono text-[#A1A1AA] uppercase tracking-wider truncate">
                                {ind.shortName}
                              </span>
                            )}
                          </div>
                          <div className="font-semibold text-[12px] text-[#0D0D0F] truncate">{guide.title}</div>
                          <div className="text-[11px] text-[#A1A1AA]">{guide.steps.length} steps · {guide.equipmentName}</div>
                        </div>
                        {isActive && <div className="w-1.5 h-1.5 rounded-full bg-[#0284C7] mt-2 shrink-0 animate-pulse" />}
                      </button>
                    );
                  })
                )}
              </div>

              {/* Step Switcher Bar */}
              {selectedGuide && (
                <div className="border-t border-[#E4E4E7] p-4 bg-[#FAFAFA]">
                  <div className="text-[10px] font-mono text-[#A1A1AA] uppercase tracking-widest mb-2">
                    Step Navigator — {selectedGuide.title}
                  </div>
                  <div className="flex gap-1.5 flex-wrap mb-3">
                    {selectedGuide.steps.map((step, idx) => (
                      <button
                        key={idx}
                        onClick={() => selectGuideAndStep(selectedGuide, idx)}
                        className={`w-9 h-9 rounded-lg text-[11px] font-bold font-mono border transition-all ${
                          activeStepIndex === idx
                            ? "bg-[#0284C7] text-white border-[#0284C7] shadow-md shadow-[#0284C7]/30"
                            : "bg-white text-[#52525B] border-[#E4E4E7] hover:border-[#0284C7] hover:text-[#0284C7]"
                        }`}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </button>
                    ))}
                  </div>

                  {/* Active step detail */}
                  {activeStep && (
                    <div className="rounded-xl border border-[#E4E4E7] bg-white p-3 mb-3">
                      <div className={`inline-flex text-[9px] font-bold tracking-widest px-2 py-0.5 rounded-full border mb-2 ${severityColors[activeStep.warningLevel] || severityColors.INFO}`}>
                        {activeStep.warningLevel}
                      </div>
                      <div className="font-semibold text-[12px] text-[#0D0D0F] mb-1">{activeStep.title}</div>
                      <div className="text-[11px] text-[#52525B] leading-relaxed line-clamp-2">{activeStep.instruction}</div>
                      {activeStep.specs && (
                        <div className="mt-2 font-mono text-[10px] text-[#0284C7] bg-[#EFF6FF] rounded-lg px-2 py-1 truncate">
                          {activeStep.specs}
                        </div>
                      )}
                    </div>
                  )}

                  {/* PUSH TO HUD button */}
                  <button
                    onClick={() => activeStep && pushToHud({
                      step: activeStep.stepNumber,
                      totalSteps: selectedGuide.steps.length,
                      title: activeStep.title,
                      instruction: activeStep.instruction,
                      warningLevel: activeStep.warningLevel,
                      specs: activeStep.specs,
                      arMarker: activeStep.arMarker,
                      source: "guide",
                    })}
                    disabled={pushing || !activeStep}
                    className={`w-full h-11 rounded-xl font-bold text-[12px] tracking-wider transition-all flex items-center justify-center gap-2 ${
                      pushPulse
                        ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/40 scale-[0.98]"
                        : "bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-lg shadow-[#0284C7]/25 hover:shadow-[#0284C7]/40"
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {pushing ? (
                      <><span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Pushing…</>
                    ) : pushPulse ? (
                      "✓ PUSHED TO GLASSES HUD"
                    ) : (
                      <>PUSH TO GLASSES HUD ↗</>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* ── RIGHT: Optical Camera & HUD ── */}
            <div className="rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_20px_40px_-15px_rgba(0,0,0,0.06)] overflow-hidden">
              <Esp32VisionHud
                hudState={hudState}
                selectedIndustry={activeIndustry}
                recommendedGlasses={recommendedGlasses}
                repairTimerSeconds={repairTimerSeconds}
                canPrevStep={canPrevStep}
                canNextStep={canNextStep}
                savingRecord={savingRecord}
                onPrevStep={() => activeStepIndex > 0 && selectedGuide && selectGuideAndStep(selectedGuide, activeStepIndex - 1)}
                onNextStep={() => canNextStep && selectedGuide && selectGuideAndStep(selectedGuide, activeStepIndex + 1)}
                onLogRepair={handleSaveMaintenanceRecord}
                onUpdateSettings={handleUpdateSettings}
                onCaptureSnapshot={(snap) => setSessionSnapshots((prev) => [snap, ...prev])}
              />
            </div>
          </div>

          {/* Field Maintenance Workflow Suite: QR Lookup, Voice AI, Inspection History & PDF Report */}
          <FieldWorkflowSuite
            activeAssetId={assetId}
            technicianName={technicianName}
            glassesModel={recommendedGlasses?.modelName || "VisionMaint XR Headset"}
            onSelectAssetId={setAssetId}
            onLoadFaultScenario={(query) => {
              setSearchQuery(query);
              setCategoryFilter("All");
              document.getElementById("studio")?.scrollIntoView({ behavior: "smooth" });
            }}
            onPushToHud={pushToHud}
            onSavedRecordToast={(msg) => {
              setSaveToast(msg);
              setTimeout(() => setSaveToast(null), 3200);
            }}
          />

          {/* Quick-access nav strip */}
          <div className="mt-8 grid sm:grid-cols-3 gap-4">
            {[
              { href: "/glasses", label: "Hardware Catalog & Cost Matrix", emoji: "🥽", desc: "BOM, fleet pricing, industry recommendations" },
              { href: "/industries", label: "Industry Configurator", emoji: "🏭", desc: "9 verticals · custom workflows · AR protocols" },
              { href: "/records", label: "Maintenance Logs", emoji: "📋", desc: "Session history · repair analytics · export" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center gap-4 p-5 rounded-2xl border border-[#E4E4E7] bg-white hover:border-[#0284C7]/30 hover:shadow-[0_8px_24px_-8px_rgba(2,132,199,0.15)] transition-all"
              >
                <span className="text-2xl">{item.emoji}</span>
                <div>
                  <div className="font-semibold text-[13px] text-[#0D0D0F] group-hover:text-[#0284C7] transition-colors">{item.label}</div>
                  <div className="text-[11px] text-[#A1A1AA] mt-0.5">{item.desc}</div>
                </div>
                <ArrowRight className="ml-auto w-4 h-4 text-[#D4D4D8] group-hover:text-[#0284C7] group-hover:translate-x-1 transition-all" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Toast */}
      {saveToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-full bg-[#0D0D0F] text-white text-[13px] font-semibold shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-300">
          {saveToast}
        </div>
      )}
    </>
  );
}
