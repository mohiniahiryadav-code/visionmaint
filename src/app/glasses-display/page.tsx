import { getHudHub } from "@/lib/hud-hub";
import { GlassesDisplayClient } from "@/components/GlassesDisplayClient";

export const dynamic = "force-dynamic";

export default function GlassesDisplayPage() {
  const initialState = getHudHub().state;
  return <GlassesDisplayClient initialState={initialState} />;
}
