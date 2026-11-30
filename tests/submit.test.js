// tests/submit.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { buildEmulatorContext } = require("../local/server.js");

test("submit action validation, persistence and privacy rules", async (t) => {
  const tmpDataDir = path.join(os.tmpdir(), "tmp_submit_data_" + Date.now() + "_" + process.pid);
  const em = buildEmulatorContext(tmpDataDir);

  await t.test("submit with no consent drops name/phone, writes Responses only, no PII in local/data", () => {
    const payload = {
      action: "submit",
      submission_id: "11111111-1111-4111-8111-111111111111",
      app_version: "2026-09-25.1",
      stream: "Science",
      top1_id: "aiml",
      top1_pct: 90,
      top2_id: "cyber",
      top2_pct: 85,
      consent_report: false,
      consent_contact: false,
      name: "Secret Person",
      phone: "9876543210",
      district: "Kottayam"
    };

    const out = em.doPost({
      postData: { contents: JSON.stringify(payload), type: "text/plain" }
    });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, true);

    // Verify Responses.csv exists and has the row
    const respCsv = fs.readFileSync(path.join(tmpDataDir, "Responses.csv"), "utf8");
    assert.match(respCsv, /11111111-1111-4111-8111-111111111111/);
    assert.match(respCsv, /aiml/);

    // Verify Contacts.csv does not contain the row
    const contPath = path.join(tmpDataDir, "Contacts.csv");
    const contCsv = fs.existsSync(contPath) ? fs.readFileSync(contPath, "utf8") : "";
    assert.doesNotMatch(contCsv, /11111111-1111-4111-8111-111111111111/);

    // Verify neither Secret Person nor 9876543210 is anywhere in tmpDataDir files
    const allFiles = fs.readdirSync(tmpDataDir);
    for (const f of allFiles) {
      const content = fs.readFileSync(path.join(tmpDataDir, f), "utf8");
      assert.doesNotMatch(content, /Secret Person/);
      assert.doesNotMatch(content, /9876543210/);
    }
  });

  await t.test("HANDOFF-06: default leadCapture=false drops name/phone even with consent=true, writes no Contacts row", () => {
    assert.strictEqual(em.context.CONFIG.FEATURES.leadCapture, false);
    const payload = {
      action: "submit",
      submission_id: "aaaaaaaa-0000-4000-8000-000000000001",
      app_version: "2026-09-25.1",
      stream: "Commerce",
      top1_id: "bba",
      top1_pct: 90,
      consent_report: true,
      consent_contact: true,
      name: "Sneha Nair",
      phone: "9847123456",
      district: "Kottayam"
    };

    const out = em.doPost({
      postData: { contents: JSON.stringify(payload), type: "text/plain" }
    });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, true);

    const contPath = path.join(tmpDataDir, "Contacts.csv");
    const contCsv = fs.existsSync(contPath) ? fs.readFileSync(contPath, "utf8") : "";
    assert.doesNotMatch(contCsv, /aaaaaaaa-0000-4000-8000-000000000001/);
    assert.doesNotMatch(contCsv, /Sneha Nair/);
    assert.doesNotMatch(contCsv, /9847123456/);

    const respCsv = fs.readFileSync(path.join(tmpDataDir, "Responses.csv"), "utf8");
    assert.match(respCsv, /aaaaaaaa-0000-4000-8000-000000000001/);
    assert.doesNotMatch(respCsv, /Sneha Nair/);
    assert.doesNotMatch(respCsv, /9847123456/);
  });

  await t.test("submit with A only -> Contacts row with DO_NOT_CONTACT (leadCapture=true)", () => {
    em.context.CONFIG.FEATURES.leadCapture = true;
    try {
      const payload = {
        action: "submit",
        submission_id: "22222222-2222-4222-8222-222222222222",
        app_version: "2026-09-25.1",
        stream: "Commerce",
        top1_id: "bba",
        top1_pct: 88,
        consent_report: true,
        consent_contact: false,
        name: "Alice A",
        phone: "9847111222",
        district: "Kottayam"
      };

      const out = em.doPost({
        postData: { contents: JSON.stringify(payload), type: "text/plain" }
      });
      const res = JSON.parse(out.getContent());
      assert.strictEqual(res.ok, true);

      const contCsv = fs.readFileSync(path.join(tmpDataDir, "Contacts.csv"), "utf8");
      assert.match(contCsv, /22222222-2222-4222-8222-222222222222/);
      assert.match(contCsv, /Alice A/);
      assert.match(contCsv, /\+919847111222/);
      assert.match(contCsv, /DO_NOT_CONTACT/);
    } finally {
      em.context.CONFIG.FEATURES.leadCapture = false;
    }
  });

  await t.test("submit with A and B -> Contacts row with NEW (leadCapture=true)", () => {
    em.context.CONFIG.FEATURES.leadCapture = true;
    try {
      const payload = {
        action: "submit",
        submission_id: "33333333-3333-4333-8333-333333333333",
        app_version: "2026-09-25.1",
        stream: "Commerce",
        top1_id: "bba",
        top1_pct: 85,
        consent_report: true,
        consent_contact: true,
        name: "Bob B",
        phone: "9847333444",
        district: "Kottayam"
      };

      const out = em.doPost({
        postData: { contents: JSON.stringify(payload), type: "text/plain" }
      });
      const res = JSON.parse(out.getContent());
      assert.strictEqual(res.ok, true);

      const contCsv = fs.readFileSync(path.join(tmpDataDir, "Contacts.csv"), "utf8");
      assert.match(contCsv, /33333333-3333-4333-8333-333333333333/);
      assert.match(contCsv, /Bob B/);
      assert.match(contCsv, /NEW/);
    } finally {
      em.context.CONFIG.FEATURES.leadCapture = false;
    }
  });

  await t.test("submit with B without A -> B is ignored and no Contacts row written (leadCapture=true)", () => {
    em.context.CONFIG.FEATURES.leadCapture = true;
    try {
      const payload = {
        action: "submit",
        submission_id: "44444444-4444-4444-8444-444444444444",
        app_version: "2026-09-25.1",
        stream: "Humanities",
        top1_id: "vc",
        top1_pct: 80,
        consent_report: false,
        consent_contact: true, // Should be ignored
        name: "Charlie C",
        phone: "9847555666",
        district: "Ernakulam"
      };

      const out = em.doPost({
        postData: { contents: JSON.stringify(payload), type: "text/plain" }
      });
      const res = JSON.parse(out.getContent());
      assert.strictEqual(res.ok, true);

      const contCsv = fs.existsSync(path.join(tmpDataDir, "Contacts.csv")) ? fs.readFileSync(path.join(tmpDataDir, "Contacts.csv"), "utf8") : "";
      assert.doesNotMatch(contCsv, /44444444-4444-4444-8444-444444444444/);
      assert.doesNotMatch(contCsv, /Charlie C/);
    } finally {
      em.context.CONFIG.FEATURES.leadCapture = false;
    }
  });

  await t.test('formula injection: name =HYPERLINK("x") stored with leading single-quote (leadCapture=true)', () => {
    em.context.CONFIG.FEATURES.leadCapture = true;
    try {
      const payload = {
        action: "submit",
        submission_id: "55555555-5555-4555-8555-555555555555",
        app_version: "2026-09-25.1",
        stream: "Science",
        top1_id: "aiml",
        top1_pct: 90,
        consent_report: true,
        consent_contact: false,
        name: '=HYPERLINK("x")',
        phone: "9847999888"
      };

      const out = em.doPost({
        postData: { contents: JSON.stringify(payload), type: "text/plain" }
      });
      const res = JSON.parse(out.getContent());
      assert.strictEqual(res.ok, true);

      const contCsv = fs.readFileSync(path.join(tmpDataDir, "Contacts.csv"), "utf8");
      assert.match(contCsv, /'=HYPERLINK\(""x""\)/);
    } finally {
      em.context.CONFIG.FEATURES.leadCapture = false;
    }
  });

  await t.test("honeypot filled -> returns {ok: true} and nothing stored", () => {
    const prevRespCsv = fs.readFileSync(path.join(tmpDataDir, "Responses.csv"), "utf8");
    const payload = {
      action: "submit",
      submission_id: "66666666-6666-4666-8666-666666666666",
      app_version: "2026-09-25.1",
      stream: "Science",
      top1_id: "aiml",
      top1_pct: 90,
      website: "http://spambot.xyz"
    };

    const out = em.doPost({
      postData: { contents: JSON.stringify(payload), type: "text/plain" }
    });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, true);

    const afterRespCsv = fs.readFileSync(path.join(tmpDataDir, "Responses.csv"), "utf8");
    assert.strictEqual(afterRespCsv, prevRespCsv);
  });

  await t.test("duplicate submission_id returns {ok: true, duplicate: true} and writes only one row", () => {
    const payload = {
      action: "submit",
      submission_id: "77777777-7777-4777-8777-777777777777",
      app_version: "2026-09-25.1",
      stream: "Commerce",
      top1_id: "bba",
      top1_pct: 82
    };

    const out1 = em.doPost({
      postData: { contents: JSON.stringify(payload), type: "text/plain" }
    });
    const res1 = JSON.parse(out1.getContent());
    assert.strictEqual(res1.ok, true);
    assert.strictEqual(res1.duplicate, undefined);

    const out2 = em.doPost({
      postData: { contents: JSON.stringify(payload), type: "text/plain" }
    });
    const res2 = JSON.parse(out2.getContent());
    assert.strictEqual(res2.ok, true);
    assert.strictEqual(res2.duplicate, true);

    const respCsv = fs.readFileSync(path.join(tmpDataDir, "Responses.csv"), "utf8");
    const matches = respCsv.match(/77777777-7777-4777-8777-777777777777/g);
    assert.strictEqual(matches.length, 1);
  });

  await t.test("lock unavailable -> busy, retry: true and no write", () => {
    em.lockService._setForceFail(true);
    const payload = {
      action: "submit",
      submission_id: "88888888-8888-4888-8888-888888888888",
      app_version: "2026-09-25.1",
      stream: "Science",
      top1_id: "aiml",
      top1_pct: 90
    };

    const out = em.doPost({
      postData: { contents: JSON.stringify(payload), type: "text/plain" }
    });
    const res = JSON.parse(out.getContent());
    assert.strictEqual(res.ok, false);
    assert.strictEqual(res.error, "busy");
    assert.strictEqual(res.retry, true);

    em.lockService._setForceFail(false);

    const respCsv = fs.readFileSync(path.join(tmpDataDir, "Responses.csv"), "utf8");
    assert.doesNotMatch(respCsv, /88888888-8888-4888-8888-888888888888/);
  });

  await t.test("rate cap: 121st submit in one minute -> rate_limited", () => {
    // Clear cache
    em.cacheService._clear();

    // Guard against minute-boundary turnover during the loop
    if (new Date().getSeconds() >= 56) {
      const start = Date.now();
      while (new Date().getSeconds() >= 56 && Date.now() - start < 5000) {}
    }
    const payload = {
      action: "submit",
      app_version: "2026-09-25.1",
      stream: "Science",
      top1_id: "aiml",
      top1_pct: 90
    };

    // Pre-fill 120 submissions
    for (let i = 0; i < 120; i++) {
      payload.submission_id = `99999999-0000-4000-8000-${String(i).padStart(12, "0")}`;
      const out = em.doPost({
        postData: { contents: JSON.stringify(payload), type: "text/plain" }
      });
      const res = JSON.parse(out.getContent());
      assert.strictEqual(res.ok, true, `Submission ${i} failed`);
    }

    // 121st submission
    payload.submission_id = "99999999-0000-4000-8000-000000000999";
    const out121 = em.doPost({
      postData: { contents: JSON.stringify(payload), type: "text/plain" }
    });
    const res121 = JSON.parse(out121.getContent());
    assert.strictEqual(res121.ok, false);
    assert.strictEqual(res121.error, "rate_limited");
    assert.strictEqual(res121.retry, true);
  });

  // Cleanup tmp dir
  if (em && typeof em.close === "function") {
    em.close();
  }
  if (fs.existsSync(tmpDataDir)) {
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
});
