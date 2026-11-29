import { NextResponse } from "next/server";
import { createRepairGuide, listRepairGuides } from "@/lib/db";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const industryId = searchParams.get("industryId") || undefined;
  const q = searchParams.get("q") || undefined;
  const guides = listRepairGuides(industryId === "all" ? undefined : industryId, q);
  return NextResponse.json({ guides });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.industryId || !body?.title) {
      return NextResponse.json(
        { error: "industryId and title are required" },
        { status: 400 }
      );
    }
    const guide = createRepairGuide({
      industryId: String(body.industryId),
      title: String(body.title),
      equipmentName: String(body.equipmentName || "General Equipment"),
      faultCode: String(body.faultCode || "CUSTOM-FAULT"),
      keywords: Array.isArray(body.keywords) ? body.keywords : [],
      severity: body.severity || "CAUTION",
      estimatedMinutes: Number(body.estimatedMinutes || 20),
      toolsRequired: Array.isArray(body.toolsRequired) ? body.toolsRequired : [],
      safetyWarnings: Array.isArray(body.safetyWarnings) ? body.safetyWarnings : [],
      steps: Array.isArray(body.steps) ? body.steps : [],
    });
    return NextResponse.json({ guide }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create repair guide" },
      { status: 500 }
    );
  }
}
