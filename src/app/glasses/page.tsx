import { listIndustries, listSmartGlasses } from "@/lib/db";
import { GlassesCatalogClient } from "@/components/GlassesCatalogClient";

export const dynamic = "force-dynamic";

export default function GlassesPage() {
  const glasses = listSmartGlasses();
  const industries = listIndustries();

  return (
    <GlassesCatalogClient initialGlasses={glasses} industries={industries} />
  );
}
