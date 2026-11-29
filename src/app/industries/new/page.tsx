import {
  listIndustries,
  listRepairGuides,
  listSmartGlasses,
} from "@/lib/db";
import { IndustriesClient } from "@/components/IndustriesClient";

export const dynamic = "force-dynamic";

export default function NewIndustryPage() {
  const industries = listIndustries();
  const guides = listRepairGuides();
  const glasses = listSmartGlasses();

  return (
    <IndustriesClient
      initialIndustries={industries}
      initialGuides={guides}
      initialGlasses={glasses}
      defaultOpenWizard={true}
    />
  );
}
