import assert from "node:assert/strict";
import test from "node:test";
import {
  createIndustry,
  createMaintenanceRecord,
  listIndustries,
  listMaintenanceRecords,
  listRepairGuides,
  listSmartGlasses,
  updateMaintenanceRecord,
} from "../src/lib/db";
import {
  clearHudDisplay,
  pushHudInstruction,
  updateHudDisplaySettings,
} from "../src/lib/hud-hub";

test("seeded database contains 7 industries, 7 smart glasses, and 15+ records", () => {
  const industries = listIndustries();
  assert.ok(industries.length >= 7, "Expected at least 7 built-in industries");

  const glasses = listSmartGlasses();
  assert.ok(glasses.length >= 7, "Expected at least 7 smart glasses models");
  for (const g of glasses) {
    const sum = g.elements.reduce((acc, el) => acc + el.cost, 0);
    assert.equal(g.totalCost, sum, `${g.modelName} BOM sum must equal totalCost`);
    if (!g.isCustom) {
      assert.ok(g.totalCost <= 15000, `${g.modelName} cost (₹${g.totalCost}) must not exceed ₹15,000`);
    }
  }

  const records = listMaintenanceRecords();
  assert.ok(records.length >= 15, "Expected 15+ seeded maintenance records");
});

test("repair guide search matches domain fault codes and symptoms", () => {
  const obd = listRepairGuides(undefined, "OBD P0300");
  assert.ok(obd.length >= 1, "Should find OBD P0300 guide");

  const o2 = listRepairGuides("ind-medical", "ventilator O2");
  assert.ok(o2.length >= 1, "Should find ventilator O2 guide");

  const pitch = listRepairGuides("ind-windmill", "pitch actuator");
  assert.ok(pitch.length >= 1, "Should find wind pitch actuator guide");

  const cnc = listRepairGuides("ind-manufacturing", "CNC spindle");
  assert.ok(cnc.length >= 1, "Should find CNC spindle guide");
});

test("HUD push, settings update, and clear work cleanly", () => {
  const state = pushHudInstruction({
    step: 2,
    totalSteps: 4,
    title: "Torque Busbar Bolt",
    instruction: "Torque M6 busbar to 9.0 Nm with insulated wrench.",
    warningLevel: "CRITICAL",
    specs: "9.0 Nm",
    source: "custom",
  });
  assert.equal(state.active, true);
  assert.equal(state.highlightedWarning, true);
  assert.equal(state.currentPayload?.title, "Torque Busbar Bolt");

  const updated = updateHudDisplaySettings({
    overlayOpacity: 0.75,
    nightThermalFilter: "thermal",
  });
  assert.equal(updated.overlayOpacity, 0.75);
  assert.equal(updated.nightThermalFilter, "thermal");

  const cleared = clearHudDisplay();
  assert.equal(cleared.active, false);
  assert.equal(cleared.currentPayload, null);
});

test("custom industry and maintenance record persistence", () => {
  const ind = createIndustry({
    slug: "marine-test",
    name: "Marine Propulsion Test",
    shortName: "Marine",
    description: "Test custom marine industry",
    iconName: "Zap",
    accentColor: "#22d3ee",
    complianceStandard: "IMO / ABS",
    safetyChecklist: ["Verify bilge isolation"],
    equipmentCategories: ["Azimuth Thruster"],
    isCustom: true,
  });
  assert.ok(ind.id.startsWith("ind-custom-"));

  const rec = createMaintenanceRecord({
    industryId: ind.id,
    industryName: ind.name,
    assetId: "SHIP-THR-01",
    equipmentName: "Azimuth Thruster",
    problemSearched: "thruster seal oil",
    technicianName: "Test Engineer",
    glassesModel: "Marine AR Pro",
    status: "In Progress",
    durationMinutes: 12,
    instructionsSent: [],
    checklistResults: [],
    snapshots: [],
    notes: "Initial test log",
  });
  assert.ok(rec.recordCode.startsWith("MNT-2026-"));

  const patched = updateMaintenanceRecord(rec.id, { status: "Completed" });
  assert.equal(patched?.status, "Completed");
});
