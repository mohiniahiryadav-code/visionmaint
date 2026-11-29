import { NextResponse } from "next/server";
import { getHudHub } from "@/lib/hud-hub";

export const dynamic = "force-dynamic";

export async function GET() {
  const hub = getHudHub();
  return NextResponse.json({
    ok: true,
    state: hub.state,
  });
}
