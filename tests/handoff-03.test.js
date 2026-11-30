// tests/handoff-03.test.js — Tests for HANDOFF-03: Netlify DEMO masking, purge, and Blobs adapter
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const { buildEmulatorContext } = require("../local/server.js");
const { createBlobsStoreAdapter } = require("../runtime/stores/blobs.js");
const { loadBackend } = require("../runtime/loadBackend.js");

function createTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "bvm-h03-test-"));
}

function makeValidPayload(overrides = {}) {
  return Object.assign({
    action: "submit",
    submission_id: "a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d",
    app_version: "2026-09-25.1",
    kb_version: "2026-09-25",
    stream: "Science",
    district: "Kottayam",
    src: "direct",
    device: "desktop",
    duration_sec: 120,
    top1_id: "aiml",
    top1_pct: 85,
    top2_id: "cyber",
    top2_pct: 72,
    top3_id: "bca",
    top3_pct: 68,
    consent_report: true,
    consent_contact: true,
    name: "Arjun K. Nair",
    phone: "9876541234",
    consent_text_version: "2026-09-25.1"
  }, overrides);
}

test("HANDOFF-03: DEMO masking masks name to initials and phone to +91XXXXXX<last4>", (t) => {
  const tmpDir = createTempDir();
  const em = buildEmulatorContext(tmpDir);
  try {
    em.propertiesService.getScriptProperties().setProperty("ENV", "DEMO");
    em.context.CONFIG.FEATURES.leadCapture = true;

    const payload = makeValidPayload();
    const res = em.doPost({
      postData: {
        contents: JSON.stringify(payload)
      }
    });

    const parsed = JSON.parse(res.getContent());
    assert.equal(parsed.ok, true, "Submit should succeed: " + JSON.stringify(parsed));

    const ss = em.spreadsheetApp.getActiveSpreadsheet();
    const contactsSheet = ss.getSheetByName("Contacts");
    const values = contactsSheet.getDataRange().getValues();

    assert.equal(values.length, 2, "Should have 1 header row and 1 contact row");
    const contactRow = values[1];

    // Name should be initials: "Arjun K. Nair" -> "A.K.N."
    assert.equal(contactRow[1], "A.K.N.");
    // Phone should be masked: "9876541234" -> "+91XXXXXX1234"
    assert.equal(contactRow[2], "+91XXXXXX1234");
  } finally {
    em.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("HANDOFF-03: non-DEMO env (DEV/PROTOTYPE) does NOT mask name or phone", (t) => {
  const tmpDir = createTempDir();
  const em = buildEmulatorContext(tmpDir);
  try {
    em.propertiesService.getScriptProperties().setProperty("ENV", "DEV");
    em.context.CONFIG.FEATURES.leadCapture = true;

    const payload = makeValidPayload();
    const res = em.doPost({
      postData: {
        contents: JSON.stringify(payload)
      }
    });

    const parsed = JSON.parse(res.getContent());
    assert.equal(parsed.ok, true, "Submit should succeed: " + JSON.stringify(parsed));

    const ss = em.spreadsheetApp.getActiveSpreadsheet();
    const contactsSheet = ss.getSheetByName("Contacts");
    const values = contactsSheet.getDataRange().getValues();

    assert.equal(values.length, 2);
    const contactRow = values[1];

    // In DEV, original name and formatted phone must be preserved
    assert.equal(contactRow[1], "Arjun K. Nair");
    assert.equal(contactRow[2], "+919876541234");
  } finally {
    em.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("HANDOFF-03: DEMO auto-purge deletes responses and contacts older than 14 days", (t) => {
  const tmpDir = createTempDir();
  const em = buildEmulatorContext(tmpDir);
  try {
    em.propertiesService.getScriptProperties().setProperty("ENV", "DEMO");
    em.context.CONFIG.FEATURES.leadCapture = true;

    const ss = em.spreadsheetApp.getActiveSpreadsheet();
    const respSheet = ss.getSheetByName("Responses");
    const contactSheet = ss.getSheetByName("Contacts");

    const now = Date.now();
    const oldDate = new Date(now - 20 * 24 * 60 * 60 * 1000).toISOString();
    const recentDate = new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString();

    // Legacy format for appendRow: [submitted_at, submission_id, app_ver, stream, top1, ...]
    respSheet.appendRow([oldDate, "00000000-0000-4000-8000-000000000001", "2026-09-25.1", "Science", "aiml", 90]);
    respSheet.appendRow([recentDate, "00000000-0000-4000-8000-000000000002", "2026-09-25.1", "Science", "aiml", 90]);

    contactSheet.appendRow(["00000000-0000-4000-8000-000000000001", "O.L.D.", "+91XXXXXX0000", "Kottayam", true, "v1", oldDate, "NEW"]);
    contactSheet.appendRow(["00000000-0000-4000-8000-000000000002", "R.C.T.", "+91XXXXXX1111", "Kottayam", true, "v1", recentDate, "NEW"]);

    assert.equal(respSheet.getDataRange().getValues().length, 3); // header + 2
    assert.equal(contactSheet.getDataRange().getValues().length, 3);

    // Call purgeOldDemoRows
    em.context.Store.purgeOldDemoRows(new Date(now), 14);

    const respValuesAfter = respSheet.getDataRange().getValues();
    const contactValuesAfter = contactSheet.getDataRange().getValues();

    // Only recent row should remain (+ header)
    assert.equal(respValuesAfter.length, 2);
    assert.equal(respValuesAfter[1][0], "00000000-0000-4000-8000-000000000002");

    assert.equal(contactValuesAfter.length, 2);
    assert.equal(contactValuesAfter[1][0], "00000000-0000-4000-8000-000000000002");
  } finally {
    em.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("HANDOFF-03: non-DEMO env does not auto-purge old rows on submit", (t) => {
  const tmpDir = createTempDir();
  const em = buildEmulatorContext(tmpDir);
  try {
    em.propertiesService.getScriptProperties().setProperty("ENV", "DEV");
    em.context.CONFIG.FEATURES.leadCapture = true;

    const ss = em.spreadsheetApp.getActiveSpreadsheet();
    const respSheet = ss.getSheetByName("Responses");

    const oldDate = new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString();
    respSheet.appendRow([oldDate, "00000000-0000-4000-8000-000000000001", "2026-09-25.1", "Science", "aiml", 90]);

    // Perform a new submission in DEV
    const payload = makeValidPayload({
      submission_id: "00000000-0000-4000-8000-000000000002"
    });
    const res = em.doPost({
      postData: {
        contents: JSON.stringify(payload)
      }
    });
    assert.equal(JSON.parse(res.getContent()).ok, true);

    const values = respSheet.getDataRange().getValues();
    // In DEV, old row must still be present! Total rows = header + old + new = 3
    assert.equal(values.length, 3);
    assert.equal(values[1][0], "00000000-0000-4000-8000-000000000001");
  } finally {
    em.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("HANDOFF-03: Blobs store adapter works with loadBackend in-memory", (t) => {
  const blobsAdapter = createBlobsStoreAdapter({
    name: "test-compass-store"
  });

  const backend = loadBackend(blobsAdapter);
  backend.propertiesService.getScriptProperties().setProperty("ENV", "DEMO");
  backend.context.CONFIG.FEATURES.leadCapture = true;

  const payload = makeValidPayload({
    submission_id: "12345678-1234-4234-8234-1234567890ab",
    name: "Lakshmi Priya",
    phone: "9447123456",
    district: "Ernakulam"
  });

  const res = backend.doPost({
    postData: {
      contents: JSON.stringify(payload)
    }
  });

  const parsed = JSON.parse(res.getContent());
  assert.equal(parsed.ok, true, "Submit should succeed: " + JSON.stringify(parsed));

  const contactsSheet = backend.spreadsheetApp.getActiveSpreadsheet().getSheetByName("Contacts");
  const values = contactsSheet.getDataRange().getValues();
  assert.equal(values.length, 2);

  const contactRow = values[1];
  // Lakshmi Priya -> L.P.
  assert.equal(contactRow[1], "L.P.");
  // 9447123456 -> +91XXXXXX3456
  assert.equal(contactRow[2], "+91XXXXXX3456");
});
