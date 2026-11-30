// runtime/stores/fs.js — File-system & SQLite store adapter for local emulator
const path = require("node:path");

const { createSpreadsheetAppStub, RESPONSES_COLUMNS, AI_LOG_COLUMNS } = require("../../local/stubs/SpreadsheetApp.js");
const { createLockServiceStub } = require("../../local/stubs/LockService.js");
const { createCacheServiceStub } = require("../../local/stubs/CacheService.js");
const { createPropertiesServiceStub } = require("../../local/stubs/PropertiesService.js");
const { createContentServiceStub } = require("../../local/stubs/ContentService.js");
const { createUrlFetchAppStub } = require("../../local/stubs/UrlFetchApp.js");
const { createUtilitiesStub } = require("../../local/stubs/Utilities.js");

function createFsStoreAdapter(dataDir) {
  const resolvedDir = dataDir || path.resolve(__dirname, "../../local/data");
  const spreadsheetApp = createSpreadsheetAppStub(resolvedDir);
  const lockService = createLockServiceStub();
  const cacheService = createCacheServiceStub();
  const propertiesService = createPropertiesServiceStub(resolvedDir);
  const contentService = createContentServiceStub();
  const urlFetchApp = createUrlFetchAppStub();
  const utilities = createUtilitiesStub();

  return {
    type: "fs",
    dataDir: resolvedDir,
    spreadsheetApp,
    lockService,
    cacheService,
    propertiesService,
    contentService,
    urlFetchApp,
    utilities,
    close: function() {
      if (spreadsheetApp && typeof spreadsheetApp.close === "function") {
        spreadsheetApp.close();
      }
    }
  };
}

module.exports = {
  createFsStoreAdapter,
  RESPONSES_COLUMNS,
  AI_LOG_COLUMNS
};
