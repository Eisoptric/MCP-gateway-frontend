import assert from "node:assert/strict";
import test from "node:test";

const {
  broadcastIdentityChange,
  broadcastLogout,
  clearSessionMemory,
  registerSessionCleanup,
  subscribeSessionChanges,
} = await import("../src/lib/session-sync.ts");

function installWindow() {
  const previous = globalThis.window;
  const listeners = new Map();
  const writes = [];
  let random = 0;
  globalThis.window = {
    BroadcastChannel: undefined,
    crypto: { randomUUID: () => `random-${++random}` },
    localStorage: {
      setItem: (key, value) => writes.push([key, value]),
    },
    addEventListener: (type, listener) => listeners.set(type, listener),
    removeEventListener: (type, listener) => {
      if (listeners.get(type) === listener) listeners.delete(type);
    },
  };
  return {
    dispatchStorage: (event) => listeners.get("storage")?.(event),
    restore: () => {
      if (previous === undefined) delete globalThis.window;
      else globalThis.window = previous;
    },
    writes,
  };
}

test("logout signals reach other tabs exactly once", () => {
  const browser = installWindow();
  try {
    broadcastLogout();
    assert.equal(browser.writes.length, 1);
    const [key, value] = browser.writes[0];
    const ownEvent = JSON.parse(value);
    assert.deepEqual(ownEvent, { version: 1, id: "random-1", source: "random-2", reason: "logout" });

    const received = [];
    const unsubscribe = subscribeSessionChanges((event) => received.push(event));
    browser.dispatchStorage({ key: "unrelated", newValue: value });
    browser.dispatchStorage({ key, newValue: "not json" });
    browser.dispatchStorage({ key, newValue: value });
    const foreignEvent = { ...ownEvent, id: "foreign-event", source: "other-tab" };
    browser.dispatchStorage({ key, newValue: JSON.stringify(foreignEvent) });
    browser.dispatchStorage({ key, newValue: JSON.stringify(foreignEvent) });
    assert.deepEqual(received, [foreignEvent]);
    unsubscribe();
  } finally {
    browser.restore();
  }
});

test("identity signals carry the new account boundary", () => {
  const browser = installWindow();
  try {
    broadcastIdentityChange("user-1", "org-1");
    assert.equal(browser.writes.length, 1);
    assert.deepEqual(JSON.parse(browser.writes[0][1]), {
      version: 1,
      id: "random-1",
      source: "random-2",
      reason: "identity-change",
      userId: "user-1",
      organizationId: "org-1",
    });
  } finally {
    browser.restore();
  }
});

test("session teardown runs every registered memory cleanup", () => {
  const cleared = [];
  const unregisterFirst = registerSessionCleanup(() => cleared.push("first"));
  const unregisterBroken = registerSessionCleanup(() => {
    throw new Error("cleanup failed");
  });
  const unregisterSecond = registerSessionCleanup(() => cleared.push("second"));
  try {
    clearSessionMemory();
    assert.deepEqual(cleared, ["first", "second"]);
  } finally {
    unregisterFirst();
    unregisterBroken();
    unregisterSecond();
  }
});
