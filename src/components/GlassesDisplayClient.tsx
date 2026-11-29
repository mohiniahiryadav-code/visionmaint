"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Maximize2, Minimize2, Radio, Trash2 } from "lucide-react";
import type { HudLiveState } from "@/types";

interface Props {
  initialState: HudLiveState;
}

export function GlassesDisplayClient({ initialState }: Props) {
  const [hudState, setHudState] = useState<HudLiveState>(initialState);
  const [fullscreen, setFullscreen] = useState(false);

  // Sync via BroadcastChannel (instant same-browser sync), SSE, and REST polling fallback (/api/display/state)
  useEffect(() => {
    let active = true;

    // 1. Check localStorage snapshot on mount for instant cross-tab state
    try {
      const saved = localStorage.getItem("visionmaint_hud_state");
      if (saved) {
        const parsed = JSON.parse(saved) as HudLiveState;
        if (parsed && typeof parsed.active === "boolean") {
          setHudState(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }

    // 2. BroadcastChannel listener
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel("visionmaint-hud");
      bc.onmessage = (ev) => {
        if (active && ev.data) {
          setHudState(ev.data as HudLiveState);
        }
      };
    } catch {
      // BroadcastChannel unsupported
    }

    // 3. SSE stream
    let es: EventSource | null = null;
    try {
      es = new EventSource("/api/hud/stream");
      es.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data) as HudLiveState;
          if (active) setHudState(parsed);
        } catch {
          // ignore
        }
      };
    } catch {
      // ignore
    }

    // 4. REST Polling fallback (1.5s) for serverless / cloud hosts
    const poll = setInterval(() => {
      fetch("/api/display/state", { cache: "no-store" })
        .then((r) => r.json())
        .then((data) => {
          if (active && data?.state) {
            setHudState((prev) => {
              const prevTs = prev.currentPayload?.timestamp || "";
              const nextTs = data.state.currentPayload?.timestamp || "";
              if (
                nextTs !== prevTs ||
                data.state.active !== prev.active ||
                data.state.highlightedWarning !== prev.highlightedWarning
              ) {
                return data.state;
              }
              return prev;
            });
          }
        })
        .catch(() => {});
    }, 1500);

    return () => {
      active = false;
      clearInterval(poll);
      if (es) es.close();
      if (bc) bc.close();
    };
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      setFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setFullscreen(false);
    }
  };

  const handleClear = async () => {
    const res = await fetch("/api/display/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "clear" }),
    });
    const data = await res.json();
    if (data?.state) {
      setHudState(data.state);
      try {
        localStorage.setItem("visionmaint_hud_state", JSON.stringify(data.state));
        const bc = new BroadcastChannel("visionmaint-hud");
        bc.postMessage(data.state);
        bc.close();
      } catch {
        // ignore
      }
    }
  };

  const payload = hudState.currentPayload;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#0B0D10] text-white p-4 sm:p-8 flex flex-col justify-between">
      <div className="max-w-5xl w-full mx-auto space-y-6 flex-1 flex flex-col justify-center">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="eyebrow text-[#7DD3FC]">
              SMART GLASSES OPTICAL DISPLAY — RECEIVER
            </div>
            <h1 className="font-display text-2xl font-bold uppercase tracking-tight text-white mt-1">
              Live AR HUD &amp; 0.96&quot; OLED Mirror
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#262B36] bg-[#12151B] text-[11px] font-mono text-[#4ADE80]">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              AUTO-SYNC ACTIVE
            </span>
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#262B36] bg-[#12151B] hover:bg-[#1E2430] text-xs font-medium text-white"
            >
              {fullscreen ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" /> Exit Fullscreen
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" /> Fullscreen
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#262B36] bg-[#12151B] hover:bg-[#1E2430] text-xs font-medium text-[#CBD5E1]"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </button>
            <Link
              href="/"
              className="px-3.5 py-1.5 rounded-full bg-white text-[#0F172A] text-xs font-semibold hover:bg-[#E2E8F0]"
            >
              Command Console
            </Link>
          </div>
        </div>

        {/* Large Waveguide / OLED Display Frame */}
        <div
          className={`rounded-2xl border bg-[#050608] p-6 sm:p-10 font-mono transition-all min-h-[320px] flex flex-col justify-between ${
            hudState.highlightedWarning || payload?.warningLevel === "CRITICAL"
              ? "border-[#DC2626] ring-2 ring-[#DC2626]/50"
              : payload?.warningLevel === "CAUTION"
              ? "border-[#F59E0B]"
              : "border-[#262B36]"
          }`}
        >
          {hudState.active && payload ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white text-[#050608] px-3.5 py-1.5 rounded-[4px] text-xs sm:text-sm font-bold">
                <span>
                  STEP {payload.step}/{payload.totalSteps} • {payload.warningLevel}
                </span>
                <span className="uppercase">
                  {payload.industryName || "VISIONMAINT HUD"}
                </span>
              </div>

              <div className="py-6 space-y-3">
                <div className="font-display text-xl sm:text-3xl font-bold text-white leading-tight border-b border-white/15 pb-3">
                  {payload.title}
                </div>
                <p className="font-sans text-base sm:text-xl text-[#E2E8F0] leading-relaxed">
                  {payload.instruction}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-3 text-xs sm:text-sm text-[#FDBA74]">
                <span>
                  {payload.specs ? `SPEC: ${payload.specs}` : "SPEC: NOMINAL"}
                </span>
                <span>{payload.arMarker || "TARGET LOCKED"}</span>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-2 py-12">
              <div className="text-sm font-mono text-[#94A3B8]">
                [ SMART GLASSES HUD STANDBY ]
              </div>
              <p className="font-sans text-xs text-[#64748B] max-w-md">
                Push any repair instruction from the Command Console and it will appear here in real time.
              </p>
            </div>
          )}
        </div>

        {/* Hardware Sync Footer */}
        <div className="rounded-2xl border border-[#1E2430] bg-[#12151B] px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-[#94A3B8]">
          <span>
            REST SYNC: <strong className="text-white">/api/display/state</strong>
          </span>
          <span>
            PUSH API: <strong className="text-white">POST /api/display/push</strong>
          </span>
          <span suppressHydrationWarning>
            LAST HEARTBEAT:{" "}
            {new Date(hudState.telemetry.lastHeartbeat).toISOString().slice(11, 19)}{" "}
            UTC
          </span>
        </div>
      </div>
    </div>
  );
}
