// ContentService.js stub for local emulator

function createContentServiceStub() {
  const MimeType = {
    JSON: "application/json",
    TEXT: "text/plain"
  };

  class TextOutput {
    constructor(content) {
      this._content = content || "";
      this._mimeType = MimeType.TEXT;
    }

    setMimeType(mimeType) {
      this._mimeType = mimeType;
      return this;
    }

    getContent() {
      return this._content;
    }

    getMimeType() {
      return this._mimeType;
    }
  }

  return {
    MimeType: MimeType,
    createTextOutput: function(content) {
      return new TextOutput(content);
    }
  };
}

module.exports = { createContentServiceStub };
