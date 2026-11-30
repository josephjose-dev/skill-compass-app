// runtime/loadBackend.js — Executes Apps Script backend in a node:vm sandbox
// Backed by a store adapter (fs for local emulator, blobs for Netlify functions)

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SRC_FILES = [
  "SchoolText.gs",
  "Catalog.gs",
  "Scoring.gs",
  "BvmOfferings.gs",
  "Config.gs",
  "Validate.gs",
  "Store.gs",
  "Breaker.gs",
  "Gemini.gs",
  "Dashboard.gs",
  "Router.gs"
];

function loadBackend(storeAdapter, options = {}) {
  if (!storeAdapter) {
    throw new Error("storeAdapter is required for loadBackend");
  }

  const sandbox = {
    SpreadsheetApp: storeAdapter.spreadsheetApp,
    LockService: storeAdapter.lockService,
    CacheService: storeAdapter.cacheService,
    PropertiesService: storeAdapter.propertiesService,
    ContentService: storeAdapter.contentService,
    UrlFetchApp: storeAdapter.urlFetchApp,
    Utilities: storeAdapter.utilities,
    console: console,
    Date: options.Date || Date,
    JSON: JSON,
    Math: Math,
    parseInt: parseInt,
    parseFloat: parseFloat,
    isNaN: isNaN,
    String: String,
    Array: Array,
    Object: Object,
    RegExp: RegExp,
    Error: Error
  };

  const context = vm.createContext(sandbox);

  // Determine backend directory: try relative to __dirname first, fallback to process.cwd()
  let backendDir = options.backendDir || path.resolve(__dirname, "../backend/src");
  if (!fs.existsSync(backendDir)) {
    const cwdPath = path.resolve(process.cwd(), "backend/src");
    if (fs.existsSync(cwdPath)) {
      backendDir = cwdPath;
    }
  }

  for (const filename of SRC_FILES) {
    const filePath = path.join(backendDir, filename);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Backend file not found: ${filePath}`);
    }
    const code = fs.readFileSync(filePath, "utf8");
    vm.runInContext(code, context, { filename });
  }

  // Ensure initial spreadsheet setup is run
  try {
    vm.runInContext("setupSpreadsheet()", context);
  } catch (e) {
    // Already set up or safe to ignore
  }

  return {
    context,
    storeAdapter,
    spreadsheetApp: storeAdapter.spreadsheetApp,
    lockService: storeAdapter.lockService,
    cacheService: storeAdapter.cacheService,
    propertiesService: storeAdapter.propertiesService,
    contentService: storeAdapter.contentService,
    urlFetchApp: storeAdapter.urlFetchApp,
    utilities: storeAdapter.utilities,
    close: function() {
      if (storeAdapter && typeof storeAdapter.close === "function") {
        storeAdapter.close();
      }
    },
    doPost: function(e) {
      sandbox._currentPostEvent = e;
      const res = vm.runInContext("doPost(_currentPostEvent)", context);
      return res;
    }
  };
}

module.exports = {
  loadBackend,
  SRC_FILES
};
