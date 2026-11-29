import fs from "node:fs";
import path from "node:path";
import { FirmwareClient } from "@/components/FirmwareClient";

export const dynamic = "force-dynamic";

export default function FirmwarePage() {
  const sketchPath = path.join(
    process.cwd(),
    "firmware",
    "esp32_smart_glasses",
    "esp32_smart_glasses.ino"
  );
  const inoSource = fs.existsSync(sketchPath)
    ? fs.readFileSync(sketchPath, "utf8")
    : "// Sketch file not found";

  return <FirmwareClient inoSource={inoSource} />;
}
