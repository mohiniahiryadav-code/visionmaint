"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Plus, X } from "lucide-react";
import { IndustryIcon } from "./IndustryIcon";
import { GLASSES_ELEMENT_OPTIONS } from "@/lib/seed-data";
import type {
  GlassesCostElement,
  Industry,
  RepairGuide,
  SmartGlassesModel,
  WarningLevel,
} from "@/types";

const ICON_CHOICES = [
  "Cpu",
  "Zap",
  "ShieldCheck",
  "Wrench",
  "Factory",
  "Bot",
  "Plane",
  "Stethoscope",
  "Car",
  "Wind",
];

const COLOR_CHOICES = [
  "#EA580C",
  "#1E40AF",
  "#0F172A",
  "#15803D",
  "#B45309",
  "#DC2626",
  "#6D28D9",
  "#0369A1",
];

const ELEMENT_CATEGORIES: GlassesCostElement["category"][] = [
  "Optics",
  "Compute/ESP32",
  "Camera/Thermal",
  "Ruggedization",
  "Audio/Comms",
  "Battery",
  "HUD Software",
];

interface Props {
  initialIndustries: Industry[];
  initialGuides: RepairGuide[];
  initialGlasses: SmartGlassesModel[];
  defaultOpenWizard?: boolean;
}

export function IndustriesClient({
  initialIndustries,
  initialGuides,
  initialGlasses,
  defaultOpenWizard = false,
}: Props) {
  const [industries, setIndustries] = useState<Industry[]>(initialIndustries);
  const [guides, setGuides] = useState<RepairGuide[]>(initialGuides);
  const [glasses, setGlasses] = useState<SmartGlassesModel[]>(initialGlasses);
  const [selectedId, setSelectedId] = useState<string>(
    initialIndustries[0]?.id || ""
  );
  const [wizardOpen, setWizardOpen] = useState<boolean>(defaultOpenWizard);

  useEffect(() => {
    const openHandler = () => setWizardOpen(true);
    window.addEventListener("visionmaint:open-industry-wizard", openHandler);
    return () =>
      window.removeEventListener("visionmaint:open-industry-wizard", openHandler);
  }, []);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [iconName, setIconName] = useState("Cpu");
  const [accentColor, setAccentColor] = useState("#EA580C");
  const [complianceStandard, setComplianceStandard] = useState(
    "ISO 9001 / OSHA 1910"
  );
  const [checklistText, setChecklistText] = useState(
    "Verify LOTO lock applied\nConfirm PPE & Smart Glasses HUD sync\nRecord post-repair verification reading"
  );
  const [categoriesText, setCategoriesText] = useState(
    "Primary Control Unit, Sensor Array, Drive Assembly"
  );

  const [guideTitle, setGuideTitle] = useState("");
  const [guideEquipment, setGuideEquipment] = useState("");
  const [guideFaultCode, setGuideFaultCode] = useState("");
  const [guideKeywords, setGuideKeywords] = useState("");
  const [guideSeverity, setGuideSeverity] = useState<WarningLevel>("CAUTION");
  const [guideStepTitle, setGuideStepTitle] = useState(
    "Primary Fault Inspection"
  );
  const [guideStepInstruction, setGuideStepInstruction] = useState("");

  const [glassesModelName, setGlassesModelName] = useState("");
  const [selectedElements, setSelectedElements] = useState<
    Record<string, GlassesCostElement>
  >(() => {
    const defaults: Record<string, GlassesCostElement> = {};
    for (const cat of ELEMENT_CATEGORIES) {
      const first = GLASSES_ELEMENT_OPTIONS.find((o) => o.category === cat);
      if (first) defaults[cat] = first;
    }
    return defaults;
  });

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const selectedIndustry = useMemo(
    () => industries.find((i) => i.id === selectedId) || industries[0],
    [industries, selectedId]
  );

  const selectedGuides = useMemo(
    () => guides.filter((g) => g.industryId === selectedIndustry?.id),
    [guides, selectedIndustry]
  );

  const selectedGlasses = useMemo(
    () => glasses.find((gl) => gl.industryId === selectedIndustry?.id),
    [glasses, selectedIndustry]
  );

  const wizardGlassesElements = useMemo(
    () => Object.values(selectedElements),
    [selectedElements]
  );
  const wizardTotalCost = useMemo(
    () => wizardGlassesElements.reduce((sum, el) => sum + el.cost, 0),
    [wizardGlassesElements]
  );

  const handleCreateIndustry = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!name.trim()) {
      setErrorMsg("Industry name is required.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/industries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          shortName: name.trim(),
          description:
            description.trim() ||
            `Custom Smart Glasses maintenance workflows and AR HUD diagnostics for ${name.trim()}.`,
          iconName,
          accentColor,
          complianceStandard,
          safetyChecklist: checklistText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          equipmentCategories: categoriesText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          initialGuide: guideTitle.trim()
            ? {
                title: guideTitle.trim(),
                equipmentName: guideEquipment.trim() || `${name.trim()} System`,
                faultCode: guideFaultCode.trim() || "CUST-001",
                keywords: guideKeywords
                  .split(",")
                  .map((k) => k.trim())
                  .filter(Boolean),
                severity: guideSeverity,
                steps: [
                  {
                    stepNumber: 1,
                    title: guideStepTitle.trim() || "Inspect Assembly",
                    instruction:
                      guideStepInstruction.trim() ||
                      "Perform visual & ESP32 camera inspection and verify baseline specs.",
                    warningLevel: guideSeverity,
                    checklistItem: "Primary inspection verified",
                  },
                ],
              }
            : undefined,
          glassesProfile: {
            modelName:
              glassesModelName.trim() || `${name.trim()} SightAR Pro`,
            totalCost: wizardTotalCost,
            elements: wizardGlassesElements,
            displaySpecs: selectedElements["Optics"]?.name,
            computeSpecs: selectedElements["Compute/ESP32"]?.name,
            cameraSpecs: selectedElements["Camera/Thermal"]?.name,
            protectionSpecs: selectedElements["Ruggedization"]?.name,
            audioCommsSpecs: selectedElements["Audio/Comms"]?.name,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to create industry.");
        return;
      }

      if (data.industry) {
        setIndustries((prev) => [...prev, data.industry]);
        setSelectedId(data.industry.id);
      }
      if (data.createdGuide) {
        setGuides((prev) => [data.createdGuide, ...prev]);
      }
      if (data.createdGlasses) {
        setGlasses((prev) => [...prev, data.createdGlasses]);
      }

      setSuccessMsg(`Added "${data.industry.name}" to VisionMaint.`);
      setWizardOpen(false);
      setName("");
      setDescription("");
      setGuideTitle("");
      setGuideStepInstruction("");
      setGlassesModelName("");
      setTimeout(() => setSuccessMsg(null), 5000);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F6F6F4] min-h-screen">
      <div className="max-w-7xl mx-auto px-6 pt-10 pb-16 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-6 border-b border-[#E4E4E7]">
        <div>
          <div className="font-mono text-[10px] tracking-[0.2em] text-[#A1A1AA] uppercase mb-2">02 / Industries</div>
          <h1 className="font-display text-[36px] font-bold tracking-tight text-[#0D0D0F]">
            Industries &amp; Custom Builder
          </h1>
          <p className="text-[13px] text-[#52525B] mt-1">9 field-service verticals + custom industry onboarding.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setWizardOpen(true)}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#0D0D0F] hover:bg-[#1C1C1E] text-white font-semibold text-[12px] tracking-wide transition-colors shadow-lg self-start"
        >
          <Plus className="h-3.5 w-3.5" /> Add Your Industry
        </button>
      </div>

      {successMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-[#15803D] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {successMsg}
        </div>
      )}

      {/* RealWear / Vuzix Vertical Solution Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {industries.map((ind) => {
          const active = selectedIndustry?.id === ind.id;
          const indGuidesCount = guides.filter(
            (g) => g.industryId === ind.id
          ).length;
          const indGlasses = glasses.find((gl) => gl.industryId === ind.id);

          return (
            <button
              key={ind.id}
              type="button"
              onClick={() => setSelectedId(ind.id)}
              className={`text-left rounded-2xl border p-4 transition-colors ${
                active
                  ? "bg-white border-[#1D4E78] ring-1 ring-[#1D4E78]"
                  : "bg-white border-[#E4E4E7] hover:border-[#94A3B8]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="h-9 w-9 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] flex items-center justify-center text-[#0D0D0F]">
                  <IndustryIcon name={ind.iconName} className="h-4 w-4" />
                </div>
                <span
                  className={`font-display text-[10px] font-semibold uppercase tracking-[0.12em] px-2.5 py-0.5 rounded-full border ${
                    ind.isCustom
                      ? "border-orange-200 bg-[#FFF7ED] text-[#EA580C]"
                      : "border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B]"
                  }`}
                >
                  {ind.isCustom ? "Custom" : "Enterprise"}
                </span>
              </div>
              <h3 className="font-display text-sm font-bold text-[#0D0D0F] leading-tight mt-3 truncate">
                {ind.name}
              </h3>
              <p className="text-[12.5px] text-[#52525B] mt-1 truncate">
                {ind.complianceStandard}
              </p>
              <div className="mt-3 pt-2.5 border-t border-[#E4E4E7] flex items-center justify-between text-[11px] font-mono">
                <span className="text-[#71717A]">{indGuidesCount} procedures</span>
                <span className="text-[#0D0D0F] font-semibold">
                  {indGlasses
                    ? `₹${indGlasses.totalCost.toLocaleString("en-IN")}`
                    : "Configured"}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Industry Details */}
      {selectedIndustry && (
        <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E4E4E7] pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-[#0D0D0F]">
                  {selectedIndustry.name}
                </h2>
                <span className="px-2.5 py-0.5 rounded-[4px] border border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-mono text-[#1E40AF] font-semibold">
                  {selectedIndustry.complianceStandard}
                </span>
              </div>
              <p className="text-xs text-[#52525B] mt-1">
                {selectedIndustry.description}
              </p>
            </div>

            <Link
              href={`/?industry=${encodeURIComponent(selectedIndustry.id)}`}
              className="shrink-0 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1C1C1E] text-white text-xs font-semibold"
            >
              Launch in Command Console
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4">
                <h3 className="text-[11px] font-mono uppercase tracking-wider text-[#0D0D0F] font-bold mb-2.5">
                  Mandatory Safety Checklist
                </h3>
                <ul className="space-y-2 text-xs text-[#52525B]">
                  {selectedIndustry.safetyChecklist.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4">
                <h3 className="text-[11px] font-mono uppercase tracking-wider text-[#0D0D0F] font-bold mb-2.5">
                  Equipment Categories
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {selectedIndustry.equipmentCategories.map((cat) => (
                    <span
                      key={cat}
                      className="px-2.5 py-1 rounded-xl bg-white border border-[#E4E4E7] text-xs text-[#52525B]"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0D0D0F]">
                  Domain Repair Procedures ({selectedGuides.length})
                </h3>
                {selectedGlasses && (
                  <Link
                    href="/glasses"
                    className="text-xs font-mono font-semibold text-[#EA580C] hover:underline"
                  >
                    {selectedGlasses.modelName} • ₹
                    {selectedGlasses.totalCost.toLocaleString("en-IN")}
                  </Link>
                )}
              </div>

              {selectedGuides.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#CBD5E1] p-6 text-center text-xs text-[#71717A]">
                  No repair guides yet for this industry. Use the Command Console to project custom instructions.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0] border border-[#E4E4E7] rounded-xl overflow-hidden">
                  {selectedGuides.map((g) => (
                    <div key={g.id} className="p-4 bg-white">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-[#1E40AF] font-semibold">
                          {g.faultCode} • {g.equipmentName}
                        </span>
                        <span className="text-[11px] font-mono text-[#71717A]">
                          {g.steps.length} steps • ~{g.estimatedMinutes} min
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold text-[#0D0D0F] mt-1">
                        {g.title}
                      </h4>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {g.keywords.map((kw) => (
                          <span
                            key={kw}
                            className="px-2 py-0.5 rounded-[4px] bg-[#FAFAFA] border border-[#E4E4E7] text-[10px] font-mono text-[#52525B]"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ADD YOUR INDUSTRY WIZARD MODAL */}
      {wizardOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add Your Industry Builder"
          className="fixed inset-0 z-50 bg-[#0D0D0F]/55 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="w-full max-w-3xl rounded-xl border border-[#E4E4E7] bg-white shadow-xl overflow-hidden my-6">
            <div className="px-5 py-4 border-b border-[#E4E4E7] flex items-center justify-between bg-[#FAFAFA]">
              <div>
                <h2 className="text-base font-bold text-[#0D0D0F]">
                  Add Your Industry Builder
                </h2>
                <p className="text-xs text-[#52525B]">
                  Configure a custom industry, initial repair guide, and Smart Glasses BOM cost profile.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setWizardOpen(false)}
                className="p-1.5 rounded-xl text-[#71717A] hover:text-[#0D0D0F]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleCreateIndustry}
              className="p-5 space-y-5 max-h-[80vh] overflow-y-auto"
            >
              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#DC2626]">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-3">
                <h3 className="text-[11px] font-mono uppercase tracking-wider text-[#1E40AF] font-bold">
                  1. Industry Identity &amp; Compliance
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#52525B] mb-1">
                      Industry Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Solar Microgrid / Marine"
                      className="w-full bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs text-[#0D0D0F] focus:outline-none focus:bg-white focus:border-[#1E40AF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#52525B] mb-1">
                      Safety / Compliance Standard
                    </label>
                    <input
                      type="text"
                      value={complianceStandard}
                      onChange={(e) => setComplianceStandard(e.target.value)}
                      className="w-full bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs text-[#0D0D0F] focus:outline-none focus:bg-white focus:border-[#1E40AF]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#52525B] mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Key maintenance workflows & field equipment..."
                    className="w-full bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs text-[#0D0D0F]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#52525B] mb-1">
                      Icon
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {ICON_CHOICES.map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => setIconName(ic)}
                          className={`p-2 rounded-xl border ${
                            iconName === ic
                              ? "bg-[#0F172A] border-[#0F172A] text-white"
                              : "bg-[#FAFAFA] border-[#E4E4E7] text-[#52525B]"
                          }`}
                        >
                          <IndustryIcon name={ic} className="h-3.5 w-3.5" />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#52525B] mb-1">
                      Marker Accent
                    </label>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {COLOR_CHOICES.map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setAccentColor(col)}
                          className={`h-6 w-6 rounded-xl border-2 ${
                            accentColor === col
                              ? "border-[#0F172A] scale-110"
                              : "border-transparent"
                          }`}
                          style={{ backgroundColor: col }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#52525B] mb-1">
                      Safety Checklist (one per line)
                    </label>
                    <textarea
                      rows={3}
                      value={checklistText}
                      onChange={(e) => setChecklistText(e.target.value)}
                      className="w-full bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs text-[#0D0D0F]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#52525B] mb-1">
                      Equipment Categories (comma separated)
                    </label>
                    <textarea
                      rows={3}
                      value={categoriesText}
                      onChange={(e) => setCategoriesText(e.target.value)}
                      className="w-full bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs text-[#0D0D0F]"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-[#E4E4E7]">
                <h3 className="text-[11px] font-mono uppercase tracking-wider text-[#1E40AF] font-bold">
                  2. Initial Repair Guide (Optional)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={guideTitle}
                    onChange={(e) => setGuideTitle(e.target.value)}
                    placeholder="Guide Title (e.g. Inverter IGBT Fault)"
                    className="sm:col-span-2 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs text-[#0D0D0F]"
                  />
                  <input
                    type="text"
                    value={guideFaultCode}
                    onChange={(e) => setGuideFaultCode(e.target.value)}
                    placeholder="Fault Code (SOL-INV-01)"
                    className="bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs font-mono text-[#0D0D0F]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={guideEquipment}
                    onChange={(e) => setGuideEquipment(e.target.value)}
                    placeholder="Equipment Name"
                    className="bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs text-[#0D0D0F]"
                  />
                  <input
                    type="text"
                    value={guideKeywords}
                    onChange={(e) => setGuideKeywords(e.target.value)}
                    placeholder="Search Keywords (comma sep)"
                    className="bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs text-[#0D0D0F]"
                  />
                  <select
                    value={guideSeverity}
                    onChange={(e) =>
                      setGuideSeverity(e.target.value as WarningLevel)
                    }
                    className="bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs font-mono text-[#0D0D0F]"
                  >
                    <option value="INFO">INFO</option>
                    <option value="CAUTION">CAUTION</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={guideStepTitle}
                    onChange={(e) => setGuideStepTitle(e.target.value)}
                    placeholder="Step 1 Title"
                    className="bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs text-[#0D0D0F]"
                  />
                  <input
                    type="text"
                    value={guideStepInstruction}
                    onChange={(e) => setGuideStepInstruction(e.target.value)}
                    placeholder="Step 1 Instruction for Smart Glasses display"
                    className="sm:col-span-2 bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs text-[#0D0D0F]"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-[#E4E4E7]">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-mono uppercase tracking-wider text-[#1E40AF] font-bold">
                    3. Smart Glasses &amp; Element Cost Profile
                  </h3>
                  <span className="text-xs font-mono font-bold text-[#EA580C]">
                    Estimated Cost: ₹{wizardTotalCost.toLocaleString("en-IN")}
                  </span>
                </div>

                <input
                  type="text"
                  value={glassesModelName}
                  onChange={(e) => setGlassesModelName(e.target.value)}
                  placeholder="Custom Smart Glasses Model Name (e.g. SolarLens AR-X1)"
                  className="w-full bg-[#FAFAFA] border border-[#E4E4E7] rounded-xl px-3 py-2 text-xs text-[#0D0D0F]"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ELEMENT_CATEGORIES.map((cat) => {
                    const opts = GLASSES_ELEMENT_OPTIONS.filter(
                      (o) => o.category === cat
                    );
                    const chosen = selectedElements[cat];
                    return (
                      <div
                        key={cat}
                        className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-2.5"
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono text-[#52525B] mb-1">
                          <span>{cat}</span>
                          <span className="text-[#0D0D0F] font-bold">
                            ₹{(chosen?.cost || 0).toLocaleString("en-IN")}
                          </span>
                        </div>
                        <select
                          value={chosen?.name || ""}
                          onChange={(e) => {
                            const found = opts.find(
                              (o) => o.name === e.target.value
                            );
                            if (found) {
                              setSelectedElements((prev) => ({
                                ...prev,
                                [cat]: found,
                              }));
                            }
                          }}
                          className="w-full bg-white border border-[#E4E4E7] rounded-xl px-2 py-1.5 text-xs text-[#0D0D0F]"
                        >
                          {opts.map((o) => (
                            <option key={o.name} value={o.name}>
                              {o.name} (₹{o.cost.toLocaleString("en-IN")})
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E4E4E7]">
                <button
                  type="button"
                  onClick={() => setWizardOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E4E4E7] text-xs text-[#52525B] hover:text-[#0D0D0F]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-xs"
                >
                  {submitting
                    ? "Creating Industry..."
                    : "Create Industry & Save Profile"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
