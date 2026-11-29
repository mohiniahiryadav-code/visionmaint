"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  Plus,
  Printer,
  Search,
  X,
} from "lucide-react";
import type {
  Industry,
  MaintenanceRecord,
  RecordStatus,
  SmartGlassesModel,
} from "@/types";

interface Props {
  initialRecords: MaintenanceRecord[];
  industries: Industry[];
  glasses: SmartGlassesModel[];
}

export function RecordsClient({
  initialRecords,
  industries,
  glasses,
}: Props) {
  const [records, setRecords] = useState<MaintenanceRecord[]>(initialRecords);
  const [industryFilter, setIndustryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [selectedRecord, setSelectedRecord] =
    useState<MaintenanceRecord | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [newIndustryId, setNewIndustryId] = useState(
    industries[0]?.id || "ind-medical"
  );
  const [newAssetId, setNewAssetId] = useState("");
  const [newEquipment, setNewEquipment] = useState("");
  const [newProblem, setNewProblem] = useState("");
  const [newTechnician, setNewTechnician] = useState("");
  const [newStatus, setNewStatus] = useState<RecordStatus>("Completed");
  const [newDuration, setNewDuration] = useState(25);
  const [newNotes, setNewNotes] = useState("");

  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      if (industryFilter !== "all" && rec.industryId !== industryFilter)
        return false;
      if (statusFilter !== "all" && rec.status !== statusFilter) return false;
      if (dateFrom && rec.createdAt.slice(0, 10) < dateFrom) return false;
      if (dateTo && rec.createdAt.slice(0, 10) > dateTo) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const hay = [
          rec.recordCode,
          rec.assetId,
          rec.equipmentName,
          rec.problemSearched,
          rec.technicianName,
          rec.glassesModel,
          rec.notes,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, industryFilter, statusFilter, dateFrom, dateTo, searchQuery]);

  const counts = useMemo(() => {
    return {
      total: records.length,
      completed: records.filter((r) => r.status === "Completed").length,
      inProgress: records.filter((r) => r.status === "In Progress").length,
      escalated: records.filter((r) => r.status === "Needs Escalation").length,
    };
  }, [records]);

  const handleStatusChange = async (id: string, nextStatus: RecordStatus) => {
    const res = await fetch(`/api/records/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (res.ok && data.record) {
      setRecords((prev) => prev.map((r) => (r.id === id ? data.record : r)));
      if (selectedRecord?.id === id) setSelectedRecord(data.record);
    }
  };

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    const ind = industries.find((i) => i.id === newIndustryId);
    const gl = glasses.find((g) => g.industryId === newIndustryId);

    const res = await fetch("/api/records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        industryId: newIndustryId,
        industryName: ind?.name || "General",
        assetId: newAssetId || `ASSET-${Date.now().toString().slice(-4)}`,
        equipmentName: newEquipment,
        problemSearched: newProblem,
        technicianName: newTechnician,
        glassesModel: gl?.modelName || "VisionMaint XR Headset",
        status: newStatus,
        durationMinutes: Number(newDuration) || 15,
        notes: newNotes,
      }),
    });
    const data = await res.json();
    if (res.ok && data.record) {
      setRecords((prev) => [data.record, ...prev]);
      setCreateOpen(false);
      setNewAssetId("");
      setNewEquipment("");
      setNewProblem("");
      setNewNotes("");
    }
  };

  const exportCsv = () => {
    const headers = [
      "RecordCode",
      "Industry",
      "AssetID",
      "Equipment",
      "ProblemSearched",
      "Technician",
      "GlassesModel",
      "Status",
      "DurationMin",
      "CreatedAt",
    ];
    const rows = filteredRecords.map((r) =>
      [
        r.recordCode,
        r.industryName,
        r.assetId,
        r.equipmentName,
        r.problemSearched,
        r.technicianName,
        r.glassesModel,
        r.status,
        r.durationMinutes,
        r.createdAt,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], {
      type: "text/csv",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "visionmaint-records.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(filteredRecords, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "visionmaint-records.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const badgeStyle = (status: RecordStatus) => {
    if (status === "Completed")
      return "bg-emerald-50 text-[#15803D] border-emerald-200";
    if (status === "Needs Escalation")
      return "bg-red-50 text-[#DC2626] border-red-200";
    return "bg-amber-50 text-[#B45309] border-amber-200";
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1600px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pb-4 border-b border-[#D8E1EC]">
        <div>
          <div className="eyebrow text-[#1D4E78]">
            FIELD AUDIT TRAIL — HISTORICAL LOGS
          </div>
          <h1 className="font-display text-2xl font-bold uppercase text-[#0F172A] tracking-tight leading-tight mt-1">
            Maintenance Logs
          </h1>
          <p className="text-[13px] leading-relaxed text-[#475569] mt-1">
            Filterable repair audit history, HUD projections, and snapshots.
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A]"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A]"
          >
            <FileJson className="h-3.5 w-3.5" /> JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A]"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B0D10] hover:bg-[#1E293B] text-white font-semibold text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> Log Inspection
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 rounded-[6px] border border-[#E2E8F0] bg-white divide-x divide-[#E2E8F0]">
        <div className="p-4">
          <div className="text-[11px] font-mono text-[#64748B]">TOTAL LOGS</div>
          <div className="text-2xl font-bold font-mono text-[#0F172A] mt-0.5">
            {counts.total}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] font-mono text-[#15803D]">COMPLETED</div>
          <div className="text-2xl font-bold font-mono text-[#0F172A] mt-0.5">
            {counts.completed}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] font-mono text-[#B45309]">IN PROGRESS</div>
          <div className="text-2xl font-bold font-mono text-[#0F172A] mt-0.5">
            {counts.inProgress}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] font-mono text-[#DC2626]">
            NEEDS ESCALATION
          </div>
          <div className="text-2xl font-bold font-mono text-[#0F172A] mt-0.5">
            {counts.escalated}
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="no-print rounded-2xl border border-[#D8E1EC] bg-white p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
        <div className="relative lg:col-span-2">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Asset ID, Technician, Fault, Equipment..."
            className="w-full pl-9 pr-3 py-2 rounded-[6px] bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#1E40AF]"
          />
        </div>

        <select
          value={industryFilter}
          onChange={(e) => setIndustryFilter(e.target.value)}
          className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-3 py-2 text-xs text-[#0F172A]"
        >
          <option value="all">All Industries</option>
          {industries.map((ind) => (
            <option key={ind.id} value={ind.id}>
              {ind.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-3 py-2 text-xs text-[#0F172A]"
        >
          <option value="all">All Statuses</option>
          <option value="Completed">Completed</option>
          <option value="In Progress">In Progress</option>
          <option value="Needs Escalation">Needs Escalation</option>
        </select>

        <div className="lg:col-span-2 flex items-center gap-1.5 min-w-0">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="min-w-0 flex-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-2 py-2 text-[11px] font-mono text-[#475569]"
            title="Date From"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="min-w-0 flex-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-2 py-2 text-[11px] font-mono text-[#475569]"
            title="Date To"
          />
        </div>
      </div>

      {/* Records Table */}
      <div className="rounded-[6px] border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-mono text-[#64748B] uppercase">
                <th className="py-3 px-4 font-semibold">Record / Date</th>
                <th className="py-3 px-4 font-semibold">Industry &amp; Asset</th>
                <th className="py-3 px-4 font-semibold">Problem Searched &amp; Equipment</th>
                <th className="py-3 px-4 font-semibold">Technician &amp; Glasses</th>
                <th className="py-3 px-4 font-semibold">HUD / Snaps</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold no-print">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {filteredRecords.map((rec) => (
                <tr
                  key={rec.id}
                  onClick={() => setSelectedRecord(rec)}
                  className="hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                >
                  <td className="py-3 px-4">
                    <div className="font-mono font-bold text-[#1E40AF]">
                      {rec.recordCode}
                    </div>
                    <div
                      className="text-[11px] font-mono text-[#64748B] mt-0.5"
                      suppressHydrationWarning
                    >
                      {rec.createdAt.slice(0, 10)}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#0F172A]">
                      {rec.industryName}
                    </div>
                    <div className="font-mono text-[11px] text-[#64748B]">
                      {rec.assetId}
                    </div>
                  </td>
                  <td className="py-3 px-4 max-w-xs">
                    <div className="font-semibold text-[#0F172A] truncate">
                      {rec.equipmentName}
                    </div>
                    <div className="text-[11px] text-[#475569] truncate">
                      Query: &ldquo;{rec.problemSearched}&rdquo;
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="text-[#0F172A]">{rec.technicianName}</div>
                    <div className="text-[11px] font-mono text-[#475569]">
                      {rec.glassesModel}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#475569]">
                    <div>{rec.instructionsSent.length} steps</div>
                    <div>{rec.snapshots.length} snaps</div>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`whitespace-nowrap inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${badgeStyle(
                        rec.status
                      )}`}
                    >
                      {rec.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 no-print">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedRecord(rec);
                      }}
                      className="px-2.5 py-1 rounded-[6px] border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] text-[#0F172A] font-mono text-[11px]"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
              {filteredRecords.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-xs text-[#64748B]"
                  >
                    No maintenance records match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Details Drawer */}
      {selectedRecord && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Maintenance Record Details"
          className="fixed inset-0 z-50 bg-[#0B0D10]/45 flex justify-end"
        >
          <div className="w-full max-w-2xl bg-white border-l border-[#E2E8F0] h-full overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
              <div>
                <div className="text-xs font-mono font-bold text-[#1E40AF]">
                  {selectedRecord.recordCode} // {selectedRecord.industryName}
                </div>
                <h2 className="text-lg font-bold text-[#0F172A] mt-1">
                  {selectedRecord.equipmentName}
                </h2>
                <div className="text-xs text-[#475569] mt-1 flex flex-wrap gap-3 font-mono">
                  <span>Asset: {selectedRecord.assetId}</span>
                  <span>Tech: {selectedRecord.technicianName}</span>
                  <span>{selectedRecord.durationMinutes} min</span>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close record details"
                onClick={() => setSelectedRecord(null)}
                className="p-1.5 rounded-[6px] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div>
                <div className="text-[10px] font-mono text-[#64748B]">
                  SEARCHED FAULT / PROBLEM
                </div>
                <div className="text-xs font-semibold text-[#0F172A] mt-0.5">
                  &ldquo;{selectedRecord.problemSearched}&rdquo;
                </div>
              </div>
              <select
                value={selectedRecord.status}
                onChange={(e) =>
                  handleStatusChange(
                    selectedRecord.id,
                    e.target.value as RecordStatus
                  )
                }
                className="bg-white border border-[#E2E8F0] rounded-[6px] px-3 py-1.5 text-xs font-semibold text-[#0F172A]"
              >
                <option value="Completed">Completed</option>
                <option value="In Progress">In Progress</option>
                <option value="Needs Escalation">Needs Escalation</option>
              </select>
            </div>

            <div className="space-y-2">
              <h3 className="text-[11px] font-mono uppercase tracking-wider text-[#0F172A] font-bold">
                Instructions Projected to {selectedRecord.glassesModel}
              </h3>
              {selectedRecord.instructionsSent.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  No HUD projections logged on this record.
                </p>
              ) : (
                <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-[6px]">
                  {selectedRecord.instructionsSent.map((inst) => (
                    <div key={inst.id} className="p-3 text-xs bg-white">
                      <div className="flex items-center justify-between font-mono text-[11px]">
                        <span className="font-bold text-[#0F172A]">
                          STEP {inst.step}/{inst.totalSteps} • {inst.title}
                        </span>
                        <span
                          className="text-[#64748B]"
                          suppressHydrationWarning
                        >
                          {inst.timestamp.slice(11, 19)} UTC
                        </span>
                      </div>
                      <p className="text-[#475569] mt-1">{inst.instruction}</p>
                      {inst.specs && (
                        <div className="text-[11px] font-mono text-[#EA580C] mt-1">
                          SPEC: {inst.specs}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedRecord.checklistResults.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-[11px] font-mono uppercase tracking-wider text-[#0F172A] font-bold">
                  Verification Checklist
                </h3>
                <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-[6px]">
                  {selectedRecord.checklistResults.map((c, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-3 py-2 text-xs bg-white"
                    >
                      <span className="flex items-center gap-2 text-[#0F172A]">
                        {c.passed ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5 text-[#DC2626]" />
                        )}
                        {c.item}
                      </span>
                      <span
                        className={`font-mono text-[10px] font-bold ${
                          c.passed ? "text-[#15803D]" : "text-[#DC2626]"
                        }`}
                      >
                        {c.passed ? "PASS" : "FAIL"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedRecord.snapshots.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-[11px] font-mono uppercase tracking-wider text-[#0F172A] font-bold">
                  ESP32 Captured Snapshots
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {selectedRecord.snapshots.map((snap) => (
                    <div
                      key={snap.id}
                      className="rounded-[6px] border border-[#E2E8F0] overflow-hidden bg-[#F8FAFC]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={snap.dataUrl}
                        alt={snap.caption}
                        className="w-full h-32 object-cover"
                      />
                      <div className="p-2 text-[11px] text-[#475569] font-mono">
                        {snap.caption}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="text-[10px] font-mono text-[#64748B] mb-1">
                TECHNICIAN NOTES
              </div>
              <p className="text-xs text-[#0F172A] leading-relaxed">
                {selectedRecord.notes || "No notes recorded."}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Create Record Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-[#0B0D10]/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateRecord}
            className="w-full max-w-lg rounded-[6px] border border-[#E2E8F0] bg-white p-5 space-y-3 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h2 className="text-sm font-bold text-[#0F172A]">
                Log New Maintenance Inspection
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-[#64748B] hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={newIndustryId}
                onChange={(e) => setNewIndustryId(e.target.value)}
                className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-2.5 py-2 text-xs text-[#0F172A]"
              >
                {industries.map((ind) => (
                  <option key={ind.id} value={ind.id}>
                    {ind.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newAssetId}
                onChange={(e) => setNewAssetId(e.target.value)}
                placeholder="Asset ID (e.g. CNC-04)"
                className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-2.5 py-2 text-xs font-mono text-[#0F172A]"
              />
            </div>

            <input
              type="text"
              required
              value={newEquipment}
              onChange={(e) => setNewEquipment(e.target.value)}
              placeholder="Equipment Name *"
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-2.5 py-2 text-xs text-[#0F172A]"
            />

            <input
              type="text"
              required
              value={newProblem}
              onChange={(e) => setNewProblem(e.target.value)}
              placeholder="Problem / Fault Searched *"
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-2.5 py-2 text-xs text-[#0F172A]"
            />

            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={newTechnician}
                onChange={(e) => setNewTechnician(e.target.value)}
                placeholder="Technician *"
                className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-2.5 py-2 text-xs text-[#0F172A]"
              />
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as RecordStatus)}
                className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-2.5 py-2 text-xs text-[#0F172A]"
              >
                <option value="Completed">Completed</option>
                <option value="In Progress">In Progress</option>
                <option value="Needs Escalation">Needs Escalation</option>
              </select>
              <input
                type="number"
                min={1}
                value={newDuration}
                onChange={(e) => setNewDuration(Number(e.target.value))}
                placeholder="Min"
                className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-2.5 py-2 text-xs font-mono text-[#0F172A]"
              />
            </div>

            <textarea
              rows={3}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Technician findings & verification notes..."
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-2.5 py-2 text-xs text-[#0F172A]"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-3.5 py-2 rounded-[6px] border border-[#E2E8F0] text-xs text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-[6px] bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-xs"
              >
                Save Record
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
