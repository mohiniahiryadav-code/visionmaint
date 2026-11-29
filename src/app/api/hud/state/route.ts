import { NextResponse } from "next/server";
import { getHudHub } from "@/lib/hud-hub";

export async function GET() {
  const hub = getHudHub();
  return NextResponse.json({ state: hub.state });
}
