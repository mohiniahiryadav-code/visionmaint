import { NextResponse } from "next/server";
import { createMaintenanceRecord, listMaintenanceRecords } from "@/lib/db";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const industryId = searchParams.get("industryId") || undefined;
  const status = searchParams.get("status") || undefined;
  const query = searchParams.get("q") || undefined;

  const records = listMaintenanceRecords({ industryId, status, query });
  return NextResponse.json({ records });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.industryId || !body?.equipmentName || !body?.technicianName) {
      return NextResponse.json(
        { error: "industryId, equipmentName, and technicianName are required" },
        { status: 400 }
      );
    }

    const record = createMaintenanceRecord({
      industryId: String(body.industryId),
      industryName: String(body.industryName || "General"),
      assetId: String(body.assetId || `ASSET-${Date.now().toString().slice(-4)}`),
      equipmentName: String(body.equipmentName),
      problemSearched: String(body.problemSearched || "Direct HUD Maintenance"),
      repairGuideId: body.repairGuideId ? String(body.repairGuideId) : null,
      technicianName: String(body.technicianName),
      glassesModel: String(body.glassesModel || "GlassOps AR Headset"),
      status: body.status || "Completed",
      durationMinutes: Number(body.durationMinutes || 15),
      instructionsSent: Array.isArray(body.instructionsSent) ? body.instructionsSent : [],
      checklistResults: Array.isArray(body.checklistResults) ? body.checklistResults : [],
      snapshots: Array.isArray(body.snapshots) ? body.snapshots : [],
      notes: String(body.notes || ""),
    });

    return NextResponse.json({ record }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create maintenance record" },
      { status: 500 }
    );
  }
}
