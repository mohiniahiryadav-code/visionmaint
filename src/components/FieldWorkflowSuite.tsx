"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  CheckCircle2,
  ClipboardPlus,
  Clock,
  FileDown,
  History,
  Mic,
  MicOff,
  Plus,
  QrCode,
  Radio,
  ScanLine,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
} from "lucide-react";
import {
  analyzeVoiceNote,
  INITIAL_INSPECTION_HISTORY,
  INITIAL_REPORT_ROWS,
  SAMPLE_MACHINES,
  SAMPLE_VOICE_NOTES,
  type InspectionHistoryEntry,
  type MachineProfile,
  type MachineStatus,
  type ReportSummaryRow,
} from "@/lib/maintenance-workflow-data";
import type { WarningLevel } from "@/types";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface Props {
  activeAssetId: string;
  technicianName: string;
  glassesModel: string;
  onSelectAssetId: (assetId: string) => void;
  onLoadFaultScenario: (query: string) => void;
  onPushToHud: (payload: {
    step: number;
    totalSteps: number;
    title: string;
    instruction: string;
    warningLevel: WarningLevel;
    specs?: string;
    arMarker?: string;
    source: "guide" | "custom";
    industryId?: string;
    industryName?: string;
  }) => Promise<void>;
  onSavedRecordToast?: (msg: string) => void;
}

const STORAGE_KEY = "visionmaint_workflow_state_v1";

function parseQrOrMachineId(raw: string): { id: string; modelHint?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { id: "IND-CNC-9042" };

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        machineId?: string;
        id?: string;
        model?: string;
      };
      const id = (parsed.machineId || parsed.id || "IND-CNC-9042").trim().toUpperCase();
      return { id, modelHint: parsed.model };
    } catch {
      // fall through
    }
  }

  if (trimmed.toUpperCase().startsWith("VMXR://")) {
    try {
      const url = new URL(trimmed.replace(/^VMXR:\/\//i, "https://vmxr.local/"));
      const segments = url.pathname.split("/").filter(Boolean);
      const id = (segments[segments.length - 1] || "IND-CNC-9042").toUpperCase();
      const modelHint = url.searchParams.get("model") || undefined;
      return { id, modelHint };
    } catch {
      // fall through
    }
  }

  return { id: trimmed.toUpperCase() };
}

function getStatusBadgeClasses(status: MachineStatus): string {
  switch (status) {
    case "Operational":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Critical Alert":
      return "bg-red-50 text-red-700 border-red-200";
    case "Scheduled Check":
      return "bg-blue-50 text-[#0284C7] border-blue-200";
    default:
      return "bg-amber-50 text-amber-700 border-amber-200";
  }
}

function getSeverityBadgeClasses(severity: WarningLevel): string {
  switch (severity) {
    case "CRITICAL":
      return "bg-red-50 text-red-700 border-red-200";
    case "CAUTION":
      return "bg-amber-50 text-amber-700 border-amber-200";
    default:
      return "bg-blue-50 text-[#0284C7] border-blue-200";
  }
}

export function FieldWorkflowSuite({
  activeAssetId,
  technicianName,
  glassesModel,
  onSelectAssetId,
  onLoadFaultScenario,
  onPushToHud,
  onSavedRecordToast,
}: Props) {
  // 1. QR Code Machine Lookup state
  const [scanInput, setScanInput] = useState("IND-CNC-9042");
  const [activeMachineId, setActiveMachineId] = useState("IND-CNC-9042");
  const [customMachines, setCustomMachines] = useState<Record<string, MachineProfile>>({});
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [scanPulse, setScanPulse] = useState(false);
  const [lastScannedAt, setLastScannedAt] = useState("Verified · Live");

  // 2. AI Voice-Note Transcription state
  const [voiceMachineFilter, setVoiceMachineFilter] = useState("");
  const [voiceNoteText, setVoiceNoteText] = useState(SAMPLE_VOICE_NOTES[0].transcript);
  const [voiceDurationSec, setVoiceDurationSec] = useState(SAMPLE_VOICE_NOTES[0].durationSec);
  const [isRecording, setIsRecording] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [speechStatus, setSpeechStatus] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // 3. Machine Inspection History state
  const [historyEntries, setHistoryEntries] = useState<InspectionHistoryEntry[]>(
    INITIAL_INSPECTION_HISTORY
  );
  const [historyScope, setHistoryScope] = useState<"machine" | "all">("machine");
  const [selectedHistoryId, setSelectedHistoryId] = useState<string>(
    INITIAL_INSPECTION_HISTORY[0].id
  );
  const [newHistoryOpen, setNewHistoryOpen] = useState(false);
  const [newHistTitle, setNewHistTitle] = useState("");
  const [newHistSeverity, setNewHistSeverity] = useState<WarningLevel>("CAUTION");
  const [newHistSummary, setNewHistSummary] = useState("");

  // 4. Automated Maintenance Report Summary + PDF state
  const [reportRows, setReportRows] = useState<ReportSummaryRow[]>(INITIAL_REPORT_ROWS);
  const [reportScope, setReportScope] = useState<"machine" | "all">("all");
  const [newRowOpen, setNewRowOpen] = useState(false);
  const [newRowIssue, setNewRowIssue] = useState("");
  const [newRowAction, setNewRowAction] = useState("");
  const [newRowSeverity, setNewRowSeverity] = useState<WarningLevel>("CAUTION");
  const [newRowRec, setNewRowRec] = useState("");
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [syncingRecord, setSyncingRecord] = useState(false);

  // Hydrate persisted workflow state from localStorage safely
  useEffect(() => {
    try {
      const savedRaw = localStorage.getItem(STORAGE_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw) as {
          activeMachineId?: string;
          voiceNoteText?: string;
          voiceDurationSec?: number;
          historyEntries?: InspectionHistoryEntry[];
          reportRows?: ReportSummaryRow[];
          customMachines?: Record<string, MachineProfile>;
        };
        if (parsed.activeMachineId) {
          setActiveMachineId(parsed.activeMachineId);
          setScanInput(parsed.activeMachineId);
        }
        if (parsed.voiceNoteText) setVoiceNoteText(parsed.voiceNoteText);
        if (typeof parsed.voiceDurationSec === "number") {
          setVoiceDurationSec(parsed.voiceDurationSec);
        }
        if (Array.isArray(parsed.historyEntries) && parsed.historyEntries.length > 0) {
          setHistoryEntries(parsed.historyEntries);
        }
        if (Array.isArray(parsed.reportRows) && parsed.reportRows.length > 0) {
          setReportRows(parsed.reportRows);
        }
        if (parsed.customMachines) {
          setCustomMachines(parsed.customMachines);
        }
      }
    } catch {
      // ignore localStorage read failures
    }
  }, []);

  // Persist workflow state cleanly
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          activeMachineId,
          voiceNoteText,
          voiceDurationSec,
          historyEntries,
          reportRows,
          customMachines,
        })
      );
    } catch {
      // ignore localStorage quota errors
    }
  }, [
    activeMachineId,
    voiceNoteText,
    voiceDurationSec,
    historyEntries,
    reportRows,
    customMachines,
  ]);

  // Check browser SpeechRecognition availability client-side only
  useEffect(() => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));

    return () => {
      recognitionRef.current?.stop();
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    };
  }, []);

  const allMachines = useMemo(() => {
    const customList = Object.values(customMachines);
    return [...SAMPLE_MACHINES, ...customList];
  }, [customMachines]);

  const activeMachine: MachineProfile = useMemo(() => {
    const found =
      allMachines.find((m) => m.id === activeMachineId) ||
      SAMPLE_MACHINES[0];
    return found;
  }, [allMachines, activeMachineId]);

  // Keep parent assetId synced when machine changes
  useEffect(() => {
    if (activeAssetId !== activeMachine.id) {
      onSelectAssetId(activeMachine.id);
    }
  }, [activeMachine.id, activeAssetId, onSelectAssetId]);

  // Generate crisp QR code whenever activeMachine changes
  useEffect(() => {
    let active = true;
    const payload = activeMachine.qrPayload || `VMXR://MACHINE/${activeMachine.id}`;
    QRCode.toDataURL(payload, {
      width: 240,
      margin: 2,
      color: {
        dark: "#0A0B0E",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [activeMachine]);

  const voiceExtraction = useMemo(() => analyzeVoiceNote(voiceNoteText), [voiceNoteText]);

  const visibleHistory = useMemo(() => {
    if (historyScope === "all") return historyEntries;
    return historyEntries.filter((item) => item.machineId === activeMachine.id);
  }, [historyEntries, historyScope, activeMachine.id]);

  const selectedHistoryEntry = useMemo(() => {
    return (
      visibleHistory.find((h) => h.id === selectedHistoryId) ||
      visibleHistory[0] ||
      null
    );
  }, [visibleHistory, selectedHistoryId]);

  const visibleReportRows = useMemo(() => {
    if (reportScope === "machine") {
      return reportRows.filter((row) => row.machineId === activeMachine.id);
    }
    return reportRows;
  }, [reportRows, reportScope, activeMachine.id]);

  const filteredMachinesForVoice = useMemo(() => {
    const q = voiceMachineFilter.trim().toLowerCase();
    if (!q) return allMachines;
    return allMachines.filter(
      (m) =>
        m.id.toLowerCase().includes(q) ||
        m.model.toLowerCase().includes(q) ||
        m.department.toLowerCase().includes(q)
    );
  }, [allMachines, voiceMachineFilter]);

  const triggerMachineScan = (rawValue: string) => {
    const { id, modelHint } = parseQrOrMachineId(rawValue);
    const existing = allMachines.find((m) => m.id === id);

    if (!existing) {
      const created: MachineProfile = {
        id,
        model: modelHint || `Industrial Asset Unit (${id})`,
        department: "Field Operations",
        industryId: "ind-manufacturing",
        industryShort: "Manufacturing",
        location: "Field Zone · Scanned via QR",
        status: "Maintenance Required",
        lastService: new Date().toISOString().slice(0, 10),
        guideQuery: "CNC spindle",
        serialNumber: `SN-${id}`,
        qrPayload: `VMXR://MACHINE/${id}`,
      };
      setCustomMachines((prev) => ({ ...prev, [id]: created }));
    }

    setActiveMachineId(id);
    setScanInput(id);
    setScanPulse(true);
    setTimeout(() => setScanPulse(false), 800);
    setLastScannedAt(`Verified · ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`);
    onSelectAssetId(id);
  };

  const handleToggleVoiceRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      setIsRecording(false);
      setSpeechStatus("Voice capture complete");
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Recognition) {
      setSpeechStatus(
        "Browser Web Speech API unavailable — use preset samples or edit note manually."
      );
      return;
    }

    try {
      const recognition = new Recognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      const baseText = voiceNoteText.trim() ? `${voiceNoteText.trim()} ` : "";
      let sessionStart = Date.now();
      setVoiceDurationSec(0);

      recognition.onresult = (event) => {
        let finalChunk = "";
        let interimChunk = "";
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript || "";
          if (res.isFinal) finalChunk += `${text} `;
          else interimChunk += text;
        }
        const combined = `${baseText}${finalChunk}${interimChunk}`.trim();
        if (combined) setVoiceNoteText(combined);
      };

      recognition.onerror = (ev) => {
        setSpeechStatus(`Mic note (${ev.error}) — manual edit & presets ready.`);
        setIsRecording(false);
        if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      };

      recognition.onend = () => {
        setIsRecording(false);
        if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      };

      recognitionRef.current = recognition;
      recognition.start();
      sessionStart = Date.now();
      recordingTimerRef.current = setInterval(() => {
        setVoiceDurationSec(Math.max(1, Math.round((Date.now() - sessionStart) / 1000)));
      }, 1000);
      setIsRecording(true);
      setSpeechStatus("Listening via microphone… speak diagnostic observations");
    } catch {
      setSpeechStatus("Microphone could not start — use presets or manual text.");
      setIsRecording(false);
    }
  };

  const handleExtractVoiceToReport = () => {
    const newRow: ReportSummaryRow = {
      id: `rep-${Date.now()}`,
      machineId: activeMachine.id,
      issueIdentified: voiceExtraction.issueIdentified,
      actionTaken: voiceExtraction.actionTaken,
      severity: voiceExtraction.severity,
      aiRecommendation: voiceExtraction.aiRecommendation,
      resolved: false,
      source: "Voice Note",
      createdAt: new Date().toISOString(),
    };
    setReportRows((prev) => [newRow, ...prev]);
    onSavedRecordToast?.(`✓ Added AI voice issue to report (${activeMachine.id})`);
  };

  const handlePushVoiceToHud = async () => {
    await onPushToHud({
      step: 1,
      totalSteps: 1,
      title: `VOICE AI // ${activeMachine.id}`,
      instruction: voiceExtraction.aiRecommendation,
      warningLevel: voiceExtraction.severity,
      specs: `KEYWORDS: ${voiceExtraction.keywords.join(", ")}`,
      arMarker: `${activeMachine.model.slice(0, 22).toUpperCase()}`,
      source: "custom",
      industryId: activeMachine.industryId,
      industryName: activeMachine.industryShort,
    });
    onSavedRecordToast?.(`✓ Voice AI summary pushed to Smart Glasses HUD`);
  };

  const handlePushMachineToHud = async () => {
    await onPushToHud({
      step: 1,
      totalSteps: 3,
      title: `ASSET ${activeMachine.id} • ${activeMachine.status.toUpperCase()}`,
      instruction: `${activeMachine.model} (${activeMachine.location}). Ready for guided inspection & fault triage.`,
      warningLevel:
        activeMachine.status === "Critical Alert"
          ? "CRITICAL"
          : activeMachine.status === "Maintenance Required"
          ? "CAUTION"
          : "INFO",
      specs: `SN: ${activeMachine.serialNumber} • LAST: ${activeMachine.lastService}`,
      arMarker: `QR VERIFIED // ${activeMachine.id}`,
      source: "custom",
      industryId: activeMachine.industryId,
      industryName: activeMachine.industryShort,
    });
    onSavedRecordToast?.(`✓ ${activeMachine.id} telemetry pushed to HUD`);
  };

  const handleAddHistoryEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHistTitle.trim() || !newHistSummary.trim()) return;
    const now = new Date();
    const entry: InspectionHistoryEntry = {
      id: `hist-${Date.now()}`,
      machineId: activeMachine.id,
      dateLabel: `${now.toISOString().slice(0, 10)} · ${now.toTimeString().slice(0, 5)}`,
      title: newHistTitle.trim(),
      severity: newHistSeverity,
      state: "Completed",
      technicianId: technicianName.toUpperCase().slice(0, 10) || "TECH-001",
      summary: newHistSummary.trim(),
      specs: `ASSET ${activeMachine.id}`,
    };
    setHistoryEntries((prev) => [entry, ...prev]);
    setSelectedHistoryId(entry.id);
    setNewHistTitle("");
    setNewHistSummary("");
    setNewHistoryOpen(false);
    onSavedRecordToast?.(`✓ Inspection log added for ${activeMachine.id}`);
  };

  const handleAddReportRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRowIssue.trim()) return;
    const row: ReportSummaryRow = {
      id: `rep-${Date.now()}`,
      machineId: activeMachine.id,
      issueIdentified: newRowIssue.trim(),
      actionTaken: newRowAction.trim() || "Verified in field studio",
      severity: newRowSeverity,
      aiRecommendation:
        newRowRec.trim() || "Monitor telemetry & verify post-repair checklist",
      resolved: false,
      source: "Manual",
      createdAt: new Date().toISOString(),
    };
    setReportRows((prev) => [row, ...prev]);
    setNewRowIssue("");
    setNewRowAction("");
    setNewRowRec("");
    setNewRowOpen(false);
  };

  const toggleRowResolved = (id: string) => {
    setReportRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, resolved: !row.resolved } : row))
    );
  };

  const cycleRowSeverity = (id: string) => {
    const order: WarningLevel[] = ["INFO", "CAUTION", "CRITICAL"];
    setReportRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const next = order[(order.indexOf(row.severity) + 1) % order.length];
        return { ...row, severity: next };
      })
    );
  };

  const deleteReportRow = (id: string) => {
    setReportRows((prev) => prev.filter((row) => row.id !== id));
  };

  const handleSyncReportToRecords = async () => {
    setSyncingRecord(true);
    try {
      const targetRows = visibleReportRows.length > 0 ? visibleReportRows : reportRows;
      const summaryNotes = [
        `Voice Note (${formatDuration(voiceDurationSec)}): ${voiceNoteText}`,
        `AI Keywords: ${voiceExtraction.keywords.join(", ")}`,
        `Summary Issues (${targetRows.length}): ${targetRows
          .map((r) => `[${r.severity}] ${r.issueIdentified} -> ${r.actionTaken}`)
          .join(" | ")}`,
      ].join("\n\n");

      const res = await fetch("/api/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          industryId: activeMachine.industryId,
          industryName: activeMachine.industryShort,
          assetId: activeMachine.id,
          equipmentName: activeMachine.model,
          problemSearched: targetRows[0]?.issueIdentified || "Field Workflow Report",
          technicianName: technicianName || "Alex Morgan",
          glassesModel: glassesModel || "VisionMaint XR Headset",
          status: targetRows.some((r) => !r.resolved && r.severity === "CRITICAL")
            ? "Needs Escalation"
            : targetRows.every((r) => r.resolved)
            ? "Completed"
            : "In Progress",
          durationMinutes: Math.max(1, Math.ceil(voiceDurationSec / 60) + 10),
          notes: summaryNotes,
          checklistResults: targetRows.map((r) => ({
            item: r.issueIdentified,
            passed: r.resolved,
            timestamp: r.createdAt,
          })),
        }),
      });
      if (res.ok) {
        onSavedRecordToast?.(`✓ Report synced to /records audit trail`);
      } else {
        onSavedRecordToast?.("Could not save to /records");
      }
    } catch {
      onSavedRecordToast?.("Failed to sync report to /records");
    } finally {
      setSyncingRecord(false);
    }
  };

  const handleGeneratePdfReport = async () => {
    setGeneratingPdf(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 40;
      const contentWidth = pageWidth - margin * 2;
      let y = 44;

      const ensureSpace = (needed: number) => {
        if (y + needed > pageHeight - 44) {
          doc.addPage();
          y = 44;
        }
      };

      // Obsidian header bar
      doc.setFillColor(10, 11, 14);
      doc.roundedRect(margin, y, contentWidth, 64, 6, 6, "F");
      doc.setTextColor(56, 189, 248);
      doc.setFont("courier", "bold");
      doc.setFontSize(9);
      doc.text("VISIONMAINT XR // AUTOMATED FIELD MAINTENANCE REPORT", margin + 14, y + 22);

      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.text(`${activeMachine.id} — ${activeMachine.model}`, margin + 14, y + 44);

      doc.setTextColor(161, 161, 170);
      doc.setFont("courier", "normal");
      doc.setFontSize(8);
      doc.text(
        `GENERATED: ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`,
        pageWidth - margin - 14,
        y + 22,
        { align: "right" }
      );
      y += 82;

      // Machine metadata box + QR code
      doc.setDrawColor(228, 228, 231);
      doc.setFillColor(250, 250, 250);
      doc.roundedRect(margin, y, contentWidth, 92, 6, 6, "FD");

      if (qrDataUrl) {
        doc.addImage(qrDataUrl, "PNG", pageWidth - margin - 84, y + 8, 74, 74);
      }

      doc.setTextColor(13, 13, 15);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.text("ASSET & VERIFICATION PROFILE", margin + 12, y + 18);

      doc.setFont("courier", "normal");
      doc.setFontSize(9);
      doc.setTextColor(82, 82, 91);
      doc.text(`Machine ID:    ${activeMachine.id}`, margin + 12, y + 36);
      doc.text(`Status:        ${activeMachine.status}`, margin + 12, y + 50);
      doc.text(`Department:    ${activeMachine.department} (${activeMachine.location})`, margin + 12, y + 64);
      doc.text(`Technician:    ${technicianName || "Alex Morgan"}  |  Headset: ${glassesModel}`, margin + 12, y + 78);
      y += 110;

      // Voice-Note Section
      ensureSpace(95);
      doc.setTextColor(13, 13, 15);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text("AI VOICE-NOTE TRANSCRIPTION", margin, y);
      y += 8;

      const voiceLines = doc.splitTextToSize(voiceNoteText || "No voice note recorded.", contentWidth - 24);
      const voiceBoxHeight = Math.max(58, voiceLines.length * 13 + 34);
      doc.setDrawColor(228, 228, 231);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin, y, contentWidth, voiceBoxHeight, 6, 6, "FD");

      doc.setFont("courier", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(2, 132, 199);
      doc.text(
        `DURATION: ${formatDuration(voiceDurationSec)}  |  SENTIMENT: ${voiceExtraction.sentiment.toUpperCase()}  |  KEYWORDS: ${voiceExtraction.keywords.join(", ")}`,
        margin + 12,
        y + 18
      );

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(39, 39, 42);
      doc.text(voiceLines, margin + 12, y + 34);
      y += voiceBoxHeight + 18;

      // Inspection History Section
      const machineHistory = historyEntries.filter((h) => h.machineId === activeMachine.id);
      const historyToPrint = machineHistory.length > 0 ? machineHistory : historyEntries.slice(0, 3);
      ensureSpace(70);
      doc.setTextColor(13, 13, 15);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(`MACHINE INSPECTION HISTORY (${historyToPrint.length})`, margin, y);
      y += 12;

      for (const item of historyToPrint) {
        const descLines = doc.splitTextToSize(item.summary, contentWidth - 24);
        const rowH = descLines.length * 12 + 26;
        ensureSpace(rowH + 8);
        doc.setDrawColor(228, 228, 231);
        doc.setFillColor(250, 250, 250);
        doc.roundedRect(margin, y, contentWidth, rowH, 4, 4, "FD");

        doc.setFont("courier", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(13, 13, 15);
        doc.text(
          `${item.dateLabel}  •  ${item.title}  [${item.severity}]  (${item.technicianId})`,
          margin + 10,
          y + 15
        );
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(82, 82, 91);
        doc.text(descLines, margin + 10, y + 29);
        y += rowH + 6;
      }

      y += 10;

      // Automated Report Summary Table
      const rowsToPrint = visibleReportRows.length > 0 ? visibleReportRows : reportRows;
      ensureSpace(80);
      doc.setTextColor(13, 13, 15);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(`AUTOMATED MAINTENANCE REPORT SUMMARY (${rowsToPrint.length})`, margin, y);
      y += 12;

      // Table Header
      doc.setFillColor(13, 13, 15);
      doc.rect(margin, y, contentWidth, 22, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("courier", "bold");
      doc.setFontSize(8);
      doc.text("ISSUE IDENTIFIED", margin + 8, y + 14);
      doc.text("ACTION TAKEN", margin + 148, y + 14);
      doc.text("SEV", margin + 286, y + 14);
      doc.text("AI RECOMMENDATION", margin + 340, y + 14);
      y += 22;

      for (const row of rowsToPrint) {
        const c1 = doc.splitTextToSize(row.issueIdentified, 130);
        const c2 = doc.splitTextToSize(row.actionTaken, 128);
        const c4 = doc.splitTextToSize(row.aiRecommendation, contentWidth - 348);
        const maxLines = Math.max(c1.length, c2.length, c4.length, 1);
        const rowH = maxLines * 11 + 14;

        ensureSpace(rowH + 4);
        doc.setDrawColor(228, 228, 231);
        doc.setFillColor(row.resolved ? 246 : 255, row.resolved ? 253 : 255, row.resolved ? 248 : 255);
        doc.rect(margin, y, contentWidth, rowH, "FD");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(13, 13, 15);
        doc.text(c1, margin + 8, y + 14);

        doc.setFont("helvetica", "normal");
        doc.setTextColor(63, 63, 70);
        doc.text(c2, margin + 148, y + 14);

        doc.setFont("courier", "bold");
        if (row.severity === "CRITICAL") doc.setTextColor(220, 38, 38);
        else if (row.severity === "CAUTION") doc.setTextColor(217, 119, 6);
        else doc.setTextColor(2, 132, 199);
        doc.text(row.severity, margin + 286, y + 14);

        doc.setFont("helvetica", "normal");
        doc.setTextColor(39, 39, 42);
        doc.text(c4, margin + 340, y + 14);

        y += rowH;
      }

      doc.save(`visionmaint-report-${activeMachine.id.toLowerCase()}.pdf`);
      onSavedRecordToast?.(`✓ PDF report downloaded (${activeMachine.id})`);
    } catch {
      onSavedRecordToast?.("Failed to generate PDF report");
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div className="mt-10 space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t border-[#E4E4E7] pt-10">
        <div>
          <div className="font-mono text-[10px] tracking-[0.2em] text-[#A1A1AA] uppercase mb-2">
            05 / Field Workflow Suite
          </div>
          <h3 className="font-display text-[26px] sm:text-[30px] font-bold tracking-tight text-[#0D0D0F]">
            QR Asset Lookup, Voice AI &amp; Automated Reporting
          </h3>
          <p className="text-[13px] text-[#52525B] mt-1">
            Scan machine tags, capture hands-free diagnostic voice notes, inspect asset timeline, and export certified PDF reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E4E4E7] font-mono text-[11px] text-[#0D0D0F] shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0284C7]" />
            ACTIVE ASSET: <strong>{activeMachine.id}</strong>
          </span>
        </div>
      </div>

      {/* Top Row: QR Code Machine Lookup + AI Voice-Note Transcription */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* ── 1. QR CODE MACHINE LOOKUP ── */}
        <div className="rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_20px_40px_-15px_rgba(0,0,0,0.06)] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#F4F4F5] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#0D0D0F] text-white flex items-center justify-center">
                <QrCode className="w-4 h-4" />
              </div>
              <div>
                <div className="font-mono text-[9px] tracking-[0.18em] text-[#A1A1AA] uppercase">
                  MODULE 01 // QR ASSET TAGGER
                </div>
                <h4 className="font-display text-[15px] font-bold text-[#0D0D0F]">
                  QR Code Machine Lookup
                </h4>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 font-mono text-[10px] font-semibold text-emerald-700">
              <CheckCircle2 className="w-3 h-3" />
              SCAN SUCCESSFUL
            </span>
          </div>

          <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
            {/* Input + Scan Controls */}
            <div className="space-y-2.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  triggerMachineScan(scanInput);
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <div className="relative flex-1">
                  <ScanLine className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={scanInput}
                    onChange={(e) => setScanInput(e.target.value)}
                    placeholder="Enter Machine ID or QR payload (e.g. IND-CNC-9042)"
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] text-[12px] font-mono text-[#0D0D0F] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#0284C7] focus:bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#0D0D0F] hover:bg-[#1C1C1E] text-white text-[12px] font-semibold tracking-wide transition-colors shrink-0"
                >
                  Scan / Lookup
                </button>
              </form>

              {/* Sample Presets */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] text-[#A1A1AA] mr-1">PRESETS:</span>
                {SAMPLE_MACHINES.map((machine) => (
                  <button
                    key={machine.id}
                    type="button"
                    onClick={() => triggerMachineScan(machine.id)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold border transition-all ${
                      activeMachine.id === machine.id
                        ? "bg-[#0284C7] text-white border-[#0284C7]"
                        : "bg-[#F4F4F5] text-[#52525B] border-transparent hover:border-[#D4D4D8] hover:bg-white"
                    }`}
                  >
                    {machine.id}
                  </button>
                ))}
              </div>
            </div>

            {/* Verified Scan Status Card + Rendered QR */}
            <div
              className={`rounded-2xl border p-4 transition-all ${
                scanPulse
                  ? "border-[#0284C7] bg-[#EFF6FF]/60"
                  : "border-[#E4E4E7] bg-[#FAFAFA]"
              }`}
            >
              <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-stretch">
                {/* Crisp QR Preview Box */}
                <div className="shrink-0 w-32 h-32 rounded-xl border border-[#E4E4E7] bg-white p-2 flex flex-col items-center justify-center shadow-sm relative overflow-hidden">
                  {qrDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrDataUrl}
                      alt={`QR Code for ${activeMachine.id}`}
                      className="w-24 h-24 object-contain"
                    />
                  ) : (
                    <QrCode className="w-12 h-12 text-[#A1A1AA]" />
                  )}
                  <span className="font-mono text-[8px] text-[#71717A] tracking-wider truncate max-w-full">
                    {activeMachine.id}
                  </span>
                </div>

                {/* Telemetry Status Specs */}
                <div className="flex-1 min-w-0 flex flex-col justify-between space-y-2.5 w-full">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] tracking-widest text-[#0284C7] font-bold uppercase">
                      {lastScannedAt}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full border text-[10px] font-semibold ${getStatusBadgeClasses(
                        activeMachine.status
                      )}`}
                    >
                      {activeMachine.status}
                    </span>
                  </div>

                  <div>
                    <div className="font-mono text-[11px] text-[#71717A]">
                      Machine ID: <strong className="text-[#0D0D0F]">{activeMachine.id}</strong>
                    </div>
                    <div className="font-display text-[15px] font-bold text-[#0D0D0F] mt-0.5 truncate">
                      {activeMachine.model}
                    </div>
                    <div className="text-[11px] text-[#52525B] mt-0.5">
                      {activeMachine.department} · {activeMachine.location}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[10px]">
                    <div className="rounded-lg bg-white border border-[#E4E4E7] px-2.5 py-1.5">
                      <span className="text-[#A1A1AA] block text-[9px]">SERIAL</span>
                      <span className="text-[#0D0D0F] font-semibold truncate block">
                        {activeMachine.serialNumber}
                      </span>
                    </div>
                    <div className="rounded-lg bg-white border border-[#E4E4E7] px-2.5 py-1.5">
                      <span className="text-[#A1A1AA] block text-[9px]">LAST SERVICE</span>
                      <span className="text-[#0D0D0F] font-semibold">
                        {activeMachine.lastService}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => onLoadFaultScenario(activeMachine.guideQuery)}
                className="px-3.5 py-2 rounded-full border border-[#E4E4E7] bg-white hover:bg-[#F4F4F5] text-[11px] font-semibold text-[#0D0D0F] transition-colors"
              >
                Load Matching Fault Guide
              </button>
              <button
                type="button"
                onClick={handlePushMachineToHud}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-[11px] font-semibold tracking-wide transition-colors shadow-sm"
              >
                <Send className="w-3.5 h-3.5" />
                Push Machine Info to HUD
              </button>
            </div>
          </div>
        </div>

        {/* ── 2. AI VOICE-NOTE TRANSCRIPTION ── */}
        <div className="rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_20px_40px_-15px_rgba(0,0,0,0.06)] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#F4F4F5] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                  isRecording
                    ? "bg-red-600 text-white animate-pulse"
                    : "bg-[#0A0B0E] text-[#38BDF8]"
                }`}
              >
                {isRecording ? <Mic className="w-4 h-4" /> : <Radio className="w-4 h-4" />}
              </div>
              <div>
                <div className="font-mono text-[9px] tracking-[0.18em] text-[#A1A1AA] uppercase">
                  MODULE 02 // INMP441 + WEB SPEECH AI
                </div>
                <h4 className="font-display text-[15px] font-bold text-[#0D0D0F]">
                  AI Voice-Note Transcription
                </h4>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0A0B0E] text-white font-mono text-[10px] font-semibold">
              <Clock className="w-3 h-3 text-[#38BDF8]" />
              {formatDuration(voiceDurationSec)}
            </span>
          </div>

          <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
            {/* Machine Profile Selector/Search + Mic Trigger */}
            <div className="grid sm:grid-cols-[1fr_auto] gap-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={voiceMachineFilter}
                  onChange={(e) => setVoiceMachineFilter(e.target.value)}
                  placeholder="Filter machine…"
                  aria-label="Filter machine profile for voice note"
                  className="w-28 sm:w-32 h-9 px-3 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-mono text-[#0D0D0F] focus:outline-none focus:border-[#0284C7]"
                />
                <select
                  aria-label="Select machine profile for voice note"
                  value={activeMachine.id}
                  onChange={(e) => triggerMachineScan(e.target.value)}
                  className="flex-1 min-w-0 h-9 px-3 rounded-xl border border-[#E4E4E7] bg-white text-[11px] font-mono text-[#0D0D0F] focus:outline-none focus:border-[#0284C7]"
                >
                  {filteredMachinesForVoice.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id} — {m.model}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleToggleVoiceRecording}
                className={`h-9 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl text-[11px] font-semibold transition-all ${
                  isRecording
                    ? "bg-red-600 hover:bg-red-700 text-white shadow-md shadow-red-600/20"
                    : "bg-[#0D0D0F] hover:bg-[#1C1C1E] text-white"
                }`}
              >
                {isRecording ? (
                  <>
                    <MicOff className="w-3.5 h-3.5" /> Stop Mic
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />{" "}
                    {speechSupported ? "Record Voice Note" : "Mic Unavailable"}
                  </>
                )}
              </button>
            </div>

            {/* Instant Sample Voice Notes */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] text-[#A1A1AA] mr-1">SAMPLES:</span>
              {SAMPLE_VOICE_NOTES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setVoiceNoteText(sample.transcript);
                    setVoiceDurationSec(sample.durationSec);
                    triggerMachineScan(sample.machineId);
                    setSpeechStatus(`Loaded technician sample (${sample.machineId})`);
                  }}
                  className="px-2.5 py-1 rounded-full bg-[#F4F4F5] hover:bg-[#0284C7]/10 hover:text-[#0284C7] text-[10px] font-semibold text-[#52525B] transition-colors"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            {/* Transcribed Technician Note Box */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="voice-transcript-box"
                  className="font-mono text-[10px] uppercase tracking-widest text-[#A1A1AA]"
                >
                  Transcribed Technician Note
                </label>
                {speechStatus && (
                  <span className="font-mono text-[10px] text-[#0284C7] truncate max-w-[260px]">
                    {speechStatus}
                  </span>
                )}
              </div>
              <textarea
                id="voice-transcript-box"
                rows={3}
                value={voiceNoteText}
                onChange={(e) => setVoiceNoteText(e.target.value)}
                placeholder="Speak using microphone or enter field observation note..."
                className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] focus:bg-white focus:border-[#0284C7] focus:outline-none p-3 text-[12.5px] text-[#0D0D0F] leading-relaxed"
              />
            </div>

            {/* Extracted AI Metadata Tags */}
            <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#0D0D0F] uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-[#0284C7]" />
                  AI Extracted Telemetry
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-white border border-[#E4E4E7] font-mono text-[10px] text-[#52525B]">
                    Sentiment: <strong className="text-[#0D0D0F]">{voiceExtraction.sentiment}</strong>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full border font-mono text-[10px] font-bold ${getSeverityBadgeClasses(
                      voiceExtraction.severity
                    )}`}
                  >
                    {voiceExtraction.severity}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <span className="font-mono text-[10px] text-[#A1A1AA] py-0.5">Keywords:</span>
                {voiceExtraction.keywords.map((kw) => (
                  <span
                    key={kw}
                    className="px-2 py-0.5 rounded-md bg-white border border-[#E4E4E7] font-mono text-[10px] text-[#0284C7] font-semibold"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleExtractVoiceToReport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0D0D0F] hover:bg-[#1C1C1E] text-white text-[11px] font-semibold transition-colors"
              >
                <ClipboardPlus className="w-3.5 h-3.5" />
                Extract Issue to Report
              </button>
              <button
                type="button"
                onClick={handlePushVoiceToHud}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#0284C7]/30 bg-[#EFF6FF] hover:bg-[#0284C7] text-[#0284C7] hover:text-white text-[11px] font-semibold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                Push Summary to HUD
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── 3. MACHINE INSPECTION HISTORY ── */}
      <div className="rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_20px_40px_-15px_rgba(0,0,0,0.06)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#F4F4F5] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#F4F4F5] text-[#0D0D0F] flex items-center justify-center border border-[#E4E4E7]">
              <History className="w-4 h-4" />
            </div>
            <div>
              <div className="font-mono text-[9px] tracking-[0.18em] text-[#A1A1AA] uppercase">
                MODULE 03 // ASSET AUDIT TIMELINE
              </div>
              <h4 className="font-display text-[15px] font-bold text-[#0D0D0F]">
                Machine Inspection History
              </h4>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-[#E4E4E7] bg-[#F4F4F5] p-0.5">
              <button
                type="button"
                onClick={() => setHistoryScope("machine")}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                  historyScope === "machine"
                    ? "bg-white text-[#0D0D0F] shadow-sm"
                    : "text-[#52525B]"
                }`}
              >
                {activeMachine.id}
              </button>
              <button
                type="button"
                onClick={() => setHistoryScope("all")}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                  historyScope === "all"
                    ? "bg-white text-[#0D0D0F] shadow-sm"
                    : "text-[#52525B]"
                }`}
              >
                All Machines
              </button>
            </div>

            <button
              type="button"
              onClick={() => setNewHistoryOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#E4E4E7] bg-white hover:bg-[#F4F4F5] text-[11px] font-semibold text-[#0D0D0F]"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Check
            </button>
          </div>
        </div>

        {newHistoryOpen && (
          <form
            onSubmit={handleAddHistoryEntry}
            className="px-5 py-4 border-b border-[#E4E4E7] bg-[#FAFAFA] grid sm:grid-cols-[180px_130px_1fr_auto] gap-2.5 items-center"
          >
            <input
              type="text"
              value={newHistTitle}
              onChange={(e) => setNewHistTitle(e.target.value)}
              placeholder="Title (e.g. Routine Check)"
              required
              className="h-9 px-3 rounded-xl border border-[#E4E4E7] bg-white text-[12px] text-[#0D0D0F] focus:outline-none focus:border-[#0284C7]"
            />
            <select
              value={newHistSeverity}
              onChange={(e) => setNewHistSeverity(e.target.value as WarningLevel)}
              className="h-9 px-2.5 rounded-xl border border-[#E4E4E7] bg-white text-[12px] font-mono text-[#0D0D0F]"
            >
              <option value="INFO">INFO</option>
              <option value="CAUTION">CAUTION</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
            <input
              type="text"
              value={newHistSummary}
              onChange={(e) => setNewHistSummary(e.target.value)}
              placeholder="Action summary / observation…"
              required
              className="h-9 px-3 rounded-xl border border-[#E4E4E7] bg-white text-[12px] text-[#0D0D0F] focus:outline-none focus:border-[#0284C7]"
            />
            <button
              type="submit"
              className="h-9 px-4 rounded-xl bg-[#0D0D0F] text-white text-[11px] font-semibold"
            >
              Save Log
            </button>
          </form>
        )}

        <div className="p-5 space-y-4">
          {visibleHistory.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[#A1A1AA]">
              No inspection history entries recorded for {activeMachine.id} yet.
            </div>
          ) : (
            <div className="grid md:grid-cols-3 gap-3.5">
              {visibleHistory.map((item) => {
                const isSelected = selectedHistoryEntry?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedHistoryId(item.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") setSelectedHistoryId(item.id);
                    }}
                    className={`rounded-xl border p-4 cursor-pointer transition-all flex flex-col justify-between gap-3 ${
                      isSelected
                        ? "border-[#0284C7] bg-[#EFF6FF]/40 shadow-sm"
                        : "border-[#E4E4E7] bg-[#FAFAFA] hover:bg-white hover:border-[#D4D4D8]"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] text-[#71717A]">
                          {item.dateLabel}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full border font-mono text-[9px] font-bold ${getSeverityBadgeClasses(
                            item.severity
                          )}`}
                        >
                          {item.severity}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <h5 className="font-display text-[14px] font-bold text-[#0D0D0F]">
                          {item.title}
                        </h5>
                        <span className="font-mono text-[10px] text-[#0284C7] font-semibold">
                          {item.machineId}
                        </span>
                      </div>

                      <p className="text-[12px] text-[#52525B] leading-relaxed line-clamp-3">
                        {item.summary}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#E4E4E7]/80 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#71717A]">
                        <UserCheck className="w-3 h-3" />
                        {item.technicianId} · {item.state}
                      </span>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPushToHud({
                            step: 1,
                            totalSteps: 1,
                            title: `${item.machineId} // ${item.title}`,
                            instruction: item.summary,
                            warningLevel: item.severity,
                            specs: item.specs || item.technicianId,
                            arMarker: `HISTORY LOG // ${item.state.toUpperCase()}`,
                            source: "custom",
                          });
                          onSavedRecordToast?.(`✓ Pushed "${item.title}" to HUD`);
                        }}
                        className="px-2.5 py-1 rounded-full bg-white border border-[#E4E4E7] hover:border-[#0284C7] hover:text-[#0284C7] font-mono text-[10px] font-semibold text-[#0D0D0F] transition-colors"
                      >
                        Push HUD ↗
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Selected History Detail Bar */}
          {selectedHistoryEntry && (
            <div className="rounded-xl border border-[#E4E4E7] bg-[#0A0B0E] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="font-mono text-[10px] text-[#38BDF8] uppercase tracking-wider">
                  SELECTED LOG // {selectedHistoryEntry.machineId} •{" "}
                  {selectedHistoryEntry.technicianId} • {selectedHistoryEntry.dateLabel}
                </div>
                <div className="text-[12px] text-[#E4E4E7] truncate max-w-2xl">
                  <strong className="text-white">{selectedHistoryEntry.title}:</strong>{" "}
                  {selectedHistoryEntry.summary}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setReportRows((prev) => [
                    {
                      id: `rep-${Date.now()}`,
                      machineId: selectedHistoryEntry.machineId,
                      issueIdentified: selectedHistoryEntry.title,
                      actionTaken: selectedHistoryEntry.summary,
                      severity: selectedHistoryEntry.severity,
                      aiRecommendation: `Follow up on ${selectedHistoryEntry.title} (${selectedHistoryEntry.specs || "standard spec"})`,
                      resolved: selectedHistoryEntry.state !== "Pending",
                      source: "Inspection",
                      createdAt: new Date().toISOString(),
                    },
                    ...prev,
                  ]);
                  onSavedRecordToast?.(`✓ Added "${selectedHistoryEntry.title}" to Report Summary`);
                }}
                className="px-3.5 py-1.5 rounded-full bg-white text-[#0D0D0F] hover:bg-[#E4E4E7] text-[11px] font-semibold shrink-0"
              >
                + Add Log to Report
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── 4. AUTOMATED MAINTENANCE REPORT SUMMARY + GENERATE PDF REPORT ── */}
      <div className="rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_20px_40px_-15px_rgba(0,0,0,0.06)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#F4F4F5] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[9px] tracking-[0.18em] text-[#A1A1AA] uppercase">
              MODULE 04 // CERTIFIED EXPORT
            </div>
            <h4 className="font-display text-[15px] font-bold text-[#0D0D0F]">
              Automated Maintenance Report Summary
            </h4>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-[#E4E4E7] bg-[#F4F4F5] p-0.5">
              <button
                type="button"
                onClick={() => setReportScope("all")}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                  reportScope === "all"
                    ? "bg-white text-[#0D0D0F] shadow-sm"
                    : "text-[#52525B]"
                }`}
              >
                All Issues ({reportRows.length})
              </button>
              <button
                type="button"
                onClick={() => setReportScope("machine")}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                  reportScope === "machine"
                    ? "bg-white text-[#0D0D0F] shadow-sm"
                    : "text-[#52525B]"
                }`}
              >
                {activeMachine.id}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setNewRowOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#E4E4E7] bg-white hover:bg-[#F4F4F5] text-[11px] font-semibold text-[#0D0D0F]"
            >
              <Plus className="w-3.5 h-3.5" /> Add Row
            </button>

            <button
              type="button"
              onClick={handleSyncReportToRecords}
              disabled={syncingRecord}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#E4E4E7] bg-white hover:bg-[#F4F4F5] text-[11px] font-semibold text-[#0D0D0F] disabled:opacity-50"
            >
              {syncingRecord ? "Syncing…" : "Save to /records"}
            </button>

            <button
              type="button"
              onClick={handleGeneratePdfReport}
              disabled={generatingPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0D0D0F] hover:bg-[#1C1C1E] text-white text-[11px] font-semibold tracking-wide transition-colors shadow-md disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5 text-[#38BDF8]" />
              {generatingPdf ? "Generating PDF…" : "Generate PDF Report"}
            </button>
          </div>
        </div>

        {newRowOpen && (
          <form
            onSubmit={handleAddReportRow}
            className="px-5 py-4 border-b border-[#E4E4E7] bg-[#FAFAFA] grid md:grid-cols-[1fr_1fr_110px_1fr_auto] gap-2.5 items-center"
          >
            <input
              type="text"
              value={newRowIssue}
              onChange={(e) => setNewRowIssue(e.target.value)}
              placeholder="Issue Identified…"
              required
              className="h-9 px-3 rounded-xl border border-[#E4E4E7] bg-white text-[12px] text-[#0D0D0F]"
            />
            <input
              type="text"
              value={newRowAction}
              onChange={(e) => setNewRowAction(e.target.value)}
              placeholder="Action Taken…"
              className="h-9 px-3 rounded-xl border border-[#E4E4E7] bg-white text-[12px] text-[#0D0D0F]"
            />
            <select
              value={newRowSeverity}
              onChange={(e) => setNewRowSeverity(e.target.value as WarningLevel)}
              className="h-9 px-2.5 rounded-xl border border-[#E4E4E7] bg-white text-[11px] font-mono text-[#0D0D0F]"
            >
              <option value="INFO">INFO</option>
              <option value="CAUTION">CAUTION</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
            <input
              type="text"
              value={newRowRec}
              onChange={(e) => setNewRowRec(e.target.value)}
              placeholder="AI Recommendation…"
              className="h-9 px-3 rounded-xl border border-[#E4E4E7] bg-white text-[12px] text-[#0D0D0F]"
            />
            <button
              type="submit"
              className="h-9 px-4 rounded-xl bg-[#0284C7] text-white text-[11px] font-semibold"
            >
              Insert
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                <th className="py-3 px-4">Issue Identified</th>
                <th className="py-3 px-4">Action Taken</th>
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">AI Recommendation</th>
                <th className="py-3 px-4 text-right">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4F4F5] text-[12px]">
              {visibleReportRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#A1A1AA]">
                    No report rows for {activeMachine.id}. Extract an issue from Voice AI or add one manually.
                  </td>
                </tr>
              ) : (
                visibleReportRows.map((row) => (
                  <tr
                    key={row.id}
                    className={`transition-colors ${
                      row.resolved ? "bg-emerald-50/20" : "hover:bg-[#FAFAFA]"
                    }`}
                  >
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-semibold text-[#0D0D0F]">{row.issueIdentified}</div>
                      <div className="font-mono text-[10px] text-[#A1A1AA] mt-0.5">
                        {row.machineId} · {row.source}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-[#52525B]">
                      {row.actionTaken}
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <button
                        type="button"
                        onClick={() => cycleRowSeverity(row.id)}
                        title="Click to cycle severity"
                        className={`px-2.5 py-0.5 rounded-full border font-mono text-[10px] font-bold ${getSeverityBadgeClasses(
                          row.severity
                        )}`}
                      >
                        {row.severity}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 align-top text-[#3F3F46] max-w-sm">
                      {row.aiRecommendation}
                    </td>
                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleRowResolved(row.id)}
                          className={`px-2.5 py-1 rounded-full border font-mono text-[10px] font-semibold transition-colors ${
                            row.resolved
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-white text-[#52525B] border-[#E4E4E7] hover:border-[#0284C7]"
                          }`}
                        >
                          {row.resolved ? "✓ Resolved" : "Open"}
                        </button>
                        <button
                          type="button"
                          aria-label="Delete report row"
                          onClick={() => deleteReportRow(row.id)}
                          className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function formatDuration(seconds: number): string {
  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");
  return `${mins}:${secs}s`;
}
