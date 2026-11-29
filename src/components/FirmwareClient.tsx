"use client";

import { useState } from "react";
import { Check, Copy, Send } from "lucide-react";

interface Props {
  inoSource: string;
}

export function FirmwareClient({ inoSource }: Props) {
  const [copied, setCopied] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(inoSource);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendTestPacket = async () => {
    const res = await fetch("/api/hud/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "push",
        step: 1,
        totalSteps: 1,
        title: "ESP32 Hardware Sync Test",
        instruction:
          "OLED/Waveguide link verified. VisionMaint WebSocket & MJPEG pipeline active.",
        warningLevel: "INFO",
        specs: "WS /hud OK | Port 81 Ready",
        arMarker: "SYS: TEST_PACKET",
        source: "custom",
      }),
    });
    const data = await res.json();
    setTestResult(
      res.ok
        ? `Dispatched HUD packet ID ${data.state?.currentPayload?.id} to all WS clients.`
        : "Failed to dispatch packet."
    );
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1600px] mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#D8E1EC]">
        <div>
          <div className="eyebrow text-[#1D4E78]">
            ESP32 COMPANION — VISION &amp; OLED
          </div>
          <h1 className="font-display text-2xl font-bold uppercase text-[#0F172A] tracking-tight leading-tight mt-1">
            ESP32 Setup &amp; Firmware Bridge
          </h1>
          <p className="text-[13px] leading-relaxed text-[#475569] mt-1">
            ESP32-CAM MJPEG streaming + SSD1306 WebSocket HUD sketch.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSendTestPacket}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#0B0D10] hover:bg-[#1E293B] text-white font-semibold text-xs self-start"
        >
          <Send className="h-3.5 w-3.5" /> Send Test HUD Packet
        </button>
      </div>

      {testResult && (
        <div className="rounded-[6px] border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-mono text-[#15803D]">
          {testResult}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-[6px] border border-[#E2E8F0] bg-white p-4 space-y-1.5">
          <div className="text-xs font-bold text-[#0F172A]">
            1. Live MJPEG Stream
          </div>
          <ul className="text-xs text-[#475569] space-y-1 font-mono">
            <li>• Endpoint: http://&lt;ESP32-IP&gt;:81/stream</li>
            <li>• CORS header enabled</li>
          </ul>
        </div>
        <div className="rounded-[6px] border border-[#E2E8F0] bg-white p-4 space-y-1.5">
          <div className="text-xs font-bold text-[#0F172A]">
            2. WebSocket HUD Link
          </div>
          <ul className="text-xs text-[#475569] space-y-1 font-mono">
            <li>• Socket: ws://&lt;host&gt;:3000/hud</li>
            <li>• Renders JSON to OLED prism</li>
          </ul>
        </div>
        <div className="rounded-[6px] border border-[#E2E8F0] bg-white p-4 space-y-1.5">
          <div className="text-xs font-bold text-[#0F172A]">
            3. I2C OLED Pinout
          </div>
          <ul className="text-xs text-[#475569] space-y-1 font-mono">
            <li>• SDA: GPIO 14 • SCL: GPIO 15</li>
            <li>• Telemetry heartbeat: 5s</li>
          </ul>
        </div>
      </div>

      {/* Studio Dark Code Viewer */}
      <div className="rounded-[6px] border border-[#1E2430] bg-[#0B0D10] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1E2430] bg-[#12151B] flex items-center justify-between">
          <span className="text-xs font-mono text-white font-medium">
            firmware/esp32_smart_glasses/esp32_smart_glasses.ino
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border border-[#262B36] bg-[#0B0D10] hover:bg-[#1E2430] text-xs text-white"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#4ADE80]" /> Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Copy Sketch
              </>
            )}
          </button>
        </div>
        <pre className="p-4 text-[11px] font-mono bg-[#0B0D10] text-[#E2E8F0] overflow-x-auto max-h-[560px]">
          {inoSource}
        </pre>
      </div>
    </div>
  );
}
