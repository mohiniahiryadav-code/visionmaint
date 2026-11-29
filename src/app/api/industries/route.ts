import { NextResponse } from "next/server";
import {
  createIndustry,
  createRepairGuide,
  createSmartGlasses,
  listIndustries,
} from "@/lib/db";
import type { GlassesCostElement, RepairStep, WarningLevel } from "@/types";

export async function GET() {
  const industries = listIndustries();
  return NextResponse.json({ industries });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.name || !String(body.name).trim()) {
      return NextResponse.json({ error: "Industry name is required" }, { status: 400 });
    }

    const industry = createIndustry({
      slug: String(body.slug || ""),
      name: String(body.name).trim(),
      shortName: String(body.shortName || body.name).trim(),
      description: String(
        body.description ||
          "Custom industry maintenance workflows and Smart Glasses AR HUD diagnostics."
      ).trim(),
      iconName: String(body.iconName || "Cpu"),
      accentColor: String(body.accentColor || "#22d3ee"),
      complianceStandard: String(body.complianceStandard || "ISO / OSHA Custom"),
      safetyChecklist: Array.isArray(body.safetyChecklist)
        ? body.safetyChecklist.map(String).filter(Boolean)
        : ["Verify LOTO isolation & PPE before servicing"],
      equipmentCategories: Array.isArray(body.equipmentCategories)
        ? body.equipmentCategories.map(String).filter(Boolean)
        : ["Primary Industrial Equipment"],
      isCustom: true,
    });

    let createdGuide = null;
    if (body.initialGuide && body.initialGuide.title) {
      const steps: RepairStep[] = Array.isArray(body.initialGuide.steps)
        ? body.initialGuide.steps.map((s: Partial<RepairStep>, idx: number) => ({
            stepNumber: idx + 1,
            title: String(s.title || `Step ${idx + 1}`),
            instruction: String(s.instruction || ""),
            warningLevel: (s.warningLevel as WarningLevel) || "INFO",
            specs: s.specs ? String(s.specs) : undefined,
            arMarker: s.arMarker ? String(s.arMarker) : undefined,
            checklistItem: s.checklistItem ? String(s.checklistItem) : undefined,
          }))
        : [
            {
              stepNumber: 1,
              title: "Initial Inspection",
              instruction: String(
                body.initialGuide.instruction || "Inspect primary assembly and verify safety lock."
              ),
              warningLevel: "CAUTION",
            },
          ];

      createdGuide = createRepairGuide({
        industryId: industry.id,
        title: String(body.initialGuide.title),
        equipmentName: String(body.initialGuide.equipmentName || `${industry.shortName} Unit`),
        faultCode: String(body.initialGuide.faultCode || "CUSTOM-001"),
        keywords: Array.isArray(body.initialGuide.keywords)
          ? body.initialGuide.keywords.map(String)
          : String(body.initialGuide.keywords || industry.name)
              .split(",")
              .map((k) => k.trim())
              .filter(Boolean),
        severity: (body.initialGuide.severity as WarningLevel) || "CAUTION",
        estimatedMinutes: Number(body.initialGuide.estimatedMinutes || 20),
        toolsRequired: Array.isArray(body.initialGuide.toolsRequired)
          ? body.initialGuide.toolsRequired.map(String)
          : ["Smart Glasses HUD", "Standard Diagnostic Multimeter"],
        safetyWarnings: Array.isArray(body.initialGuide.safetyWarnings)
          ? body.initialGuide.safetyWarnings.map(String)
          : [`Follow ${industry.complianceStandard} safety protocol.`],
        steps,
      });
    }

    let createdGlasses = null;
    if (body.glassesProfile && body.glassesProfile.modelName) {
      const elements: GlassesCostElement[] = Array.isArray(body.glassesProfile.elements)
        ? body.glassesProfile.elements
        : [];
      const totalCost =
        elements.length > 0
          ? elements.reduce((acc, el) => acc + Number(el.cost || 0), 0)
          : Math.min(15000, Number(body.glassesProfile.totalCost || 11500));

      createdGlasses = createSmartGlasses({
        industryId: industry.id,
        industryName: industry.name,
        modelName: String(body.glassesProfile.modelName),
        tagline: String(
          body.glassesProfile.tagline || `Custom AR HUD Headset configured for ${industry.name}`
        ),
        tier: "Custom",
        totalCost,
        weightGrams: Number(body.glassesProfile.weightGrams || 78),
        batteryHours: Number(body.glassesProfile.batteryHours || 7),
        ipRating: String(body.glassesProfile.ipRating || "IP65"),
        displaySpecs: String(
          body.glassesProfile.displaySpecs || "1080p Binocular Waveguide (1,500 nits)"
        ),
        cameraSpecs: String(
          body.glassesProfile.cameraSpecs || "8MP ESP32-CAM AF + Macro LED"
        ),
        computeSpecs: String(
          body.glassesProfile.computeSpecs || "ESP32-S3 Vision Core + Edge Co-Processor"
        ),
        audioCommsSpecs: String(
          body.glassesProfile.audioCommsSpecs || "ENC Dual-Mic + Wi-Fi 6 / BLE 5.3"
        ),
        protectionSpecs: String(
          body.glassesProfile.protectionSpecs || `${industry.complianceStandard} Compliant Frame`
        ),
        certifications: [industry.complianceStandard, body.glassesProfile.ipRating || "IP65"],
        elements,
        recommendedUseCase: `Tailored field maintenance & live ESP32 HUD projection for ${industry.name}.`,
        isCustom: true,
      });
    }

    return NextResponse.json(
      { industry, createdGuide, createdGlasses },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create industry" },
      { status: 500 }
    );
  }
}
