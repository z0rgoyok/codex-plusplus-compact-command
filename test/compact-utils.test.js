const assert = require("node:assert/strict");
const test = require("node:test");

global.document = {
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
