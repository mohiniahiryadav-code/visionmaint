import { NextResponse } from "next/server";
import { createSmartGlasses, listSmartGlasses } from "@/lib/db";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const industryId = searchParams.get("industryId") || undefined;
  const glasses = listSmartGlasses(industryId === "all" ? undefined : industryId);
  return NextResponse.json({ glasses });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.modelName || !body?.industryId) {
      return NextResponse.json(
        { error: "modelName and industryId are required" },
        { status: 400 }
      );
    }

    const elements = Array.isArray(body.elements) ? body.elements : [];
    const totalCost =
      elements.length > 0
        ? elements.reduce((sum: number, el: { cost?: number }) => sum + Number(el.cost || 0), 0)
        : Math.min(15000, Number(body.totalCost || 9500));

    const model = createSmartGlasses({
      industryId: String(body.industryId),
      industryName: String(body.industryName || "Custom Industry"),
      modelName: String(body.modelName),
      tagline: String(body.tagline || "Custom Configured AR Maintenance Glasses"),
      tier: "Custom",
      totalCost,
      weightGrams: Number(body.weightGrams || 76),
      batteryHours: Number(body.batteryHours || 7),
      ipRating: String(body.ipRating || "IP65"),
      displaySpecs: String(body.displaySpecs || "1080p Binocular Waveguide"),
      cameraSpecs: String(body.cameraSpecs || "ESP32-CAM + Macro Inspection"),
      computeSpecs: String(body.computeSpecs || "ESP32-S3 Vision Core"),
      audioCommsSpecs: String(body.audioCommsSpecs || "ENC Mic + Wi-Fi 6"),
      protectionSpecs: String(body.protectionSpecs || "Industrial Safety Frame"),
      certifications: Array.isArray(body.certifications) ? body.certifications : ["IP65"],
      elements,
      recommendedUseCase: String(
        body.recommendedUseCase || "Custom smart glasses configuration for field inspection."
      ),
      isCustom: true,
    });

    return NextResponse.json({ model }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save glasses model" },
      { status: 500 }
    );
  }
}
