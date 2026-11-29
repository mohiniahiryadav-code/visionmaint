import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  BUILTIN_INDUSTRIES,
  BUILTIN_MAINTENANCE_RECORDS,
  BUILTIN_REPAIR_GUIDES,
  BUILTIN_SMART_GLASSES,
} from "./seed-data";
import type {
  Industry,
  MaintenanceRecord,
  RepairGuide,
  SmartGlassesModel,
} from "@/types";

interface MemoryStore {
  industries: Industry[];
  guides: RepairGuide[];
  glasses: SmartGlassesModel[];
  records: MaintenanceRecord[];
}

declare global {
  // eslint-disable-next-line no-var
  var __glassopsDb: DatabaseSync | null | undefined;
  // eslint-disable-next-line no-var
  var __glassopsMemoryStore: MemoryStore | undefined;
}

function getMemoryStore(): MemoryStore {
  if (!globalThis.__glassopsMemoryStore) {
    globalThis.__glassopsMemoryStore = {
      industries: structuredClone(BUILTIN_INDUSTRIES),
      guides: structuredClone(BUILTIN_REPAIR_GUIDES),
      glasses: structuredClone(BUILTIN_SMART_GLASSES),
      records: structuredClone(BUILTIN_MAINTENANCE_RECORDS),
    };
  }
  return globalThis.__glassopsMemoryStore;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS industries (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      shortName TEXT NOT NULL,
      description TEXT NOT NULL,
      iconName TEXT NOT NULL,
      accentColor TEXT NOT NULL,
      complianceStandard TEXT NOT NULL,
      safetyChecklist TEXT NOT NULL,
      equipmentCategories TEXT NOT NULL,
      isCustom INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS repair_guides (
      id TEXT PRIMARY KEY,
      industryId TEXT NOT NULL,
      title TEXT NOT NULL,
      equipmentName TEXT NOT NULL,
      faultCode TEXT NOT NULL,
      keywords TEXT NOT NULL,
      severity TEXT NOT NULL,
      estimatedMinutes INTEGER NOT NULL,
      toolsRequired TEXT NOT NULL,
      safetyWarnings TEXT NOT NULL,
      steps TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS smart_glasses (
      id TEXT PRIMARY KEY,
      industryId TEXT NOT NULL,
      industryName TEXT NOT NULL,
      modelName TEXT NOT NULL,
      tagline TEXT NOT NULL,
      tier TEXT NOT NULL,
      totalCost INTEGER NOT NULL,
      weightGrams INTEGER NOT NULL,
      batteryHours INTEGER NOT NULL,
      ipRating TEXT NOT NULL,
      displaySpecs TEXT NOT NULL,
      cameraSpecs TEXT NOT NULL,
      computeSpecs TEXT NOT NULL,
      audioCommsSpecs TEXT NOT NULL,
      protectionSpecs TEXT NOT NULL,
      certifications TEXT NOT NULL,
      elements TEXT NOT NULL,
      recommendedUseCase TEXT NOT NULL,
      isCustom INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS maintenance_records (
      id TEXT PRIMARY KEY,
      recordCode TEXT UNIQUE NOT NULL,
      industryId TEXT NOT NULL,
      industryName TEXT NOT NULL,
      assetId TEXT NOT NULL,
      equipmentName TEXT NOT NULL,
      problemSearched TEXT NOT NULL,
      repairGuideId TEXT,
      technicianName TEXT NOT NULL,
      glassesModel TEXT NOT NULL,
      status TEXT NOT NULL,
      durationMinutes INTEGER NOT NULL,
      instructionsSent TEXT NOT NULL,
      checklistResults TEXT NOT NULL,
      snapshots TEXT NOT NULL,
      notes TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
  `);
}

export function seedDatabase(db: DatabaseSync, force = false) {
  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM industries").get() as {
    cnt: number;
  };
  if (countRow.cnt > 0 && !force) {
    // Sync built-in smart_glasses pricing if legacy USD rows remain in SQLite
    const outdated = db
      .prepare("SELECT COUNT(*) as cnt FROM smart_glasses WHERE isCustom = 0 AND totalCost < 5000")
      .get() as { cnt: number };
    if (outdated.cnt > 0) {
      const updateStmt = db.prepare(
        "UPDATE smart_glasses SET totalCost = ?, elements = ? WHERE id = ? AND isCustom = 0"
      );
      for (const gl of BUILTIN_SMART_GLASSES) {
        updateStmt.run(gl.totalCost, JSON.stringify(gl.elements), gl.id);
      }
    }
    return;
  }

  if (force) {
    db.exec(`
      DELETE FROM maintenance_records;
      DELETE FROM smart_glasses;
      DELETE FROM repair_guides;
      DELETE FROM industries;
    `);
  }

  const insertIndustry = db.prepare(`
    INSERT OR REPLACE INTO industries (
      id, slug, name, shortName, description, iconName, accentColor,
      complianceStandard, safetyChecklist, equipmentCategories, isCustom, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const ind of BUILTIN_INDUSTRIES) {
    insertIndustry.run(
      ind.id,
      ind.slug,
      ind.name,
      ind.shortName,
      ind.description,
      ind.iconName,
      ind.accentColor,
      ind.complianceStandard,
      JSON.stringify(ind.safetyChecklist),
      JSON.stringify(ind.equipmentCategories),
      ind.isCustom ? 1 : 0,
      ind.createdAt
    );
  }

  const insertGuide = db.prepare(`
    INSERT OR REPLACE INTO repair_guides (
      id, industryId, title, equipmentName, faultCode, keywords,
      severity, estimatedMinutes, toolsRequired, safetyWarnings, steps, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const g of BUILTIN_REPAIR_GUIDES) {
    insertGuide.run(
      g.id,
      g.industryId,
      g.title,
      g.equipmentName,
      g.faultCode,
      JSON.stringify(g.keywords),
      g.severity,
      g.estimatedMinutes,
      JSON.stringify(g.toolsRequired),
      JSON.stringify(g.safetyWarnings),
      JSON.stringify(g.steps),
      g.createdAt
    );
  }

  const insertGlasses = db.prepare(`
    INSERT OR REPLACE INTO smart_glasses (
      id, industryId, industryName, modelName, tagline, tier, totalCost,
      weightGrams, batteryHours, ipRating, displaySpecs, cameraSpecs,
      computeSpecs, audioCommsSpecs, protectionSpecs, certifications,
      elements, recommendedUseCase, isCustom, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const gl of BUILTIN_SMART_GLASSES) {
    insertGlasses.run(
      gl.id,
      gl.industryId,
      gl.industryName,
      gl.modelName,
      gl.tagline,
      gl.tier,
      gl.totalCost,
      gl.weightGrams,
      gl.batteryHours,
      gl.ipRating,
      gl.displaySpecs,
      gl.cameraSpecs,
      gl.computeSpecs,
      gl.audioCommsSpecs,
      gl.protectionSpecs,
      JSON.stringify(gl.certifications),
      JSON.stringify(gl.elements),
      gl.recommendedUseCase,
      gl.isCustom ? 1 : 0,
      gl.createdAt
    );
  }

  const insertRecord = db.prepare(`
    INSERT OR REPLACE INTO maintenance_records (
      id, recordCode, industryId, industryName, assetId, equipmentName,
      problemSearched, repairGuideId, technicianName, glassesModel, status,
      durationMinutes, instructionsSent, checklistResults, snapshots, notes,
      createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const rec of BUILTIN_MAINTENANCE_RECORDS) {
    insertRecord.run(
      rec.id,
      rec.recordCode,
      rec.industryId,
      rec.industryName,
      rec.assetId,
      rec.equipmentName,
      rec.problemSearched,
      rec.repairGuideId ?? null,
      rec.technicianName,
      rec.glassesModel,
      rec.status,
      rec.durationMinutes,
      JSON.stringify(rec.instructionsSent),
      JSON.stringify(rec.checklistResults),
      JSON.stringify(rec.snapshots),
      rec.notes,
      rec.createdAt,
      rec.updatedAt
    );
  }
}

export function getDb(): DatabaseSync | null {
  if (globalThis.__glassopsDb !== undefined) {
    return globalThis.__glassopsDb;
  }

  const candidateDirs = process.env.VERCEL
    ? [path.join(os.tmpdir(), "visionmaint")]
    : [path.join(process.cwd(), "data"), path.join(os.tmpdir(), "visionmaint")];

  for (const dir of candidateDirs) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const dbPath = path.join(dir, "glassops.db");
      const db = new DatabaseSync(dbPath);
      initSchema(db);
      seedDatabase(db, false);
      globalThis.__glassopsDb = db;
      return db;
    } catch {
      // Try next writable location or fall back to in-memory store
    }
  }

  globalThis.__glassopsDb = null;
  getMemoryStore();
  return null;
}

export function listIndustries(): Industry[] {
  const db = getDb();
  if (!db) {
    return getMemoryStore().industries;
  }
  const rows = db
    .prepare("SELECT * FROM industries ORDER BY isCustom ASC, createdAt ASC")
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    shortName: String(r.shortName),
    description: String(r.description),
    iconName: String(r.iconName),
    accentColor: String(r.accentColor),
    complianceStandard: String(r.complianceStandard),
    safetyChecklist: JSON.parse(String(r.safetyChecklist)),
    equipmentCategories: JSON.parse(String(r.equipmentCategories)),
    isCustom: Boolean(r.isCustom),
    createdAt: String(r.createdAt),
  }));
}

export function createIndustry(input: Omit<Industry, "id" | "createdAt">): Industry {
  const db = getDb();
  const id = `ind-custom-${Date.now()}`;
  const createdAt = new Date().toISOString();
  const baseSlug =
    input.slug ||
    input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

  const created: Industry = {
    ...input,
    id,
    slug,
    isCustom: true,
    createdAt,
  };

  if (!db) {
    getMemoryStore().industries.push(created);
    return created;
  }

  db.prepare(`
    INSERT INTO industries (
      id, slug, name, shortName, description, iconName, accentColor,
      complianceStandard, safetyChecklist, equipmentCategories, isCustom, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    created.id,
    created.slug,
    created.name,
    created.shortName || created.name,
    created.description,
    created.iconName || "Cpu",
    created.accentColor || "#1D4E78",
    created.complianceStandard || "ISO / OSHA Custom",
    JSON.stringify(created.safetyChecklist ?? []),
    JSON.stringify(created.equipmentCategories ?? []),
    1,
    created.createdAt
  );

  return created;
}

export function listRepairGuides(industryId?: string, query?: string): RepairGuide[] {
  const db = getDb();
  let guides: RepairGuide[];

  if (!db) {
    const all = getMemoryStore().guides;
    guides = industryId ? all.filter((g) => g.industryId === industryId) : all;
  } else {
    const rows = industryId
      ? (db
          .prepare("SELECT * FROM repair_guides WHERE industryId = ? ORDER BY createdAt DESC")
          .all(industryId) as Record<string, unknown>[])
      : (db
          .prepare("SELECT * FROM repair_guides ORDER BY createdAt DESC")
          .all() as Record<string, unknown>[]);

    guides = rows.map((r) => ({
      id: String(r.id),
      industryId: String(r.industryId),
      title: String(r.title),
      equipmentName: String(r.equipmentName),
      faultCode: String(r.faultCode),
      keywords: JSON.parse(String(r.keywords)),
      severity: String(r.severity) as RepairGuide["severity"],
      estimatedMinutes: Number(r.estimatedMinutes),
      toolsRequired: JSON.parse(String(r.toolsRequired)),
      safetyWarnings: JSON.parse(String(r.safetyWarnings)),
      steps: JSON.parse(String(r.steps)),
      createdAt: String(r.createdAt),
    }));
  }

  if (!query || !query.trim()) {
    return guides;
  }

  const terms = query.toLowerCase().trim().split(/\s+/);
  return guides.filter((g) => {
    const haystack = [
      g.title,
      g.equipmentName,
      g.faultCode,
      ...g.keywords,
      ...g.steps.map((s) => `${s.title} ${s.instruction}`),
    ]
      .join(" ")
      .toLowerCase();
    return terms.every((t) => haystack.includes(t));
  });
}

export function createRepairGuide(
  input: Omit<RepairGuide, "id" | "createdAt">
): RepairGuide {
  const db = getDb();
  const id = `guide-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const createdAt = new Date().toISOString();
  const created: RepairGuide = { ...input, id, createdAt };

  if (!db) {
    getMemoryStore().guides.unshift(created);
    return created;
  }

  db.prepare(`
    INSERT INTO repair_guides (
      id, industryId, title, equipmentName, faultCode, keywords,
      severity, estimatedMinutes, toolsRequired, safetyWarnings, steps, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.industryId,
    input.title,
    input.equipmentName,
    input.faultCode,
    JSON.stringify(input.keywords ?? []),
    input.severity || "CAUTION",
    input.estimatedMinutes || 20,
    JSON.stringify(input.toolsRequired ?? []),
    JSON.stringify(input.safetyWarnings ?? []),
    JSON.stringify(input.steps ?? []),
    createdAt
  );

  return created;
}

export function listSmartGlasses(industryId?: string): SmartGlassesModel[] {
  const db = getDb();
  if (!db) {
    const all = getMemoryStore().glasses;
    return industryId ? all.filter((g) => g.industryId === industryId) : all;
  }

  const rows = industryId
    ? (db
        .prepare("SELECT * FROM smart_glasses WHERE industryId = ? ORDER BY isCustom ASC, totalCost ASC")
        .all(industryId) as Record<string, unknown>[])
    : (db
        .prepare("SELECT * FROM smart_glasses ORDER BY isCustom ASC, createdAt ASC")
        .all() as Record<string, unknown>[]);

  return rows.map((r) => ({
    id: String(r.id),
    industryId: String(r.industryId),
    industryName: String(r.industryName),
    modelName: String(r.modelName),
    tagline: String(r.tagline),
    tier: String(r.tier) as SmartGlassesModel["tier"],
    totalCost: Number(r.totalCost),
    weightGrams: Number(r.weightGrams),
    batteryHours: Number(r.batteryHours),
    ipRating: String(r.ipRating),
    displaySpecs: String(r.displaySpecs),
    cameraSpecs: String(r.cameraSpecs),
    computeSpecs: String(r.computeSpecs),
    audioCommsSpecs: String(r.audioCommsSpecs),
    protectionSpecs: String(r.protectionSpecs),
    certifications: JSON.parse(String(r.certifications)),
    elements: JSON.parse(String(r.elements)),
    recommendedUseCase: String(r.recommendedUseCase),
    isCustom: Boolean(r.isCustom),
    createdAt: String(r.createdAt),
  }));
}

export function createSmartGlasses(
  input: Omit<SmartGlassesModel, "id" | "createdAt">
): SmartGlassesModel {
  const db = getDb();
  const id = `gl-custom-${Date.now()}`;
  const createdAt = new Date().toISOString();
  const created: SmartGlassesModel = {
    ...input,
    id,
    isCustom: true,
    createdAt,
  };

  if (!db) {
    getMemoryStore().glasses.push(created);
    return created;
  }

  db.prepare(`
    INSERT INTO smart_glasses (
      id, industryId, industryName, modelName, tagline, tier, totalCost,
      weightGrams, batteryHours, ipRating, displaySpecs, cameraSpecs,
      computeSpecs, audioCommsSpecs, protectionSpecs, certifications,
      elements, recommendedUseCase, isCustom, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.industryId,
    input.industryName,
    input.modelName,
    input.tagline,
    input.tier || "Custom",
    input.totalCost,
    input.weightGrams || 78,
    input.batteryHours || 7,
    input.ipRating || "IP65",
    input.displaySpecs,
    input.cameraSpecs,
    input.computeSpecs,
    input.audioCommsSpecs,
    input.protectionSpecs,
    JSON.stringify(input.certifications ?? []),
    JSON.stringify(input.elements ?? []),
    input.recommendedUseCase,
    1,
    createdAt
  );

  return created;
}

export function listMaintenanceRecords(filters?: {
  industryId?: string;
  status?: string;
  query?: string;
}): MaintenanceRecord[] {
  const db = getDb();
  let records: MaintenanceRecord[];

  if (!db) {
    records = [...getMemoryStore().records];
  } else {
    const rows = db
      .prepare("SELECT * FROM maintenance_records ORDER BY createdAt DESC")
      .all() as Record<string, unknown>[];

    records = rows.map((r) => ({
      id: String(r.id),
      recordCode: String(r.recordCode),
      industryId: String(r.industryId),
      industryName: String(r.industryName),
      assetId: String(r.assetId),
      equipmentName: String(r.equipmentName),
      problemSearched: String(r.problemSearched),
      repairGuideId: r.repairGuideId ? String(r.repairGuideId) : null,
      technicianName: String(r.technicianName),
      glassesModel: String(r.glassesModel),
      status: String(r.status) as MaintenanceRecord["status"],
      durationMinutes: Number(r.durationMinutes),
      instructionsSent: JSON.parse(String(r.instructionsSent)),
      checklistResults: JSON.parse(String(r.checklistResults)),
      snapshots: JSON.parse(String(r.snapshots)),
      notes: String(r.notes),
      createdAt: String(r.createdAt),
      updatedAt: String(r.updatedAt),
    }));
  }

  if (filters?.industryId && filters.industryId !== "all") {
    records = records.filter((r) => r.industryId === filters.industryId);
  }
  if (filters?.status && filters.status !== "all") {
    records = records.filter((r) => r.status === filters.status);
  }
  if (filters?.query && filters.query.trim()) {
    const q = filters.query.toLowerCase().trim();
    records = records.filter((r) =>
      [
        r.recordCode,
        r.assetId,
        r.equipmentName,
        r.problemSearched,
        r.technicianName,
        r.glassesModel,
        r.notes,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }

  return records;
}

export function createMaintenanceRecord(
  input: Omit<MaintenanceRecord, "id" | "recordCode" | "createdAt" | "updatedAt">
): MaintenanceRecord {
  const db = getDb();
  const id = `rec-${Date.now()}`;
  const now = new Date().toISOString();
  const recordCode = `MNT-2026-${Math.floor(1100 + Math.random() * 8800)}`;
  const created: MaintenanceRecord = {
    ...input,
    id,
    recordCode,
    createdAt: now,
    updatedAt: now,
  };

  if (!db) {
    getMemoryStore().records.unshift(created);
    return created;
  }

  db.prepare(`
    INSERT INTO maintenance_records (
      id, recordCode, industryId, industryName, assetId, equipmentName,
      problemSearched, repairGuideId, technicianName, glassesModel, status,
      durationMinutes, instructionsSent, checklistResults, snapshots, notes,
      createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    recordCode,
    input.industryId,
    input.industryName,
    input.assetId,
    input.equipmentName,
    input.problemSearched,
    input.repairGuideId ?? null,
    input.technicianName,
    input.glassesModel,
    input.status || "Completed",
    input.durationMinutes || 15,
    JSON.stringify(input.instructionsSent ?? []),
    JSON.stringify(input.checklistResults ?? []),
    JSON.stringify(input.snapshots ?? []),
    input.notes || "",
    now,
    now
  );

  return created;
}

export function updateMaintenanceRecord(
  id: string,
  patch: Partial<
    Pick<
      MaintenanceRecord,
      "status" | "notes" | "durationMinutes" | "instructionsSent" | "snapshots" | "checklistResults"
    >
  >
): MaintenanceRecord | null {
  const db = getDb();
  if (!db) {
    const store = getMemoryStore();
    const idx = store.records.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    store.records[idx] = {
      ...store.records[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    return store.records[idx];
  }

  const existing = listMaintenanceRecords().find((r) => r.id === id);
  if (!existing) return null;

  const updated: MaintenanceRecord = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  db.prepare(`
    UPDATE maintenance_records
    SET status = ?, notes = ?, durationMinutes = ?,
        instructionsSent = ?, checklistResults = ?, snapshots = ?, updatedAt = ?
    WHERE id = ?
  `).run(
    updated.status,
    updated.notes,
    updated.durationMinutes,
    JSON.stringify(updated.instructionsSent),
    JSON.stringify(updated.checklistResults),
    JSON.stringify(updated.snapshots),
    updated.updatedAt,
    id
  );

  return updated;
}
