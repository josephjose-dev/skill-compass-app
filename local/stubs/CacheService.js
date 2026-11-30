// CacheService.js stub for local emulator

function createCacheServiceStub() {
  const store = new Map();

  const scriptCache = {
    get: function(key) {
      const item = store.get(key);
      if (!item) return null;
      if (Date.now() > item.expiresAt) {
        store.delete(key);
        return null;
      }
      return item.value;
    },

    put: function(key, val, ttlSeconds) {
      const ttl = (typeof ttlSeconds === "number" && ttlSeconds > 0) ? ttlSeconds : 600;
      store.set(key, {
        value: String(val),
        expiresAt: Date.now() + (ttl * 1000)
      });
    },

    remove: function(key) {
      store.delete(key);
    },

    removeAll: function(keys) {
      if (Array.isArray(keys)) {
        keys.forEach(k => store.delete(k));
      }
    },

    // Test helper to clear cache
    _clear: function() {
      store.clear();
    }
  };

  return {
    getScriptCache: function() {
      return scriptCache;
    },
    _clear: function() {
      store.clear();
    }
  };
}

module.exports = { createCacheServiceStub };
