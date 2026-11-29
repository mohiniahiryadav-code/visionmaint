import {
  listIndustries,
  listMaintenanceRecords,
  listSmartGlasses,
} from "@/lib/db";
import { RecordsClient } from "@/components/RecordsClient";

export const dynamic = "force-dynamic";

export default function RecordsPage() {
  const records = listMaintenanceRecords();
  const industries = listIndustries();
  const glasses = listSmartGlasses();

  return (
    <RecordsClient
      initialRecords={records}
      industries={industries}
      glasses={glasses}
    />
  );
}
