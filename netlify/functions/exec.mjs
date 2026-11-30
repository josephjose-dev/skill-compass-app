// netlify/functions/exec.mjs — Netlify function handling POST /exec (doPost)
// Shared backend executed in VM via runtime/loadBackend and runtime/stores/blobs

import fs from "node:fs";
import path from "node:path";
import { getStore } from "@netlify/blobs";
import { createBlobsStoreAdapter } from "../../runtime/stores/blobs.js";
import { loadBackend } from "../../runtime/loadBackend.js";

let backendInstance = null;
let adapterInstance = null;

async function getBackend() {
  if (!backendInstance) {
    // Check for seed responses if brand new store
    let initialResponses = [];
    try {
      const seedPath = path.resolve(process.cwd(), "data/seed-responses.json");
      if (fs.existsSync(seedPath)) {
        initialResponses = JSON.parse(fs.readFileSync(seedPath, "utf8"));
      }
    } catch (e) {}

    adapterInstance = createBlobsStoreAdapter({
      name: "bvm-skill-compass",
      getStore,
      initialResponses
    });
    backendInstance = loadBackend(adapterInstance);
    await adapterInstance.loadFromBlobs();
  } else {
    // Refresh latest data from Blobs
    try {
      await adapterInstance.loadFromBlobs();
    } catch (e) {}
  }
  return backendInstance;
}

export default async function handler(req, context) {
  // Support both Web standard Request (v2) and Lambda event (v1)
  const isWebRequest = req && typeof req.text === "function";
  const method = isWebRequest ? req.method : (req.httpMethod || "GET");

  if (method === "OPTIONS") {
    return isWebRequest
      ? new Response(null, {
          status: 204,
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type"
          }
        })
      : {
          statusCode: 204,
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type"
          },
          body: ""
        };
  }

  if (method !== "POST") {
    const errBody = JSON.stringify({ ok: false, error: "method_not_allowed" });
    return isWebRequest
      ? new Response(errBody, { status: 405, headers: { "Content-Type": "application/json" } })
      : { statusCode: 405, headers: { "Content-Type": "application/json" }, body: errBody };
  }

  try {
    const contents = isWebRequest ? await req.text() : (req.body || "");
    const contentType = isWebRequest
      ? (req.headers.get("content-type") || "text/plain")
      : ((req.headers && req.headers["content-type"]) || "text/plain");

    if (!process.env.LIVE_NETWORK) process.env.LIVE_NETWORK = "1";
    if (!process.env.ENV) process.env.ENV = "DEMO";
    if (!process.env.GEMINI_MODE) process.env.GEMINI_MODE = "live";

    const backend = await getBackend();
    const res = backend.doPost({
      postData: {
        contents,
        type: contentType
      }
    });

    if (adapterInstance && typeof adapterInstance.flush === "function") {
      await adapterInstance.flush();
    }

    const responseText = res && typeof res.getContent === "function" ? res.getContent() : JSON.stringify(res);

    if (isWebRequest) {
      return new Response(responseText, {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store, no-cache, must-revalidate",
          "Access-Control-Allow-Origin": "*"
        }
      });
    }

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "Access-Control-Allow-Origin": "*"
      },
      body: responseText
    };
  } catch (err) {
    console.error("Error in exec handler:", err);
    const errBody = JSON.stringify({ ok: false, error: "internal_error", message: err.message });
    if (isWebRequest) {
      return new Response(errBody, { status: 500, headers: { "Content-Type": "application/json" } });
    }
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: errBody
    };
  }
}
