const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ALLOWED_HOST = "generativelanguage.googleapis.com";

function resolveHelperPath() {
  const direct = path.join(__dirname, "fetch-helper.js");
  if (fs.existsSync(direct)) return direct;
  const candidates = [
    path.join(process.cwd(), "local", "stubs", "fetch-helper.js"),
    path.join(__dirname, "..", "..", "local", "stubs", "fetch-helper.js"),
    path.join(__dirname, "local", "stubs", "fetch-helper.js"),
    path.join(__dirname, "..", "fetch-helper.js"),
    path.join(process.cwd(), "fetch-helper.js"),
    path.resolve("local/stubs/fetch-helper.js")
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return direct;
}

function createUrlFetchAppStub() {
  let customHandler = null;

  class HTTPResponse {
    constructor(statusCode, text, headers) {
      this._code = statusCode;
      this._text = text;
      this._headers = headers || {};
    }

    getResponseCode() {
      return this._code;
    }

    getContentText() {
      return this._text;
    }

    getHeaders() {
      return this._headers;
    }
  }

  return {
    fetch: function(url, options) {
      if (customHandler) {
        return customHandler(url, options, HTTPResponse);
      }
      // Real network only when explicitly enabled, and only to the Gemini API host.
      if (process.env.LIVE_NETWORK === "1" && new URL(url).hostname === ALLOWED_HOST) {
        const helperPath = resolveHelperPath();
        const out = execFileSync(process.execPath, [helperPath], {
          input: JSON.stringify({ url, options }), timeout: 25000, maxBuffer: 5 * 1024 * 1024
        });
        const r = JSON.parse(out.toString("utf8"));
        return new HTTPResponse(r.code, r.text, r.headers);
      }
      throw new Error("network disabled in prototype");
    },

    // Testing hook to intercept or mock fetch calls
    _setCustomHandler: function(handler) {
      customHandler = handler;
    },

    _createResponse: function(statusCode, text, headers) {
      return new HTTPResponse(statusCode, text, headers);
    }
  };
}

module.exports = { createUrlFetchAppStub };
