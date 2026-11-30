// LockService.js stub for local emulator

function createLockServiceStub() {
  let isLocked = false;
  let forceFail = false;

  const scriptLock = {
    tryLock: function(timeoutMs) {
      if (forceFail) {
        return false;
      }
      if (isLocked) {
        return false;
      }
      isLocked = true;
      return true;
    },

    waitLock: function(timeoutMs) {
      if (forceFail || isLocked) {
        throw new Error("Could not obtain lock");
      }
      isLocked = true;
    },

    releaseLock: function() {
      isLocked = false;
    },

    hasLock: function() {
      return isLocked;
    },

    // Testing helper
    _setForceFail: function(val) {
      forceFail = !!val;
    }
  };

  return {
    getScriptLock: function() {
      return scriptLock;
    },
    _setForceFail: function(val) {
      forceFail = !!val;
    }
  };
}

module.exports = { createLockServiceStub };
