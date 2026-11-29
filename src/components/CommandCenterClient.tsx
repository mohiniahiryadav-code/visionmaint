"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Play, Search } from "lucide-react";
import { Esp32VisionHud } from "./Esp32VisionHud";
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

interface Props {
  initialIndustries: Industry[];
  initialGuides: RepairGuide[];
  initialGlasses: SmartGlassesModel[];
  initialHudState: HudLiveState;
  initialIndustryFilter?: string;
}

export function CommandCenterClient({
  initialIndustries,
  initialGuides,
  initialGlasses,
  initialHudState,
  initialIndustryFilter = "all",
}: Props) {
  const [industries] = useState<Industry[]>(initialIndustries);
  const [selectedIndustryId, setSelectedIndustryId] = useState<string>(
    initialIndustryFilter
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [guides, setGuides] = useState<RepairGuide[]>(initialGuides);
  const [selectedGuide, setSelectedGuide] = useState<RepairGuide | null>(
    initialGuides[0] || null
  );
  const [activeStepIndex, setActiveStepIndex] = useState(0);

  // Direct Instruction Console
  const [customTitle, setCustomTitle] = useState(
    initialGuides[0]?.steps[0]?.title || "Direct Diagnostic Instruction"
  );
  const [customInstruction, setCustomInstruction] = useState(
    initialGuides[0]?.steps[0]?.instruction ||
      "Inspect assembly and verify target specification on Smart Glasses HUD."
  );
  const [customWarning, setCustomWarning] = useState<WarningLevel>(
    initialGuides[0]?.steps[0]?.warningLevel || "INFO"
  );
  const [customSpecs, setCustomSpecs] = useState(
    initialGuides[0]?.steps[0]?.specs || ""
  );
  const [customMarker, setCustomMarker] = useState(
    initialGuides[0]?.steps[0]?.arMarker || ""
  );

  const [hudState, setHudState] = useState<HudLiveState>(initialHudState);
  const [pushing, setPushing] = useState(false);

  const [repairTimerSeconds, setRepairTimerSeconds] = useState(0);
  const [sessionSnapshots, setSessionSnapshots] = useState<MaintenanceSnapshot[]>([]);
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
    return () =>
      window.removeEventListener("visionmaint:select-industry", onHeaderSelect);
  }, []);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("visionmaint:industry-changed", {
        detail: selectedIndustryId,
      })
    );
  }, [selectedIndustryId]);

  const syncHudBroadcast = useCallback((nextState: HudLiveState) => {
    try {
      localStorage.setItem("visionmaint_hud_state", JSON.stringify(nextState));
      const bc = new BroadcastChannel("visionmaint-hud");
      bc.postMessage(nextState);
      bc.close();
    } catch {
      // ignore storage/channel errors
    }
  }, []);

  useEffect(() => {
    const es = new EventSource("/api/hud/stream");
    es.onmessage = (event) => {
      try {
        const nextState = JSON.parse(event.data) as HudLiveState;
        setHudState(nextState);
      } catch {
        // ignore parse errors
      }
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
              ) {
                return data.state;
              }
              return prev;
            });
          }
        })
        .catch(() => {});
    }, 3000);

    return () => {
      clearInterval(poll);
      es.close();
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setRepairTimerSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (selectedIndustryId !== "all") params.set("industryId", selectedIndustryId);
    if (searchQuery.trim()) params.set("q", searchQuery.trim());

    fetch(`/api/repairs?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (active && Array.isArray(data.guides)) {
          setGuides(data.guides);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [selectedIndustryId, searchQuery]);

  const activeIndustry = useMemo(() => {
    if (selectedIndustryId !== "all") {
      return industries.find((i) => i.id === selectedIndustryId) || industries[0];
    }
    if (selectedGuide) {
      return industries.find((i) => i.id === selectedGuide.industryId) || industries[0];
    }
    return industries[0] || null;
  }, [industries, selectedIndustryId, selectedGuide]);

  const recommendedGlasses = useMemo(() => {
    if (!activeIndustry) return initialGlasses[0] || null;
    return (
      initialGlasses.find((g) => g.industryId === activeIndustry.id) ||
      initialGlasses[0] ||
      null
    );
  }, [activeIndustry, initialGlasses]);

  const pushToHud = useCallback(
    async (payload: {
      step: number;
      totalSteps: number;
      title: string;
      instruction: string;
      warningLevel: WarningLevel;
      specs?: string;
      arMarker?: string;
      source: "guide" | "custom";
      industryId?: string;
      industryName?: string;
    }) => {
      setPushing(true);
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
          if (data.state.currentPayload) {
            setSessionPushes((prev) => [data.state.currentPayload, ...prev]);
          }
        }
      } finally {
        setPushing(false);
      }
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
          step: step.stepNumber,
          totalSteps: guide.steps.length,
          title: step.title,
          instruction: step.instruction,
          warningLevel: step.warningLevel,
          specs: step.specs,
          arMarker: step.arMarker,
          source: "guide",
          industryId: guideInd?.id,
          industryName: guideInd?.name,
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
    if (data.state) {
      setHudState(data.state);
      syncHudBroadcast(data.state);
    }
  };

  const handleClearHud = async () => {
    const res = await fetch("/api/display/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "clear" }),
    });
    const data = await res.json();
    if (data.state) {
      setHudState(data.state);
      syncHudBroadcast(data.state);
    }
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
          problemSearched:
            searchQuery.trim() || selectedGuide?.title || customTitle,
          repairGuideId: selectedGuide?.id || null,
          technicianName,
          glassesModel: recommendedGlasses?.modelName || "VisionMaint XR Headset",
          status: "Completed",
          durationMinutes: Math.max(1, Math.round(repairTimerSeconds / 60)),
          instructionsSent: sessionPushes,
          checklistResults: (selectedGuide?.steps || [])
            .filter((s) => s.checklistItem)
            .map((s) => ({
              item: s.checklistItem!,
              passed: true,
              timestamp: new Date().toISOString(),
            })),
          snapshots: sessionSnapshots,
          notes:
            sessionNotes.trim() ||
            `Completed via VisionMaint Console (${sessionPushes.length} HUD instructions projected, ${sessionSnapshots.length} ESP32 snapshots attached).`,
        }),
      });
      const data = await res.json();
      if (res.ok && data.record) {
        setSaveToast(`Saved ${data.record.recordCode} to Maintenance Logs.`);
        setTimeout(() => setSaveToast(null), 5000);
      }
    } finally {
      setSavingRecord(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1600px] mx-auto space-y-6">
      {/* EpicXR Inspired Hero Showcase */}
      <section className="relative rounded-2xl overflow-hidden border border-white/40 bg-[#0F2740] shadow-sm">
        {/* Background Editorial XR Portrait */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-xr-glasses.jpg"
          alt="Engineer wearing AR Smart Glasses"
          className="absolute inset-0 w-full h-full object-cover object-[85%_18%]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B2239]/95 via-[#0B2239]/65 to-transparent" />

        <div className="relative z-10 p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end min-h-[370px]">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 font-display text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white">
              <span className="h-2 w-2 rounded-full bg-[#4ADE80]" />
              TARGET WORKSPACE — INDUSTRIAL &amp; FIELD
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-bold text-white tracking-tight uppercase leading-[1.06]">
              Next-Gen XR
              <br />
              Field Maintenance
            </h1>

            <p className="text-[13.5px] leading-relaxed text-[#D6E4F0] max-w-lg">
              Search equipment faults, stream live ESP32 optics, and project step-by-step instructions directly onto smart glasses.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#console-workspace"
                className="px-6 py-2.5 rounded-full bg-[#0B0D10] hover:bg-[#1E293B] text-white text-xs font-semibold transition-colors"
              >
                Open Live Console
              </a>
              <Link
                href="/glasses"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-[#F1F5F9] text-[#0F172A] text-xs font-semibold transition-colors"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                View Glasses &amp; Pricing
              </Link>
            </div>
          </div>

          {/* Bottom-Right Translucent Frosted-Glass Feature Cards (EpicXR style) */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/30 bg-white/15 backdrop-blur-md p-4 text-white space-y-1.5">
              <div className="text-xs font-bold">Live Vision &amp; HUD</div>
              <div className="text-[11px] text-white/85">28 FPS ESP32 MJPEG feed</div>
              <div className="text-[11px] text-white/85">Direct 0.96&quot; OLED sync</div>
              <div className="text-xs font-mono font-bold pt-1">
                ws://host/hud
              </div>
            </div>

            <div className="rounded-xl border border-white/30 bg-white/15 backdrop-blur-md p-4 text-white space-y-1.5">
              <div className="text-xs font-bold">Industry Hardware</div>
              <div className="text-[11px] text-white/85">7 vertical glasses tiers</div>
              <div className="text-[11px] text-white/85">USD &amp; INR fleet pricing</div>
              <div className="text-xs font-mono font-bold pt-1">
                From $1,290 / ₹1,08,360
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Future Vision 3-Column Bento Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#D8E1EC] bg-white px-5 py-4 flex items-center justify-between">
          <div>
            <div className="eyebrow text-[#64748B]">
              VERTICAL COVERAGE
            </div>
            <div className="font-display text-sm font-semibold text-[#0F172A] leading-tight mt-1">
              {industries.length} Industries Active
            </div>
          </div>
          <Link
            href="/industries"
            className="px-3.5 py-1.5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] font-display text-xs font-semibold text-[#0F172A]"
          >
            Browse
          </Link>
        </div>

        <div className="rounded-2xl border border-[#D8E1EC] bg-white px-5 py-4 flex items-center justify-between">
          <div>
            <div className="eyebrow text-[#64748B]">
              ACTIVE HEADSET
            </div>
            <div className="font-display text-sm font-semibold text-[#0F172A] leading-tight mt-1">
              {recommendedGlasses?.modelName || "Universal AR Prism"}
            </div>
          </div>
          <Link
            href="/glasses"
            className="px-3.5 py-1.5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-xs font-semibold text-[#0F172A] font-mono"
          >
            ${recommendedGlasses?.totalCost.toLocaleString() || "1,290"}
          </Link>
        </div>

        <div className="rounded-2xl border border-[#D8E1EC] bg-white px-5 py-4 flex items-center justify-between">
          <div>
            <div className="eyebrow text-[#64748B]">
              AUDIT TRAIL
            </div>
            <div className="font-display text-sm font-semibold text-[#0F172A] leading-tight mt-1">
              Previous Maintenance Logs
            </div>
          </div>
          <Link
            href="/records"
            className="px-3.5 py-1.5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] font-display text-xs font-semibold text-[#0F172A]"
          >
            View Logs
          </Link>
        </div>
      </div>

      {/* Split Operational Command Workspace */}
      <div
        id="console-workspace"
        className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start pt-1"
      >
        {/* LEFT PANEL (5 cols): Fault Search & Step-by-Step Work Instruction */}
        <div className="xl:col-span-5 space-y-4">
          <div className="rounded-2xl border border-[#D8E1EC] bg-white overflow-hidden">
            <div className="p-4 border-b border-[#E2E8F0] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="eyebrow text-[#1D4E78]">FAULT DIAGNOSTICS</div>
                  <h2 className="font-display text-base font-bold text-[#0F172A] leading-tight uppercase mt-0.5">
                    Search &amp; Work Instructions
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-[#64748B]">
                  {guides.length} procedures
                </span>
              </div>

              {/* Clean Underline Industry Filter Tabs */}
              <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5 border-b border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setSelectedIndustryId("all")}
                  className={`shrink-0 px-2.5 py-2 text-xs font-medium border-b-2 transition-colors ${
                    selectedIndustryId === "all"
                      ? "border-[#1D4E78] text-[#0F172A] font-semibold"
                      : "border-transparent text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  All
                </button>
                {industries.map((ind) => (
                  <button
                    key={ind.id}
                    type="button"
                    onClick={() => setSelectedIndustryId(ind.id)}
                    className={`shrink-0 px-2.5 py-2 text-xs font-medium border-b-2 transition-colors ${
                      selectedIndustryId === ind.id
                        ? "border-[#1D4E78] text-[#0F172A] font-semibold"
                        : "border-transparent text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    {ind.shortName}
                  </button>
                ))}
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search fault code or equipment (e.g. OBD P0300, ventilator O2)..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#1D4E78]"
                />
              </div>

              {/* Quick Fault Chips */}
              <div className="flex flex-wrap gap-1.5">
                {QUICK_SEARCHES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setSearchQuery(term)}
                    className={`px-2.5 py-1 rounded-full border text-[11px] font-mono transition-colors ${
                      searchQuery === term
                        ? "bg-[#0B0D10] border-[#0B0D10] text-white"
                        : "bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]"
                    }`}
                  >
                    {term}
                  </button>
                ))}
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="px-2 py-1 text-[11px] font-medium text-[#EA580C] hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Crisp Fault List Rows */}
            <div className="max-h-56 overflow-y-auto divide-y divide-[#E2E8F0]">
              {guides.length === 0 ? (
                <div className="p-4 text-center text-xs text-[#64748B]">
                  No guide matched &ldquo;{searchQuery}&rdquo;. Enter direct instructions below to send to the Smart Glasses display.
                </div>
              ) : (
                guides.map((g) => {
                  const isSelected = selectedGuide?.id === g.id;
                  const ind = industries.find((i) => i.id === g.industryId);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => selectGuideAndStep(g, 0, true)}
                      className={`w-full text-left px-4 py-3 transition-colors flex items-start justify-between gap-3 ${
                        isSelected
                          ? "bg-[#EFF6FF] border-l-4 border-l-[#1D4E78]"
                          : "bg-white hover:bg-[#F8FAFC]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px] font-mono text-[#475569]">
                          <span className="font-semibold text-[#1D4E78]">
                            {g.faultCode}
                          </span>
                          <span>•</span>
                          <span>{ind?.shortName}</span>
                        </div>
                        <div className="text-xs font-semibold text-[#0F172A] mt-0.5 truncate">
                          {g.title}
                        </div>
                        <div className="text-[11px] text-[#64748B] truncate">
                          {g.equipmentName}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-0.5 rounded-full font-display text-[10.5px] font-semibold tracking-wide border ${
                          g.severity === "CRITICAL"
                            ? "bg-red-50 text-[#DC2626] border-red-200"
                            : g.severity === "CAUTION"
                            ? "bg-amber-50 text-[#B45309] border-amber-200"
                            : "bg-emerald-50 text-[#15803D] border-emerald-200"
                        }`}
                      >
                        {g.severity === "CRITICAL"
                          ? "Critical"
                          : g.severity === "CAUTION"
                          ? "Caution"
                          : "Info"}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Step-by-Step Procedure & Safety Protocol Callout */}
          {selectedGuide && (
            <div className="rounded-2xl border border-[#D8E1EC] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="eyebrow text-[#1D4E78]">
                    WORK INSTRUCTION • <span className="font-mono">{selectedGuide.faultCode}</span>
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#0F172A] leading-tight truncate mt-0.5">
                    {selectedGuide.title}
                  </h3>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={activeStepIndex <= 0}
                    onClick={() =>
                      selectGuideAndStep(selectedGuide, activeStepIndex - 1, true)
                    }
                    className="p-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] disabled:opacity-40 text-[#0F172A]"
                    title="Previous Step"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-xs font-mono text-[#0F172A] px-2">
                    {activeStepIndex + 1}/{selectedGuide.steps.length}
                  </span>
                  <button
                    type="button"
                    disabled={activeStepIndex >= selectedGuide.steps.length - 1}
                    onClick={() =>
                      selectGuideAndStep(selectedGuide, activeStepIndex + 1, true)
                    }
                    className="p-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] disabled:opacity-40 text-[#0F172A]"
                    title="Next Step"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {selectedGuide.safetyWarnings.length > 0 && (
                <div className="border-l-4 border-[#D97706] bg-[#FFFBEB] border border-amber-200 px-3 py-2.5 text-xs text-[#78350F] space-y-1 rounded-xl">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#B45309]">
                    Safety Protocol Callout
                  </div>
                  {selectedGuide.safetyWarnings.map((w, idx) => (
                    <div key={idx}>• {w}</div>
                  ))}
                </div>
              )}

              <div className="text-[11px] text-[#475569]">
                <span className="font-mono font-semibold text-[#0F172A] mr-1.5">
                  TOOLS:
                </span>
                {selectedGuide.toolsRequired.join(" • ")}
              </div>

              <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl overflow-hidden">
                {selectedGuide.steps.map((st, idx) => (
                  <button
                    key={st.stepNumber}
                    type="button"
                    onClick={() => selectGuideAndStep(selectedGuide, idx, true)}
                    className={`w-full text-left px-3 py-2.5 text-xs transition-colors flex items-center justify-between gap-2 ${
                      idx === activeStepIndex
                        ? "bg-[#0B0D10] text-white"
                        : "bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <span className="truncate">
                      <span
                        className={`font-mono mr-2 ${
                          idx === activeStepIndex ? "text-[#7DD3FC]" : "text-[#64748B]"
                        }`}
                      >
                        0{st.stepNumber}
                      </span>
                      {st.title}
                    </span>
                    <span
                      className={`font-mono text-[10px] shrink-0 ${
                        idx === activeStepIndex ? "text-[#7DD3FC]" : "text-[#1D4E78]"
                      }`}
                    >
                      SEND
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Direct Instruction Console */}
          <div className="rounded-2xl border border-[#D8E1EC] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="eyebrow text-[#1D4E78]">DIRECT DISPATCH</div>
                <h2 className="font-display text-sm font-bold text-[#0F172A] uppercase leading-tight mt-0.5">
                  Push Instruction to Display
                </h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 font-display text-[10.5px] font-semibold text-[#15803D]">
                Link Ready
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Step Title"
                className="sm:col-span-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#1D4E78]"
              />
              <select
                value={customWarning}
                onChange={(e) =>
                  setCustomWarning(e.target.value as WarningLevel)
                }
                className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-2 text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#1D4E78]"
              >
                <option value="INFO">INFO</option>
                <option value="CAUTION">CAUTION</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>

            <textarea
              rows={3}
              value={customInstruction}
              onChange={(e) => setCustomInstruction(e.target.value)}
              placeholder="Give repair instructions to display directly on Smart Glasses..."
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#1D4E78]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={customSpecs}
                onChange={(e) => setCustomSpecs(e.target.value)}
                placeholder="Target Spec (e.g. 85 Nm)"
                className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs font-mono text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#1D4E78]"
              />
              <input
                type="text"
                value={customMarker}
                onChange={(e) => setCustomMarker(e.target.value)}
                placeholder="AR Marker (e.g. PORT: O2_INLET)"
                className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs font-mono text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#1D4E78]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={pushing}
                onClick={() =>
                  pushToHud({
                    step: selectedGuide ? activeStepIndex + 1 : 1,
                    totalSteps: selectedGuide ? selectedGuide.steps.length : 1,
                    title: customTitle,
                    instruction: customInstruction,
                    warningLevel: customWarning,
                    specs: customSpecs || undefined,
                    arMarker: customMarker || undefined,
                    source: "custom",
                  })
                }
                className="flex-1 px-4 py-2.5 rounded-full bg-[#0B0D10] hover:bg-[#1E293B] text-white font-semibold text-xs transition-colors"
              >
                {pushing ? "Sending..." : "Send to Glasses Display"}
              </button>

              <button
                type="button"
                onClick={() =>
                  handleUpdateSettings({
                    highlightedWarning: !hudState.highlightedWarning,
                  })
                }
                className={`px-4 py-2.5 rounded-full border text-xs font-semibold transition-colors ${
                  hudState.highlightedWarning
                    ? "bg-[#DC2626] border-[#DC2626] text-white"
                    : "bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]"
                }`}
              >
                Alert
              </button>

              <button
                type="button"
                onClick={handleClearHud}
                className="px-4 py-2.5 rounded-full bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] text-xs font-medium"
              >
                Clear HUD
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL (7 cols): Studio Hardware Viewport (#0B0D10) + Session & Payload */}
        <div className="xl:col-span-7 space-y-4">
          <Esp32VisionHud
            hudState={hudState}
            selectedIndustry={activeIndustry}
            recommendedGlasses={recommendedGlasses}
            repairTimerSeconds={repairTimerSeconds}
            canPrevStep={Boolean(selectedGuide && activeStepIndex > 0)}
            canNextStep={Boolean(
              selectedGuide && activeStepIndex < selectedGuide.steps.length - 1
            )}
            savingRecord={savingRecord}
            onPrevStep={() =>
              selectedGuide &&
              selectGuideAndStep(selectedGuide, activeStepIndex - 1, true)
            }
            onNextStep={() =>
              selectedGuide &&
              selectGuideAndStep(selectedGuide, activeStepIndex + 1, true)
            }
            onLogRepair={handleSaveMaintenanceRecord}
            onUpdateSettings={handleUpdateSettings}
            onCaptureSnapshot={(snap) =>
              setSessionSnapshots((prev) => [snap, ...prev])
            }
          />

          {/* Active Session & Snapshots */}
          <div className="rounded-2xl border border-[#D8E1EC] bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F172A] tracking-tight">
                Active Maintenance Session &amp; Snapshots
              </h3>
              <span className="text-[11px] font-mono text-[#64748B]">
                {sessionPushes.length} HUD pushes • {sessionSnapshots.length} snapshots
              </span>
            </div>

            {sessionSnapshots.length > 0 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {sessionSnapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="shrink-0 w-36 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] overflow-hidden"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={snap.dataUrl}
                      alt={snap.caption}
                      className="w-full h-20 object-cover"
                    />
                    <div className="p-1.5 text-[10px] text-[#475569] truncate font-mono">
                      {snap.caption}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={technicianName}
                onChange={(e) => setTechnicianName(e.target.value)}
                placeholder="Technician Name"
                className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A]"
              />
              <input
                type="text"
                value={assetId}
                onChange={(e) => setAssetId(e.target.value)}
                placeholder="Asset ID"
                className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs font-mono text-[#0F172A]"
              />
              <button
                type="button"
                disabled={savingRecord}
                onClick={handleSaveMaintenanceRecord}
                className="px-3 py-2 rounded-full bg-[#1D4E78] hover:bg-[#163C5E] text-white font-semibold text-xs transition-colors"
              >
                {savingRecord ? "Saving..." : "Log Maintenance Record"}
              </button>
            </div>

            <input
              type="text"
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
              placeholder="Technician repair notes..."
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A]"
            />

            {saveToast && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-[#15803D] flex items-center justify-between">
                <span>{saveToast}</span>
                <Link href="/records" className="underline font-semibold">
                  View Maintenance Logs
                </Link>
              </div>
            )}
          </div>

          {/* Wire Payload Inspector */}
          <div className="rounded-2xl border border-[#D8E1EC] bg-white p-4 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="font-semibold text-[#0F172A]">
                ESP32 WIRE PAYLOAD // ws://host:3000/hud
              </span>
              <span className="text-[#64748B]">
                {hudState.recentPushes.length} dispatches
              </span>
            </div>
            <pre className="rounded-xl bg-[#0B0D10] border border-[#1E2430] p-3 text-[11px] font-mono text-[#E2E8F0] overflow-x-auto max-h-36">
              {JSON.stringify(
                {
                  active: hudState.active,
                  highlightedWarning: hudState.highlightedWarning,
                  payload: hudState.currentPayload,
                },
                null,
                2
              )}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
