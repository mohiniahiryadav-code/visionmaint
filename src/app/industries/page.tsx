import {
  listIndustries,
  listRepairGuides,
  listSmartGlasses,
} from "@/lib/db";
import { IndustriesClient } from "@/components/IndustriesClient";

export const dynamic = "force-dynamic";

export default async function IndustriesPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const sp = await searchParams;
  const industries = listIndustries();
  const guides = listRepairGuides();
  const glasses = listSmartGlasses();

  return (
    <IndustriesClient
      initialIndustries={industries}
      initialGuides={guides}
      initialGlasses={glasses}
      defaultOpenWizard={sp?.new === "1"}
    />
  );
}
