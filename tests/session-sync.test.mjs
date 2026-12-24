import assert from "node:assert/strict";
import test from "node:test";

const {
  broadcastIdentityChange,
  broadcastLogout,
  clearSessionMemory,
  registerSessionCleanup,
  sessionChangeAction,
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

test("a tab that shows no account ignores what other tabs announce", () => {
  const logout = { version: 1, id: "e1", source: "other", reason: "logout" };
  const change = { version: 1, id: "e2", source: "other", reason: "identity-change", userId: "user-2", organizationId: "org-2" };
  // Two signed-out tabs must not reload each other.
  assert.equal(sessionChangeAction(logout, null), "ignore");
  assert.equal(sessionChangeAction(change, null), "ignore");
});

test("a tab drops its account on a sign-out or another account, and keeps the same one", () => {
  const held = { userId: "user-1", organizationId: "org-1" };
  const event = (userId, organizationId) => ({ version: 1, id: "e", source: "other", reason: "identity-change", userId, organizationId });
  assert.equal(sessionChangeAction({ version: 1, id: "e", source: "other", reason: "logout" }, held), "sign-out");
  // The same person signing in again elsewhere leaves this tab working.
  assert.equal(sessionChangeAction(event("user-1", "org-1"), held), "ignore");
  // Another account: drop what is shown, but leave the stored account, which is the new one's.
  assert.equal(sessionChangeAction(event("user-2", "org-1"), held), "reload");
  assert.equal(sessionChangeAction(event("user-1", "org-2"), held), "reload");
});

test("the session check's 401 neither signs other tabs out nor leaves the page", async () => {
  const { restoreSession } = await import("../src/lib/api/auth.ts");
  const { get } = await import("../src/lib/api/transport.ts");
  const { useAuthStore } = await import("../src/lib/auth.ts");
  const browser = installWindow();
  const visited = [];
  globalThis.window.location = { pathname: "/register", assign: (path) => visited.push(path) };
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ detail: "Not authenticated" }), { status: 401, headers: { "content-type": "application/json" } });
  try {
    assert.equal(await restoreSession(), false);
    assert.deepEqual(browser.writes, []);
    assert.deepEqual(visited, []);

    // Any other request that finds the session gone does end it here and in the other tabs.
    useAuthStore.setState({ user: { id: "user-1" }, org: { id: "org-1" } });
    await assert.rejects(get("/agents"));
    assert.equal(useAuthStore.getState().user, null);
    assert.equal(browser.writes.length, 1);
    assert.equal(JSON.parse(browser.writes[0][1]).reason, "logout");
    assert.deepEqual(visited, ["/login"]);
  } finally {
    globalThis.fetch = previousFetch;
    useAuthStore.setState({ user: null, org: null });
    browser.restore();
  }
});
