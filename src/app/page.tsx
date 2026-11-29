import {
  listIndustries,
  listRepairGuides,
  listSmartGlasses,
} from "@/lib/db";
import { getHudHub } from "@/lib/hud-hub";
import { CommandCenterClient } from "@/components/CommandCenterClient";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ industry?: string }>;
}) {
  const sp = await searchParams;
  const industries = listIndustries();
  const guides = listRepairGuides();
  const glasses = listSmartGlasses();
  const hudState = getHudHub().state;

  return (
    <CommandCenterClient
      initialIndustries={industries}
      initialGuides={guides}
      initialGlasses={glasses}
      initialHudState={hudState}
      initialIndustryFilter={sp?.industry || "all"}
    />
  );
}
