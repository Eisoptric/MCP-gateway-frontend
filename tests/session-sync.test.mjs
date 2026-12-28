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

test("an anonymous session check stays public, but a rejected saved identity is destroyed", async () => {
  const { restoreSession } = await import("../src/lib/api/auth.ts");
  const { useAuthStore } = await import("../src/lib/auth.ts");
  const browser = installWindow();
  const visited = [];
  let memoryClears = 0;
  const unregister = registerSessionCleanup(() => memoryClears += 1);
  globalThis.window.location = { pathname: "/register", assign: (path) => visited.push(path) };
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ detail: "Not authenticated" }), { status: 401, headers: { "content-type": "application/json" } });
  try {
    assert.equal(await restoreSession(), false);
    assert.deepEqual(browser.writes, []);
    assert.deepEqual(visited, []);
    assert.equal(memoryClears, 0);

    // Rehydrated identity means this is a revoked session, not an anonymous public-page probe.
    useAuthStore.setState({ user: { id: "user-1" }, org: { id: "org-1" } });
    assert.equal(await restoreSession(), false);
    assert.equal(useAuthStore.getState().user, null);
    assert.equal(memoryClears, 1);
    assert.equal(browser.writes.length, 1);
    assert.equal(JSON.parse(browser.writes[0][1]).reason, "logout");
    assert.deepEqual(visited, ["/login"]);
  } finally {
    globalThis.fetch = previousFetch;
    useAuthStore.setState({ user: null, org: null });
    unregister();
    browser.restore();
  }
});

test("a rejected profile update is never treated as an anonymous session probe", async () => {
  const { patch } = await import("../src/lib/api/transport.ts");
  const { useAuthStore } = await import("../src/lib/auth.ts");
  const browser = installWindow();
  const visited = [];
  let memoryClears = 0;
  const unregister = registerSessionCleanup(() => memoryClears += 1);
  globalThis.window.location = { pathname: "/profile", assign: (path) => visited.push(path) };
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ detail: "Not authenticated" }), { status: 401, headers: { "content-type": "application/json" } });
  useAuthStore.setState({ user: { id: "user-1" }, org: { id: "org-1" } });
  try {
    await assert.rejects(patch("/auth/me", { name: "Member", email: "member@example.com" }));
    assert.equal(useAuthStore.getState().user, null);
    assert.equal(memoryClears, 1);
    assert.equal(browser.writes.length, 1);
    assert.equal(JSON.parse(browser.writes[0][1]).reason, "logout");
    assert.deepEqual(visited, ["/login"]);
  } finally {
    globalThis.fetch = previousFetch;
    useAuthStore.setState({ user: null, org: null });
    unregister();
    browser.restore();
  }
});

test("a rejected saved identity is destroyed without leaving the invitation page", async () => {
  const { restoreSession } = await import("../src/lib/api/auth.ts");
  const { useAuthStore } = await import("../src/lib/auth.ts");
  const browser = installWindow();
  const visited = [];
  let memoryClears = 0;
  const unregister = registerSessionCleanup(() => memoryClears += 1);
  // The page has already taken the token out of the address, so a navigation would lose it.
  globalThis.window.location = { pathname: "/accept-invite", assign: (path) => visited.push(path) };
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ detail: "Not authenticated" }), { status: 401, headers: { "content-type": "application/json" } });
  useAuthStore.setState({ user: { id: "user-1" }, org: { id: "org-1" } });
  try {
    assert.equal(await restoreSession(), false);
    assert.equal(useAuthStore.getState().user, null);
    assert.equal(memoryClears, 1);
    assert.equal(browser.writes.length, 1);
    assert.equal(JSON.parse(browser.writes[0][1]).reason, "logout");
    assert.deepEqual(visited, []);
  } finally {
    globalThis.fetch = previousFetch;
    useAuthStore.setState({ user: null, org: null });
    unregister();
    browser.restore();
  }
});

test("a new session whose cookie was not kept falls back to its bearer token", async () => {
  const { loginWithTotp } = await import("../src/lib/api/auth.ts");
  const { useAuthStore } = await import("../src/lib/auth.ts");
  const browser = installWindow();
  const visited = [];
  let memoryClears = 0;
  const unregister = registerSessionCleanup(() => memoryClears += 1);
  globalThis.window.location = { pathname: "/register", assign: (path) => visited.push(path) };
  const user = {
    id: "user-1",
    email: "member@example.com",
    name: "Member",
    status: "active",
    agents: [],
    mcp_servers: [],
    organization: { id: "org-1", name: "Org" },
  };
  const json = (body, status) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (url) =>
    url.endsWith("/auth/me") ? json({ detail: "Not authenticated" }, 401) : json({ token: "bearer-1", user }, 200);
  try {
    await loginWithTotp("challenge", "123456");
    assert.equal(useAuthStore.getState().user.id, "user-1");
    assert.equal(useAuthStore.getState().token, "bearer-1");
    assert.equal(memoryClears, 0);
    assert.deepEqual(visited, []);
    assert.deepEqual(browser.writes.map(([, value]) => JSON.parse(value).reason), ["identity-change"]);
  } finally {
    globalThis.fetch = previousFetch;
    useAuthStore.setState({ token: null, user: null, org: null });
    unregister();
    browser.restore();
  }
});
