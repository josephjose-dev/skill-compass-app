// PropertiesService.js stub for local emulator
const fs = require("node:fs");
const path = require("node:path");

function createPropertiesServiceStub(dataDir) {
  const filePath = path.join(dataDir, "properties.json");

  const defaultProps = {
    "ENV": "PROTOTYPE",
    "GEMINI_MODE": "mock",
    "MAX_DAILY_GEMINI_CALLS": "300",
    "MAX_TOTAL_SPEND_INR": "650",
    "GEMINI_SPEND_INR_MILLI": "0"
  };

  function readProps() {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(defaultProps, null, 2), "utf8");
      return Object.assign({}, defaultProps);
    }
    try {
      const raw = fs.readFileSync(filePath, "utf8");
      return JSON.parse(raw);
    } catch (e) {
      return Object.assign({}, defaultProps);
    }
  }

  function writeProps(props) {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(props, null, 2), "utf8");
  }

  const scriptProperties = {
    getProperty: function(key) {
      const props = readProps();
      return props[key] !== undefined ? props[key] : null;
    },

    setProperty: function(key, val) {
      const props = readProps();
      props[key] = String(val);
      writeProps(props);
      return scriptProperties;
    },

    getProperties: function() {
      return readProps();
    },

    setProperties: function(newProps) {
      const props = readProps();
      for (const k of Object.keys(newProps)) {
        props[k] = String(newProps[k]);
      }
      writeProps(props);
      return scriptProperties;
    },

    deleteProperty: function(key) {
      const props = readProps();
      delete props[key];
      writeProps(props);
      return scriptProperties;
    }
  };

  return {
    getScriptProperties: function() {
      return scriptProperties;
    }
  };
}

module.exports = { createPropertiesServiceStub };
