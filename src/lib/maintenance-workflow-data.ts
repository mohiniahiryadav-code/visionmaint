import type { WarningLevel } from "@/types";

export type MachineStatus =
  | "Operational"
  | "Maintenance Required"
  | "Critical Alert"
  | "Scheduled Check";

export interface MachineProfile {
  id: string;
  model: string;
  department: string;
  industryId: string;
  industryShort: string;
  location: string;
  status: MachineStatus;
  lastService: string;
  guideQuery: string;
  serialNumber: string;
  qrPayload: string;
}

export interface VoiceNoteExtraction {
  sentiment: "Descriptive" | "Urgent" | "Routine" | "Critical Alert";
  keywords: string[];
  severity: WarningLevel;
  issueIdentified: string;
  actionTaken: string;
  aiRecommendation: string;
}

export interface InspectionHistoryEntry {
  id: string;
  machineId: string;
  dateLabel: string;
  title: string;
  severity: WarningLevel;
  state: "Completed" | "Pending" | "Verified";
  technicianId: string;
  summary: string;
  specs?: string;
}

export interface ReportSummaryRow {
  id: string;
  machineId: string;
  issueIdentified: string;
  actionTaken: string;
  severity: WarningLevel;
  aiRecommendation: string;
  resolved: boolean;
  source: "Voice Note" | "Inspection" | "Manual";
  createdAt: string;
}

export const SAMPLE_MACHINES: MachineProfile[] = [
  {
    id: "IND-CNC-9042",
    model: "CNC Milling Machine - Unit 3",
    department: "Precision Machining",
    industryId: "ind-manufacturing",
    industryShort: "Manufacturing",
    location: "Bay B-04 · Floor 2",
    status: "Maintenance Required",
    lastService: "2026-11-18",
    guideQuery: "CNC spindle",
    serialNumber: "SN-VF4-9042-X",
    qrPayload: "VMXR://MACHINE/IND-CNC-9042?model=CNC+Milling+Unit+3",
  },
  {
    id: "MED-INF-002",
    model: "ICU Smart Infusion & O2 Vent - 002",
    department: "Critical Care Biomedical",
    industryId: "ind-medical",
    industryShort: "Medical",
    location: "ICU Wing C · Room 12",
    status: "Critical Alert",
    lastService: "2026-11-24",
    guideQuery: "ventilator O2",
    serialNumber: "SN-MED-002-ISO",
    qrPayload: "VMXR://MACHINE/MED-INF-002?model=ICU+Infusion+Vent+002",
  },
  {
    id: "ROB-SRV-108",
    model: "6-Axis Articulated Servo Arm - 108",
    department: "Automated Assembly Cell",
    industryId: "ind-robotics",
    industryShort: "Robotics",
    location: "Cell 08 · Line Alpha",
    status: "Scheduled Check",
    lastService: "2026-11-21",
    guideQuery: "6-axis servo",
    serialNumber: "SN-KUKA-108-EC",
    qrPayload: "VMXR://MACHINE/ROB-SRV-108?model=6-Axis+Servo+Arm+108",
  },
  {
    id: "HVAC-CMP-410",
    model: "Industrial Screw Compressor - 410",
    department: "Plant Utilities",
    industryId: "ind-manufacturing",
    industryShort: "Manufacturing",
    location: "Utility Sub-Station 1",
    status: "Maintenance Required",
    lastService: "2026-11-14",
    guideQuery: "HVAC compressor",
    serialNumber: "SN-CMP-410-TH",
    qrPayload: "VMXR://MACHINE/HVAC-CMP-410?model=Industrial+Compressor+410",
  },
];

export const SAMPLE_VOICE_NOTES: {
  label: string;
  machineId: string;
  durationSec: number;
  transcript: string;
}[] = [
  {
    label: "Hydraulic Pump Leak",
    machineId: "IND-CNC-9042",
    durationSec: 12,
    transcript:
      "Inspecting hydraulic pump unit 3... noticed unusual sound and slight fluid leakage at the main valve joint. Needs gasket replacement and bolt tightening.",
  },
  {
    label: "O2 Sensor Drift",
    machineId: "MED-INF-002",
    durationSec: 9,
    transcript:
      "Checking ventilator O2 manifold... oxygen concentration reading drifted 4 percent below setpoint during stress test. Requires ultrasonic sensor recalibration and seal inspection.",
  },
  {
    label: "Axis-4 Servo Thermal",
    machineId: "ROB-SRV-108",
    durationSec: 14,
    transcript:
      "Scanning axis 4 harmonic drive... intermittent EtherCAT encoder jitter and bearing housing running at 74 degrees Celsius. Recommend grease purge and torque re-zeroing.",
  },
];

export const INITIAL_INSPECTION_HISTORY: InspectionHistoryEntry[] = [
  {
    id: "hist-101",
    machineId: "IND-CNC-9042",
    dateLabel: "2026-11-27 · 14:20",
    title: "Error #402 Fix",
    severity: "CRITICAL",
    state: "Completed",
    technicianId: "TECH-408",
    summary:
      "Resolved spindle coolant pressure drop by clearing blocked inline check valve and resetting PLC fault latch.",
    specs: "Coolant 4.2 bar • Spindle 0 RPM",
  },
  {
    id: "hist-102",
    machineId: "IND-CNC-9042",
    dateLabel: "2026-11-21 · 09:45",
    title: "Belt Replacement",
    severity: "CAUTION",
    state: "Verified",
    technicianId: "TECH-219",
    summary:
      "Replaced worn X-axis synchronous drive belt and tensioned to 180 N specification after vibration spike.",
    specs: "Tension 180 N • Runout <0.01 mm",
  },
  {
    id: "hist-103",
    machineId: "IND-CNC-9042",
    dateLabel: "2026-11-12 · 16:05",
    title: "Routine Check",
    severity: "INFO",
    state: "Completed",
    technicianId: "TECH-104",
    summary:
      "Performed standard LOTO inspection, verified thermal camera baseline at 41°C, and topped hydraulic reservoir.",
    specs: "LOTO Clear • Temp 41°C",
  },
  {
    id: "hist-104",
    machineId: "MED-INF-002",
    dateLabel: "2026-11-26 · 11:10",
    title: "O2 Manifold Seal Audit",
    severity: "CRITICAL",
    state: "Pending",
    technicianId: "TECH-312",
    summary:
      "Detected micro-leakage on primary proportional valve O-ring during IEC-60601 leakage and pressure hold test.",
    specs: "Flow 60 L/min • FiO2 ±1.5%",
  },
  {
    id: "hist-105",
    machineId: "ROB-SRV-108",
    dateLabel: "2026-11-25 · 08:30",
    title: "Encoder Zero Calibration",
    severity: "CAUTION",
    state: "Completed",
    technicianId: "TECH-517",
    summary:
      "Re-indexed J4 & J5 servo absolute encoders and verified EtherCAT cycle latency under 1ms.",
    specs: "Torque 45 N·m • Cycle 0.8 ms",
  },
  {
    id: "hist-106",
    machineId: "HVAC-CMP-410",
    dateLabel: "2026-11-23 · 17:40",
    title: "Thermal Relief Valve Check",
    severity: "CAUTION",
    state: "Verified",
    technicianId: "TECH-408",
    summary:
      "Cleaned condenser fins and verified discharge stage thermal cutoff relay activates at 105°C.",
    specs: "Discharge 8.4 bar • 88°C",
  },
];

export const INITIAL_REPORT_ROWS: ReportSummaryRow[] = [
  {
    id: "rep-1",
    machineId: "IND-CNC-9042",
    issueIdentified: "Main hydraulic valve joint weeping & harmonic hum",
    actionTaken: "Marked valve flange bolts for torque re-check; staged Viton gasket kit",
    severity: "CAUTION",
    aiRecommendation: "Isolate pump pressure, replace primary valve gasket, torque flange bolts to 38 N·m",
    resolved: false,
    source: "Inspection",
    createdAt: "2026-11-28T09:15:00.000Z",
  },
  {
    id: "rep-2",
    machineId: "IND-CNC-9042",
    issueIdentified: "Spindle coolant pressure warning (Error #402)",
    actionTaken: "Flushed inline intake screen & verified 4.2 bar steady flow",
    severity: "INFO",
    aiRecommendation: "Schedule weekly filter differential pressure check on HUD checklist",
    resolved: true,
    source: "Inspection",
    createdAt: "2026-11-27T14:25:00.000Z",
  },
  {
    id: "rep-3",
    machineId: "MED-INF-002",
    issueIdentified: "O2 concentration drift (-4%) at inspiratory manifold",
    actionTaken: "Switched unit to standby; initiated two-point FiO2 calibration",
    severity: "CRITICAL",
    aiRecommendation: "Replace galvanic/ultrasonic O2 cell and run IEC-60601 leak certification before patient use",
    resolved: false,
    source: "Inspection",
    createdAt: "2026-11-26T11:20:00.000Z",
  },
];

export function analyzeVoiceNote(rawText: string): VoiceNoteExtraction {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  const keywords: string[] = [];
  if (/hydraulic|pump|fluid/.test(lower)) keywords.push("Hydraulic Pump");
  if (/leak|leakage|drip|seep/.test(lower)) keywords.push("Fluid Leakage");
  if (/gasket|seal|o-ring/.test(lower)) keywords.push("Gasket / Seal");
  if (/bolt|tighten|torque|flange/.test(lower)) keywords.push("Bolt Tightening");
  if (/sound|noise|hum|vibration/.test(lower)) keywords.push("Acoustic Anomaly");
  if (/o2|oxygen|ventilator|fio2/.test(lower)) keywords.push("O2 Calibration");
  if (/servo|encoder|ethercat|axis/.test(lower)) keywords.push("Servo / Encoder");
  if (/temp|heat|overheat|thermal|celsius/.test(lower)) keywords.push("Thermal Spike");
  if (/valve|manifold/.test(lower)) keywords.push("Valve Joint");
  if (keywords.length === 0) keywords.push("Visual Inspection", "Field Diagnostic");

  let severity: WarningLevel = "INFO";
  let sentiment: VoiceNoteExtraction["sentiment"] = "Descriptive";

  if (/critical|danger|fire|fail|shutdown|smoke|emergency|o2|oxygen/.test(lower)) {
    severity = "CRITICAL";
    sentiment = "Critical Alert";
  } else if (/leak|unusual|fault|error|overheat|jitter|replace|needs|tighten|worn/.test(lower)) {
    severity = "CAUTION";
    sentiment = text.length > 90 ? "Descriptive" : "Urgent";
  } else if (/routine|normal|ok|nominal|passed/.test(lower)) {
    severity = "INFO";
    sentiment = "Routine";
  }

  let issueIdentified = text.split(/[.!?]/)[0]?.trim() || "Field anomaly observed during visual check";
  if (issueIdentified.length > 78) {
    issueIdentified = `${issueIdentified.slice(0, 75)}...`;
  }

  let actionTaken = "Logged via VisionMaint Voice-to-Report";
  if (/gasket|bolt|tighten/.test(lower)) {
    actionTaken = "Flagged valve joint for gasket swap & bolt torque check";
  } else if (/recalibrat|calibration/.test(lower)) {
    actionTaken = "Initiated sensor calibration verification sequence";
  } else if (/purge|grease|zero/.test(lower)) {
    actionTaken = "Scheduled lubrication purge & encoder zero-offset check";
  }

  let aiRecommendation =
    "Verify asset isolation (LOTO), capture HUD confirmation snapshot, and re-test under load.";
  if (/leak|gasket|valve/.test(lower)) {
    aiRecommendation =
      "Depressurize circuit, replace main valve gasket, torque flange bolts evenly, and monitor 10-min pressure hold.";
  } else if (/o2|ventilator|oxygen/.test(lower)) {
    aiRecommendation =
      "Keep unit offline, replace O2 sensor cartridge, and perform full IEC-60601 calibration check.";
  } else if (/servo|encoder|thermal/.test(lower)) {
    aiRecommendation =
      "Inspect bearing thermal load, flush harmonic grease, and run EtherCAT encoder zeroing routine.";
  }

  return {
    sentiment,
    keywords: keywords.slice(0, 4),
    severity,
    issueIdentified,
    actionTaken,
    aiRecommendation,
  };
}
