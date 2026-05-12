const assert = require("node:assert/strict");
const test = require("node:test");

global.KeyboardEvent = class KeyboardEvent {
  constructor(_type, options = {}) {
    this.key = options.key;
  }
};

global.HTMLElement = class HTMLElement {};

global.document = {
  dispatched: [],
  removed: [],
  dispatchEvent(event) {
    this.dispatched.push(event.key);
  },
  removeEventListener() {},
  getElementById() {
    return null;
  },
  createElement() {
    return {
      setAttribute() {},
      style: {},
      remove() {},
    };
  },
  head: {
    appendChild() {},
  },
  querySelectorAll() {
    const overlay = new global.HTMLElement();
    overlay.remove = () => {
      global.document.removed.push("overlay");
    };
    return [{
      closest() {
        return overlay;
      },
      remove() {
        global.document.removed.push("node");
      },
    }];
  },
};

global.window = {
  dispatched: [],
  dispatchEvent(event) {
    this.dispatched.push(event.key);
  },
};

const { _internals } = require("../index.js");

test("parseCompactCommand accepts bare compact command", () => {
  assert.deepEqual(_internals.parseCompactCommand("/compact"), { ok: true, action: "compact" });
  assert.deepEqual(_internals.parseCompactCommand(" /COMPACT "), { ok: true, action: "compact" });
});

test("parseCompactCommand rejects unrelated text and arguments", () => {
  assert.deepEqual(_internals.parseCompactCommand("/goal compact"), { ok: false });
  assert.deepEqual(_internals.parseCompactCommand("/compact now"), {
    ok: false,
    error: "Compact does not take arguments.",
  });
});

test("compactText normalizes visible labels", () => {
  assert.equal(_internals.compactText(" Compact this thread's context "), "compactthisthread'scontext");
});

test("closeSlashOverlays sends Escape and removes Codex++ slash overlay", () => {
  global.document.dispatched = [];
  global.window.dispatched = [];
  global.document.removed = [];

  _internals.closeSlashOverlays();

  assert.deepEqual(global.document.dispatched, ["Escape"]);
  assert.deepEqual(global.window.dispatched, ["Escape"]);
  assert.deepEqual(global.document.removed, ["overlay"]);
});
