import { NextResponse } from "next/server";
import {
  clearHudDisplay,
  pushHudInstruction,
  updateHudDisplaySettings,
} from "@/lib/hud-hub";
import type { WarningLevel } from "@/types";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = String(body?.action || "push");

    if (action === "clear") {
      const state = clearHudDisplay();
      return NextResponse.json({ ok: true, state });
    }

    if (action === "settings") {
      const state = updateHudDisplaySettings({
        active: typeof body.active === "boolean" ? body.active : undefined,
        highlightedWarning:
          typeof body.highlightedWarning === "boolean"
            ? body.highlightedWarning
            : undefined,
        overlayOpacity:
          typeof body.overlayOpacity === "number" ? body.overlayOpacity : undefined,
        nightThermalFilter: body.nightThermalFilter,
        telemetry: body.telemetry,
      });
      return NextResponse.json({ ok: true, state });
    }

    if (!body?.instruction && !body?.title) {
      return NextResponse.json(
        { error: "instruction or title is required to push to Smart Glasses HUD" },
        { status: 400 }
      );
    }

    const state = pushHudInstruction({
      step: Number(body.step || 1),
      totalSteps: Number(body.totalSteps || 1),
      title: String(body.title || "Direct Technician Instruction"),
      instruction: String(body.instruction || body.title),
      warningLevel: (body.warningLevel as WarningLevel) || "INFO",
      specs: body.specs ? String(body.specs) : undefined,
      arMarker: body.arMarker ? String(body.arMarker) : undefined,
      industryId: body.industryId ? String(body.industryId) : undefined,
      industryName: body.industryName ? String(body.industryName) : undefined,
      source: body.source === "guide" ? "guide" : "custom",
    });

    return NextResponse.json({ ok: true, state });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to push to HUD" },
      { status: 500 }
    );
  }
}
