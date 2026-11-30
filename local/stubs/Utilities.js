// Utilities.js stub for local emulator
const crypto = require("node:crypto");

function createUtilitiesStub() {
  return {
    formatDate: function(date, timeZone, format) {
      const d = (date instanceof Date) ? date : new Date(date);
      const tz = timeZone || "Asia/Kolkata";
      const formatter = new Intl.DateTimeFormat("en-CA", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      });
      const parts = formatter.formatToParts(d);
      const map = {};
      parts.forEach(p => { map[p.type] = p.value; });
      const yyyy = map.year;
      const MM = map.month;
      const dd = map.day;
      const HH = map.hour === "24" ? "00" : map.hour;
      const mm = map.minute;
      const ss = map.second;

      return format
        .replace(/yyyy/g, yyyy)
        .replace(/MM/g, MM)
        .replace(/dd/g, dd)
        .replace(/HH/g, HH)
        .replace(/mm/g, mm)
        .replace(/ss/g, ss);
    },

    sleep: function(ms) {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
    },

    getUuid: function() {
      return crypto.randomUUID();
    },

    base64Encode: function(str) {
      return Buffer.from(str, "utf8").toString("base64");
    },

    base64Decode: function(str) {
      return Buffer.from(str, "base64").toString("utf8");
    }
  };
}

module.exports = { createUtilitiesStub };
