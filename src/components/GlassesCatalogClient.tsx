"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Plus } from "lucide-react";
import { GLASSES_ELEMENT_OPTIONS } from "@/lib/seed-data";
import type {
  GlassesCostElement,
  Industry,
  SmartGlassesModel,
} from "@/types";

const CATEGORIES: GlassesCostElement["category"][] = [
  "Optics",
  "Compute/ESP32",
  "Camera/Thermal",
  "Ruggedization",
  "Audio/Comms",
  "Battery",
  "HUD Software",
];

type CurrencyCode = "USD" | "INR";
const USD_TO_INR = 84;

function formatPrice(usdAmount: number, currency: CurrencyCode): string {
  if (currency === "INR") {
    return `₹${Math.round(usdAmount * USD_TO_INR).toLocaleString("en-IN")}`;
  }
  return `$${Math.round(usdAmount).toLocaleString("en-US")}`;
}

function shortWords(text: string, maxWords: number): string {
  const cleaned = text.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
  const words = cleaned.split(" ").slice(0, maxWords);
  while (
    words.length > 1 &&
    /^(?:[+&/,-]|and|with|for|of|to|in|on)$/i.test(words[words.length - 1])
  ) {
    words.pop();
  }
  return words.join(" ").replace(/[,+;:/-]+$/, "");
}

function shortRating(ipRating: string): string {
  const raw = ipRating.trim();
  if (raw.includes("MIL-STD")) return "IP66 • MIL";
  if (raw.includes("Z87.1")) return "IP67 • Z87+";
  if (raw.includes("1000V")) return "IP65 • 1kV";
  if (raw.includes("-30")) return "IP68 • -30°C";
  if (raw.includes("Antimicrobial")) return "IP65 Sealed";
  if (raw.includes("Cell-Safe")) return "IP54 ESD";
  if (raw.includes("Splash")) return "IP54 Splash";
  const parts = raw.split("/").map((p) => p.trim());
  return shortWords(parts[0], 2);
}

interface Props {
  initialGlasses: SmartGlassesModel[];
  industries: Industry[];
}

export function GlassesCatalogClient({ initialGlasses, industries }: Props) {
  const [glasses, setGlasses] = useState<SmartGlassesModel[]>(initialGlasses);
  const [industryFilter, setIndustryFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string>("");
  const [expandedSpecsIds, setExpandedSpecsIds] = useState<Record<string, boolean>>({});
  const [expandedTagsIds, setExpandedTagsIds] = useState<Record<string, boolean>>({});
  const [showCompare, setShowCompare] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>("USD");

  const [calcIndustryId, setCalcIndustryId] = useState(
    industries[0]?.id || "ind-medical"
  );
  const [calcModelName, setCalcModelName] = useState(
    "Custom FieldSight AR-X1"
  );
  const [fleetQty, setFleetQty] = useState(5);
  const [selectedByCat, setSelectedByCat] = useState<
    Record<string, GlassesCostElement>
  >(() => {
    const map: Record<string, GlassesCostElement> = {};
    for (const cat of CATEGORIES) {
      const opt = GLASSES_ELEMENT_OPTIONS.find((o) => o.category === cat);
      if (opt) map[cat] = opt;
    }
    return map;
  });
  const [savingCustom, setSavingCustom] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const visibleGlasses = useMemo(() => {
    if (industryFilter === "all") return glasses;
    return glasses.filter((g) => g.industryId === industryFilter);
  }, [glasses, industryFilter]);

  const calcElements = useMemo(
    () => Object.values(selectedByCat),
    [selectedByCat]
  );
  const calcUnitCost = useMemo(
    () => calcElements.reduce((sum, el) => sum + el.cost, 0),
    [calcElements]
  );
  const fleetDiscount =
    fleetQty >= 20 ? 0.15 : fleetQty >= 10 ? 0.1 : fleetQty >= 5 ? 0.05 : 0;
  const fleetTotal = Math.round(calcUnitCost * fleetQty * (1 - fleetDiscount));

  const handleSaveCustomModel = async () => {
    setSavingCustom(true);
    try {
      const ind = industries.find((i) => i.id === calcIndustryId);
      const res = await fetch("/api/glasses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          industryId: calcIndustryId,
          industryName: ind?.name || "Custom Industry",
          modelName: calcModelName.trim() || "Custom AR Headset",
          tagline: `Custom ${ind?.shortName || "Field"} AR Hardware`,
          totalCost: calcUnitCost,
          displaySpecs: selectedByCat["Optics"]?.name,
          computeSpecs: selectedByCat["Compute/ESP32"]?.name,
          cameraSpecs: selectedByCat["Camera/Thermal"]?.name,
          protectionSpecs: selectedByCat["Ruggedization"]?.name,
          audioCommsSpecs: selectedByCat["Audio/Comms"]?.name,
          elements: calcElements,
        }),
      });
      const data = await res.json();
      if (res.ok && data.model) {
        setGlasses((prev) => [...prev, data.model]);
        setSavedBanner(
          `Saved "${data.model.modelName}" (${formatPrice(data.model.totalCost, currency)}).`
        );
        setTimeout(() => setSavedBanner(null), 5000);
      }
    } finally {
      setSavingCustom(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1600px] mx-auto space-y-6">
      {/* Future Vision Studio Product Hero Showcase */}
      <section className="relative rounded-2xl overflow-hidden border border-[#D8E1EC] bg-gradient-to-br from-[#DCE6EE] via-[#C1D4E3] to-[#9EB7CC] min-h-[260px]">
        {/* Background Product Render */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/glasses-product-studio.jpg"
          alt="Industrial AR Smart Glasses"
          className="absolute inset-0 w-full h-full object-cover object-right opacity-95"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#E4EDF4]/95 via-[#D4E1EC]/70 to-transparent" />

        {/* Subtle Oversized Watermark Display Text (Future Vision style) */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-x-6 top-3 flex justify-between text-5xl sm:text-7xl font-extrabold tracking-tighter text-white/35 uppercase"
        >
          <span>FUTURE</span>
          <span>VISION</span>
        </div>

        <div className="relative z-10 p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6 min-h-[260px]">
          <div className="space-y-2.5 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/70 backdrop-blur-md border border-white/85 font-display text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#0F172A]">
              HARDWARE MATRIX — 7 INDUSTRY TIERS
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight leading-tight text-[#0F172A]">
              Industry Smart Glasses &amp; Cost
            </h1>
            <p className="text-[13.5px] leading-relaxed text-[#334155]">
              Compare ruggedized optics, itemized BOM pricing, and fleet volume estimates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Currency Switcher */}
            <div
              role="group"
              aria-label="Currency selector"
              className="inline-flex rounded-full border border-white/80 bg-white/70 backdrop-blur-md p-1"
            >
              {(["USD", "INR"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-mono font-semibold transition-colors ${
                    currency === code
                      ? "bg-[#0B0D10] text-white"
                      : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  {code === "USD" ? "USD ($)" : "INR (₹)"}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowCompare((v) => !v)}
              className="px-4 py-2.5 rounded-full bg-[#0B0D10] hover:bg-[#1E293B] text-white text-xs font-semibold transition-colors"
            >
              {showCompare
                ? "Hide Comparison Table"
                : "Side-by-Side Comparison"}
            </button>
          </div>
        </div>
      </section>

      <div className="space-y-5">
        {/* Clean Underline Filter Tabs */}
        <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5 border-b border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => setIndustryFilter("all")}
            className={`shrink-0 px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
              industryFilter === "all"
                ? "border-[#1E40AF] text-[#0F172A] font-semibold"
                : "border-transparent text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            All ({glasses.length})
          </button>
          {industries.map((ind) => (
            <button
              key={ind.id}
              type="button"
              onClick={() => setIndustryFilter(ind.id)}
              className={`shrink-0 px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
                industryFilter === ind.id
                  ? "border-[#1E40AF] text-[#0F172A] font-semibold"
                  : "border-transparent text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              {ind.shortName}
            </button>
          ))}
        </div>

        {/* Side-by-Side Comparison Matrix */}
        {showCompare && (
          <div className="rounded-[6px] border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold uppercase tracking-wider text-[#0F172A]">
              Side-by-Side Hardware Comparison
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-mono text-[#64748B]">
                    <th className="py-2.5 px-4">Industry</th>
                    <th className="py-2.5 px-4">Model</th>
                    <th className="py-2.5 px-4">Unit Cost</th>
                    <th className="py-2.5 px-4">Optics</th>
                    <th className="py-2.5 px-4">Sensor</th>
                    <th className="py-2.5 px-4">Rating</th>
                    <th className="py-2.5 px-4">Weight / Run</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {visibleGlasses.map((g) => (
                    <tr key={g.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-2.5 px-4 font-medium text-[#1E40AF]">
                        {g.industryName}
                      </td>
                      <td className="py-2.5 px-4 font-bold text-[#0F172A]">
                        {g.modelName}
                      </td>
                      <td className="py-2.5 px-4 font-mono font-bold text-[#EA580C] whitespace-nowrap">
                        {formatPrice(g.totalCost, currency)}
                      </td>
                      <td className="py-2.5 px-4 text-[#475569]">
                        {shortWords(g.displaySpecs, 4)}
                      </td>
                      <td className="py-2.5 px-4 text-[#475569]">
                        {shortWords(g.cameraSpecs, 4)}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[#0F172A] whitespace-nowrap">
                        {shortRating(g.ipRating)}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[#475569] whitespace-nowrap">
                        {g.weightGrams}g • {g.batteryHours}h
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Compact, Balanced Hardware Product Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {visibleGlasses.map((gl) => {
            const isExpanded = expandedId === gl.id;
            const showAllTags = Boolean(expandedTagsIds[gl.id]);
            const showBomSpecs = Boolean(expandedSpecsIds[gl.id]);

            const baseUnitCost = gl.elements
              .filter((e) =>
                ["Optics", "Compute/ESP32", "Ruggedization", "Battery"].includes(
                  e.category
                )
              )
              .reduce((s, e) => s + e.cost, 0);
            const sensorCost = gl.elements
              .filter((e) => e.category === "Camera/Thermal")
              .reduce((s, e) => s + e.cost, 0);
            const telemetrySwCost = gl.elements
              .filter((e) =>
                ["Audio/Comms", "HUD Software"].includes(e.category)
              )
              .reduce((s, e) => s + e.cost, 0);

            const visibleCerts = showAllTags
              ? gl.certifications
              : gl.certifications.slice(0, 3);
            const hiddenCertCount = gl.certifications.length - 3;

            return (
              <div
                key={gl.id}
                className={`rounded-2xl border bg-white overflow-hidden transition-colors shadow-sm ${
                  isExpanded ? "border-[#0F172A]" : "border-[#D8E1EC]"
                }`}
              >
                {/* Dark Studio Card Header */}
                <div className="bg-[#0B0D10] text-white px-4 py-3.5 flex items-center justify-between gap-3 border-b border-[#1E2430]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-[#1E40AF] text-white font-display text-[10px] font-semibold uppercase tracking-[0.12em]">
                        {gl.industryName}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#12151B] border border-[#262B36] text-[#CBD5E1] font-display text-[10px] font-medium">
                        {gl.tier}
                      </span>
                    </div>
                    <h2 className="font-display text-base font-bold tracking-tight leading-tight text-white mt-1.5 truncate">
                      {gl.modelName}
                    </h2>
                    <p className="text-[12px] text-[#94A3B8] truncate mt-0.5">
                      {shortWords(gl.tagline, 8)}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-[10px] font-mono text-[#94A3B8]">
                      UNIT MSRP
                    </div>
                    <div className="text-xl font-bold font-mono text-white whitespace-nowrap">
                      {formatPrice(gl.totalCost, currency)}
                    </div>
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  {/* 4 Key Metrics Sub-Header Strip (Never Truncated or Overlapping) */}
                  <div className="grid grid-cols-2 xl:grid-cols-4 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] divide-y xl:divide-y-0 xl:divide-x divide-[#E2E8F0] text-[11px] font-mono">
                    <div className="px-2.5 py-2 border-r xl:border-r-0 border-[#E2E8F0]">
                      <span className="text-[#64748B] block text-[10px]">
                        RATING
                      </span>
                      <span className="text-[#0F172A] font-semibold whitespace-nowrap">
                        {shortRating(gl.ipRating)}
                      </span>
                    </div>
                    <div className="px-2.5 py-2">
                      <span className="text-[#64748B] block text-[10px]">
                        WEIGHT
                      </span>
                      <span className="text-[#0F172A] font-semibold whitespace-nowrap">
                        {gl.weightGrams} g
                      </span>
                    </div>
                    <div className="px-2.5 py-2 border-r xl:border-r-0 border-[#E2E8F0]">
                      <span className="text-[#64748B] block text-[10px]">
                        BATTERY
                      </span>
                      <span className="text-[#15803D] font-semibold whitespace-nowrap">
                        {gl.batteryHours} hrs
                      </span>
                    </div>
                    <div className="px-2.5 py-2">
                      <span className="text-[#64748B] block text-[10px]">
                        BOM ITEMS
                      </span>
                      <span className="text-[#0F172A] font-semibold whitespace-nowrap">
                        {gl.elements.length} parts
                      </span>
                    </div>
                  </div>

                  {/* Cost Tier Summary Strip */}
                  <div className="grid grid-cols-3 rounded-[6px] border border-[#E2E8F0] divide-x divide-[#E2E8F0] text-[11px] font-mono">
                    <div className="px-2.5 py-1.5">
                      <span className="text-[#64748B] block text-[10px]">
                        BASE UNIT
                      </span>
                      <span className="font-semibold text-[#0F172A] whitespace-nowrap">
                        {formatPrice(baseUnitCost, currency)}
                      </span>
                    </div>
                    <div className="px-2.5 py-1.5">
                      <span className="text-[#64748B] block text-[10px]">
                        SENSOR
                      </span>
                      <span className="font-semibold text-[#0F172A] whitespace-nowrap">
                        {formatPrice(sensorCost, currency)}
                      </span>
                    </div>
                    <div className="px-2.5 py-1.5">
                      <span className="text-[#64748B] block text-[10px]">
                        TELEMETRY
                      </span>
                      <span className="font-semibold text-[#1E40AF] whitespace-nowrap">
                        {formatPrice(telemetrySwCost, currency)}
                      </span>
                    </div>
                  </div>

                  {/* Compact Key-Value Spec Rows (max 5 words per value) */}
                  <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-[6px] text-xs">
                    <div className="px-3 py-1.5 flex items-center justify-between gap-3">
                      <span className="text-[#64748B] font-mono text-[11px] shrink-0">
                        OPTICS
                      </span>
                      <span className="font-medium text-[#0F172A] text-right">
                        {shortWords(gl.displaySpecs, 5)}
                      </span>
                    </div>
                    <div className="px-3 py-1.5 flex items-center justify-between gap-3">
                      <span className="text-[#64748B] font-mono text-[11px] shrink-0">
                        CAMERA
                      </span>
                      <span className="font-medium text-[#0F172A] text-right">
                        {shortWords(gl.cameraSpecs, 5)}
                      </span>
                    </div>
                    <div className="px-3 py-1.5 flex items-center justify-between gap-3">
                      <span className="text-[#64748B] font-mono text-[11px] shrink-0">
                        AUDIO
                      </span>
                      <span className="font-medium text-[#0F172A] text-right">
                        {shortWords(gl.audioCommsSpecs, 5)}
                      </span>
                    </div>
                    <div className="px-3 py-1.5 flex items-center justify-between gap-3">
                      <span className="text-[#64748B] font-mono text-[11px] shrink-0">
                        FRAME
                      </span>
                      <span className="font-medium text-[#0F172A] text-right">
                        {shortWords(gl.protectionSpecs, 5)}
                      </span>
                    </div>
                  </div>

                  {/* Capped Compliance Badges (Max 3 + "+N more" toggle) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {visibleCerts.map((cert) => (
                      <span
                        key={cert}
                        className="px-2.5 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] font-display text-[10.5px] font-medium text-[#334155]"
                      >
                        {cert}
                      </span>
                    ))}
                    {hiddenCertCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedTagsIds((prev) => ({
                            ...prev,
                            [gl.id]: !showAllTags,
                          }))
                        }
                        className="px-2.5 py-0.5 rounded-full border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] font-display text-[10.5px] text-[#1E40AF] font-semibold"
                      >
                        {showAllTags ? "Show less" : `+${hiddenCertCount} more`}
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? "" : gl.id)}
                    className="w-full py-2 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-semibold text-[#0F172A] flex items-center justify-center gap-1.5 transition-colors"
                  >
                    {isExpanded
                      ? "Hide Component Cost Breakdown"
                      : "Inspect Component Cost Breakdown"}
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {/* Collapsed by Default BOM Table */}
                {isExpanded && (
                  <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[#0F172A] font-semibold">
                        Bill of Materials
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSpecsIds((prev) => ({
                            ...prev,
                            [gl.id]: !showBomSpecs,
                          }))
                        }
                        className="text-[11px] font-mono text-[#1E40AF] hover:underline"
                      >
                        {showBomSpecs ? "Hide notes" : "Show notes"}
                      </button>
                    </div>

                    <div className="divide-y divide-[#E2E8F0] rounded-[6px] border border-[#E2E8F0] bg-white">
                      {gl.elements.map((el, idx) => (
                        <div
                          key={idx}
                          className="px-3 py-2 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="px-1.5 py-0.5 rounded-[4px] bg-[#F1F5F9] text-[10px] font-mono text-[#1E40AF] font-semibold shrink-0">
                                {el.category}
                              </span>
                              <span className="font-semibold text-[#0F172A] truncate">
                                {el.name}
                              </span>
                            </div>
                            {showBomSpecs && (
                              <div className="text-[11px] text-[#64748B] mt-0.5">
                                {el.spec}
                              </div>
                            )}
                          </div>
                          <div className="font-mono font-bold text-[#0F172A] shrink-0 whitespace-nowrap">
                            {formatPrice(el.cost, currency)}
                          </div>
                        </div>
                      ))}
                      <div className="px-3 py-2 flex items-center justify-between bg-[#0B0D10] text-white text-xs font-mono font-bold">
                        <span>TOTAL HARDWARE + HUD</span>
                        <span className="text-[#FDBA74] whitespace-nowrap">
                          {formatPrice(gl.totalCost, currency)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Interactive Fleet Cost Estimator */}
        <div className="rounded-2xl border border-[#D8E1EC] bg-white p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div>
              <div className="eyebrow text-[#1E40AF]">
                ENTERPRISE PROCUREMENT
              </div>
              <h2 className="font-display text-lg font-bold uppercase text-[#0F172A] tracking-tight leading-tight mt-0.5">
                Interactive Fleet Cost Estimator
              </h2>
            </div>

            <div className="flex items-center gap-6">
              <div className="text-right">
                <div className="text-[10px] font-mono text-[#64748B]">
                  UNIT COST
                </div>
                <div className="text-xl font-mono font-bold text-[#0F172A] whitespace-nowrap">
                  {formatPrice(calcUnitCost, currency)}
                </div>
              </div>
              <div className="text-right border-l border-[#E2E8F0] pl-6">
                <div className="text-[10px] font-mono text-[#64748B]">
                  FLEET ({fleetQty}x{fleetDiscount > 0 ? ` -${fleetDiscount * 100}%` : ""})
                </div>
                <div className="text-xl font-mono font-bold text-[#EA580C] whitespace-nowrap">
                  {formatPrice(fleetTotal, currency)}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Target Industry
              </label>
              <select
                value={calcIndustryId}
                onChange={(e) => setCalcIndustryId(e.target.value)}
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-3 py-2 text-xs text-[#0F172A]"
              >
                {industries.map((ind) => (
                  <option key={ind.id} value={ind.id}>
                    {ind.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Custom Model Name
              </label>
              <input
                type="text"
                value={calcModelName}
                onChange={(e) => setCalcModelName(e.target.value)}
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-3 py-2 text-xs text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Fleet Units (5 / 10 / 20+ Tier)
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={fleetQty}
                onChange={(e) => setFleetQty(Math.max(1, Number(e.target.value)))}
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-3 py-2 text-xs font-mono text-[#0F172A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {CATEGORIES.map((cat) => {
              const opts = GLASSES_ELEMENT_OPTIONS.filter(
                (o) => o.category === cat
              );
              const chosen = selectedByCat[cat];
              return (
                <div
                  key={cat}
                  className="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[#475569]">{cat}</span>
                    <span className="text-[#0F172A] font-bold whitespace-nowrap">
                      {formatPrice(chosen?.cost || 0, currency)}
                    </span>
                  </div>
                  <select
                    value={chosen?.name || ""}
                    onChange={(e) => {
                      const found = opts.find((o) => o.name === e.target.value);
                      if (found) {
                        setSelectedByCat((prev) => ({ ...prev, [cat]: found }));
                      }
                    }}
                    className="w-full bg-white border border-[#E2E8F0] rounded-[6px] px-2 py-1.5 text-xs text-[#0F172A]"
                  >
                    {opts.map((o) => (
                      <option key={o.name} value={o.name}>
                        {o.name} ({formatPrice(o.cost, currency)})
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}

            <div className="rounded-[6px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3 flex flex-col justify-between">
              <div className="text-xs text-[#475569]">
                Save profile to matrix
              </div>
              <button
                type="button"
                disabled={savingCustom}
                onClick={handleSaveCustomModel}
                className="mt-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[6px] bg-[#0F172A] hover:bg-[#1E293B] text-white font-semibold text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                {savingCustom ? "Saving..." : "Save Custom Glasses"}
              </button>
            </div>
          </div>

          {savedBanner && (
            <div className="rounded-[6px] border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-[#15803D] flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" /> {savedBanner}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
