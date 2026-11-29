import type { WebSocket } from "ws";
import type { Esp32Telemetry, HudLiveState, HudPushEntry } from "@/types";

type SseListener = (state: HudLiveState) => void;

interface HubStore {
  state: HudLiveState;
  wsClients: Set<WebSocket>;
  sseListeners: Set<SseListener>;
}

declare global {
  // eslint-disable-next-line no-var
  var __glassopsHudHub: HubStore | undefined;
}

function createInitialState(): HudLiveState {
  return {
    active: true,
    currentPayload: {
      id: "hud-init-01",
      step: 1,
      totalSteps: 4,
      title: "Ready — GlassOps AR HUD Standby",
      instruction:
        "Search a repair fault or enter a direct instruction in the console to project onto Smart Glasses display.",
      warningLevel: "INFO",
      specs: "ESP32 Link Ready | 1080p Waveguide Sync",
      arMarker: "SYS: STANDBY_RETICLE",
      industryId: "ind-medical",
      industryName: "Medical",
      source: "system",
      timestamp: new Date().toISOString(),
    },
    highlightedWarning: false,
    overlayOpacity: 0.9,
    nightThermalFilter: "none",
    recentPushes: [],
    telemetry: {
      connected: true,
      mode: "simulator",
      streamUrl: "http://192.168.1.50:81/stream",
      fps: 28,
      latencyMs: 34,
      rssiDbm: -52,
      batteryPct: 86,
      deviceTempC: 37.4,
      connectedHudClients: 0,
      lastHeartbeat: new Date().toISOString(),
    },
  };
}

export function getHudHub(): HubStore {
  if (!globalThis.__glassopsHudHub) {
    globalThis.__glassopsHudHub = {
      state: createInitialState(),
      wsClients: new Set(),
      sseListeners: new Set(),
    };
  }
  return globalThis.__glassopsHudHub;
}

export function broadcastHudState() {
  const hub = getHudHub();
  hub.state.telemetry.connectedHudClients = hub.wsClients.size;
  hub.state.telemetry.lastHeartbeat = new Date().toISOString();

  const wirePayload = JSON.stringify({
    type: "HUD_STATE",
    payload: hub.state.currentPayload,
    active: hub.state.active,
    highlightedWarning: hub.state.highlightedWarning,
    telemetry: hub.state.telemetry,
  });

  for (const ws of hub.wsClients) {
    if (ws.readyState === 1) {
      ws.send(wirePayload);
    }
  }

  for (const listener of hub.sseListeners) {
    try {
      listener(hub.state);
    } catch {
      // ignore disconnected listeners
    }
  }
}

export function pushHudInstruction(
  entry: Omit<HudPushEntry, "id" | "timestamp">
): HudLiveState {
  const hub = getHudHub();
  const fullEntry: HudPushEntry = {
    ...entry,
    id: `hud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };

  hub.state.active = true;
  hub.state.currentPayload = fullEntry;
  hub.state.highlightedWarning = entry.warningLevel === "CRITICAL";
  hub.state.recentPushes = [fullEntry, ...hub.state.recentPushes].slice(0, 25);

  broadcastHudState();
  return hub.state;
}

export function updateHudDisplaySettings(patch: {
  active?: boolean;
  highlightedWarning?: boolean;
  overlayOpacity?: number;
  nightThermalFilter?: "none" | "night" | "thermal";
  telemetry?: Partial<Esp32Telemetry>;
}): HudLiveState {
  const hub = getHudHub();
  if (typeof patch.active === "boolean") hub.state.active = patch.active;
  if (typeof patch.highlightedWarning === "boolean") {
    hub.state.highlightedWarning = patch.highlightedWarning;
  }
  if (typeof patch.overlayOpacity === "number") {
    hub.state.overlayOpacity = Math.max(0.2, Math.min(1, patch.overlayOpacity));
  }
  if (patch.nightThermalFilter) {
    hub.state.nightThermalFilter = patch.nightThermalFilter;
  }
  if (patch.telemetry) {
    hub.state.telemetry = {
      ...hub.state.telemetry,
      ...patch.telemetry,
      lastHeartbeat: new Date().toISOString(),
    };
  }
  broadcastHudState();
  return hub.state;
}

export function clearHudDisplay(): HudLiveState {
  const hub = getHudHub();
  hub.state.active = false;
  hub.state.highlightedWarning = false;
  hub.state.currentPayload = null;
  broadcastHudState();
  return hub.state;
}
