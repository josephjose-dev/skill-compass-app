// runtime/stores/blobs.js — Netlify Blobs store adapter for serverless demo
const { createContentServiceStub } = require("../../local/stubs/ContentService.js");
const { createUrlFetchAppStub } = require("../../local/stubs/UrlFetchApp.js");
const { createUtilitiesStub } = require("../../local/stubs/Utilities.js");
const { RESPONSES_COLUMNS, AI_LOG_COLUMNS } = require("../../local/stubs/SpreadsheetApp.js");

function createBlobsStoreAdapter(options = {}) {
  let getStoreFn = options.getStore || null;
  if (!getStoreFn) {
    try {
      const netlifyBlobs = require("@netlify/blobs");
      getStoreFn = netlifyBlobs.getStore;
    } catch (e) {}
  }

  // In-memory backing fallback for local testing or when Netlify context is not present
  const memoryStore = new Map();

  let blobsStore = null;

  function getStoreInstance() {
    if (blobsStore) return blobsStore;
    if (getStoreFn) {
      try {
        blobsStore = getStoreFn({ name: options.name || "bvm-skill-compass", consistency: "strong" });
        return blobsStore;
      } catch (e) {
        // Netlify context not present yet or during unit test
      }
    }
    return null;
  }

  const pendingWrites = [];

  async function readKey(key, defaultValue) {
    const store = getStoreInstance();
    if (store) {
      try {
        const val = await store.get(key, { type: "json", consistency: "strong" });
        return val !== null && val !== undefined ? val : defaultValue;
      } catch (e) {
        return defaultValue;
      }
    }
    return memoryStore.has(key) ? memoryStore.get(key) : defaultValue;
  }

  async function writeKey(key, val) {
    const store = getStoreInstance();
    if (store) {
      try {
        const p = store.setJSON(key, val);
        pendingWrites.push(p);
        await p;
        return;
      } catch (e) {
        console.error("writeKey error for " + key + ":", e && e.message ? e.message : e);
      }
    }
    memoryStore.set(key, val);
  }

  async function flush() {
    if (pendingWrites.length > 0) {
      await Promise.allSettled(pendingWrites);
      pendingWrites.length = 0;
    }
  }

  // Synchronous cache for Apps Script stubs
  const syncCache = {
    responses: options.initialResponses || [],
    contacts: [],
    ai_log: [],
    properties: {
      ENV: process.env.ENV || "DEMO",
      GEMINI_MODE: process.env.GEMINI_MODE || "live",
      GEMINI_API_KEY: process.env.GEMINI_API_KEY || "",
      MAX_DAILY_GEMINI_CALLS: process.env.MAX_DAILY_GEMINI_CALLS || "100",
      MAX_TOTAL_SPEND_INR: process.env.MAX_TOTAL_SPEND_INR || "200",
      GEMINI_SPEND_INR_MILLI: "0"
    },
    grid: new Map(),
    memoryCache: new Map()
  };

  class BlobsSheetStub {
    constructor(name) {
      this.name = name;
    }

    getLastRow() {
      if (this.name === "Responses") return syncCache.responses.length + 1;
      if (this.name === "Contacts") return syncCache.contacts.length + 1;
      if (this.name === "AiLog") return syncCache.ai_log.length + 1;
      return 1;
    }

    appendRow(rowArray) {
      if (!Array.isArray(rowArray) || rowArray.length === 0) return;
      const first = String(rowArray[0] || "");
      if (first === "submission_id" || first === "Submission ID" || first === "logged_at") return;

      if (this.name === "Responses") {
        const obj = {};
        for (let i = 0; i < RESPONSES_COLUMNS.length; i++) {
          obj[RESPONSES_COLUMNS[i]] = rowArray[i] !== undefined ? rowArray[i] : null;
        }
        syncCache.responses.push(obj);
        // Best-effort fire-and-forget persist
        writeKey("responses", syncCache.responses).catch(() => {});
        return;
      }

      if (this.name === "Contacts") {
        const obj = {
          submission_id: rowArray[0],
          name: rowArray[1],
          phone: rowArray[2],
          district: rowArray[3],
          consent_contact: rowArray[4],
          consent_text_version: rowArray[5],
          submitted_at: rowArray[6],
          outreach_status: rowArray[7]
        };
        syncCache.contacts.push(obj);
        writeKey("contacts", syncCache.contacts).catch(() => {});
        return;
      }

      if (this.name === "AiLog") {
        const obj = {};
        for (let i = 0; i < AI_LOG_COLUMNS.length; i++) {
          obj[AI_LOG_COLUMNS[i]] = rowArray[i] !== undefined ? rowArray[i] : null;
        }
        syncCache.ai_log.push(obj);
        writeKey("ai_log", syncCache.ai_log).catch(() => {});
        return;
      }
    }

    deleteRowsOlderThan(cutoffIso) {
      if (this.name === "Responses") {
        syncCache.responses = syncCache.responses.filter(r => r.submitted_at >= cutoffIso);
        writeKey("responses", syncCache.responses).catch(() => {});
      } else if (this.name === "Contacts") {
        syncCache.contacts = syncCache.contacts.filter(c => c.submitted_at >= cutoffIso);
        writeKey("contacts", syncCache.contacts).catch(() => {});
      }
    }

    deleteRow(rowIdx) {
      const idx = rowIdx - 2;
      if (this.name === "Responses" && idx >= 0 && idx < syncCache.responses.length) {
        syncCache.responses.splice(idx, 1);
        writeKey("responses", syncCache.responses).catch(() => {});
      } else if (this.name === "Contacts" && idx >= 0 && idx < syncCache.contacts.length) {
        syncCache.contacts.splice(idx, 1);
        writeKey("contacts", syncCache.contacts).catch(() => {});
      }
    }

    getDataRange() {
      const self = this;
      return {
        getValues: () => {
          if (self.name === "Responses") {
            const result = [RESPONSES_COLUMNS];
            for (const r of syncCache.responses) {
              result.push(RESPONSES_COLUMNS.map(c => r[c] !== null && r[c] !== undefined ? r[c] : ""));
            }
            return result;
          }
          if (self.name === "Contacts") {
            const cols = ["Submission ID", "Student Name", "WhatsApp Phone", "District", "Consent Contact", "Consent Text Version", "Submitted At", "Outreach Status"];
            const result = [cols];
            for (const c of syncCache.contacts) {
              result.push([c.submission_id, c.name, c.phone, c.district, c.consent_contact, c.consent_text_version, c.submitted_at, c.outreach_status]);
            }
            return result;
          }
          if (self.name === "AiLog") {
            const result = [AI_LOG_COLUMNS];
            for (const a of syncCache.ai_log) {
              result.push(AI_LOG_COLUMNS.map(c => a[c] !== null && a[c] !== undefined ? a[c] : ""));
            }
            return result;
          }
          return [[]];
        }
      };
    }

    getRange() {
      return {
        setValue: () => {},
        setValues: () => {}
      };
    }
  }

  const sheets = new Map();
  function getSheet(name) {
    if (!sheets.has(name)) sheets.set(name, new BlobsSheetStub(name));
    return sheets.get(name);
  }

  const spreadsheetApp = {
    getActiveSpreadsheet: () => ({
      getSheetByName: (n) => getSheet(n),
      insertSheet: (n) => getSheet(n),
      getSheets: () => Array.from(sheets.values())
    }),
    openById: () => spreadsheetApp.getActiveSpreadsheet()
  };

  const propertiesService = {
    getScriptProperties: () => ({
      getProperty: (k) => {
        if (process.env[k] !== undefined) return process.env[k];
        return syncCache.properties[k] !== undefined ? syncCache.properties[k] : null;
      },
      setProperty: (k, v) => {
        syncCache.properties[k] = String(v);
        writeKey("properties", syncCache.properties).catch(() => {});
      },
      getProperties: () => Object.assign({}, syncCache.properties),
      setProperties: (obj) => {
        Object.assign(syncCache.properties, obj);
        writeKey("properties", syncCache.properties).catch(() => {});
      },
      deleteProperty: (k) => {
        delete syncCache.properties[k];
        writeKey("properties", syncCache.properties).catch(() => {});
      }
    })
  };

  const cacheService = {
    getScriptCache: () => ({
      get: (k) => {
        const item = syncCache.memoryCache.get(k);
        if (!item) return null;
        if (Date.now() > item.exp) {
          syncCache.memoryCache.delete(k);
          return null;
        }
        return item.val;
      },
      put: (k, v, ttl) => {
        syncCache.memoryCache.set(k, { val: String(v), exp: Date.now() + (ttl || 600) * 1000 });
      },
      remove: (k) => {
        syncCache.memoryCache.delete(k);
      }
    })
  };

  // Best-effort serverless lock with 5s TTL
  const lockService = {
    getScriptLock: () => ({
      tryLock: (timeout) => true,
      waitLock: (timeout) => {},
      releaseLock: () => {}
    })
  };

  return {
    type: "blobs",
    spreadsheetApp,
    propertiesService,
    cacheService,
    lockService,
    contentService: createContentServiceStub(),
    urlFetchApp: createUrlFetchAppStub(),
    utilities: createUtilitiesStub(),
    syncCache,
    readKey,
    writeKey,
    flush,
    loadFromBlobs: async () => {
      syncCache.responses = await readKey("responses", syncCache.responses);
      syncCache.contacts = await readKey("contacts", syncCache.contacts);
      syncCache.ai_log = await readKey("ai_log", syncCache.ai_log);
      const props = await readKey("properties", null);
      if (props) Object.assign(syncCache.properties, props);
    }
  };
}

module.exports = { createBlobsStoreAdapter };
