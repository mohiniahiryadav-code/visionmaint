export type WarningLevel = "INFO" | "CAUTION" | "CRITICAL";

export type RecordStatus = "Completed" | "In Progress" | "Needs Escalation";

export interface RepairStep {
  stepNumber: number;
  title: string;
  instruction: string;
  warningLevel: WarningLevel;
  specs?: string;
  arMarker?: string;
  checklistItem?: string;
}

export interface Industry {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  description: string;
  iconName: string;
  accentColor: string;
  complianceStandard: string;
  safetyChecklist: string[];
  equipmentCategories: string[];
  isCustom: boolean;
  createdAt: string;
}

export interface RepairGuide {
  id: string;
  industryId: string;
  title: string;
  equipmentName: string;
  faultCode: string;
  keywords: string[];
  severity: WarningLevel;
  estimatedMinutes: number;
  toolsRequired: string[];
  safetyWarnings: string[];
  steps: RepairStep[];
  createdAt: string;
}

export interface GlassesCostElement {
  category:
    | "Optics"
    | "Compute/ESP32"
    | "Camera/Thermal"
    | "Ruggedization"
    | "Audio/Comms"
    | "Battery"
    | "HUD Software";
  name: string;
  spec: string;
  cost: number;
}

export interface SmartGlassesModel {
  id: string;
  industryId: string;
  industryName: string;
  modelName: string;
  tagline: string;
  tier: "Standard" | "Industrial" | "Enterprise" | "Custom";
  totalCost: number;
  weightGrams: number;
  batteryHours: number;
  ipRating: string;
  displaySpecs: string;
  cameraSpecs: string;
  computeSpecs: string;
  audioCommsSpecs: string;
  protectionSpecs: string;
  certifications: string[];
  elements: GlassesCostElement[];
  recommendedUseCase: string;
  isCustom: boolean;
  createdAt: string;
}

export interface HudPushEntry {
  id: string;
  step: number;
  totalSteps: number;
  title: string;
  instruction: string;
  warningLevel: WarningLevel;
  specs?: string;
  arMarker?: string;
  industryId?: string;
  industryName?: string;
  source: "guide" | "custom" | "system";
  timestamp: string;
}

export interface MaintenanceSnapshot {
  id: string;
  dataUrl: string;
  caption: string;
  withHudOverlay: boolean;
  capturedAt: string;
}

export interface ChecklistResult {
  item: string;
  passed: boolean;
  timestamp: string;
}

export interface MaintenanceRecord {
  id: string;
  recordCode: string;
  industryId: string;
  industryName: string;
  assetId: string;
  equipmentName: string;
  problemSearched: string;
  repairGuideId?: string | null;
  technicianName: string;
  glassesModel: string;
  status: RecordStatus;
  durationMinutes: number;
  instructionsSent: HudPushEntry[];
  checklistResults: ChecklistResult[];
  snapshots: MaintenanceSnapshot[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Esp32Telemetry {
  connected: boolean;
  mode: "simulator" | "esp32";
  streamUrl: string;
  fps: number;
  latencyMs: number;
  rssiDbm: number;
  batteryPct: number;
  deviceTempC: number;
  connectedHudClients: number;
  lastHeartbeat: string;
}

export interface HudLiveState {
  active: boolean;
  currentPayload: HudPushEntry | null;
  highlightedWarning: boolean;
  overlayOpacity: number;
  nightThermalFilter: "none" | "night" | "thermal";
  recentPushes: HudPushEntry[];
  telemetry: Esp32Telemetry;
}
