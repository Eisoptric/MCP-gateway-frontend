export type SessionChange =
  | { version: 1; id: string; source: string; reason: "logout" }
  | {
      version: 1;
      id: string;
      source: string;
      reason: "identity-change";
      userId: string;
      organizationId: string;
    };

const CHANNEL_NAME = "gateway-session-changes";
const STORAGE_KEY = "gateway-session-change";
const sessionCleanups = new Set<() => void>();
let tabId: string | null = null;

function eventId() {
  try {
    if (typeof window !== "undefined" && typeof window.crypto?.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
  } catch {
    // A non-cryptographic fallback is sufficient because this id only deduplicates events.
  }
  return `${Date.now()}-${Math.random()}`;
}

function currentTabId() {
  tabId ??= eventId();
  return tabId;
}

function isSessionChange(value: unknown): value is SessionChange {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const event = value as Record<string, unknown>;
  if (event.version !== 1 || typeof event.id !== "string" || !event.id || event.id.length > 128) return false;
  if (typeof event.source !== "string" || !event.source || event.source.length > 128) return false;
  if (event.reason === "logout") return true;
  return (
    event.reason === "identity-change" &&
    typeof event.userId === "string" &&
    Boolean(event.userId) &&
    typeof event.organizationId === "string" &&
    Boolean(event.organizationId)
  );
}

function publish(event: SessionChange) {
  if (typeof window === "undefined") return;

  try {
    if (typeof window.BroadcastChannel === "function") {
      const channel = new window.BroadcastChannel(CHANNEL_NAME);
      channel.postMessage(event);
      channel.close();
    }
  } catch {
    // The storage event below remains available when BroadcastChannel is blocked.
  }

  try {
    // The unique id makes every write observable, including consecutive events of one kind.
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(event));
  } catch {
    // BroadcastChannel remains available when storage is disabled or full.
  }
}

export function broadcastLogout() {
  if (typeof window === "undefined") return;
  publish({ version: 1, id: eventId(), source: currentTabId(), reason: "logout" });
}

export function broadcastIdentityChange(userId: string, organizationId: string) {
  if (typeof window === "undefined") return;
  publish({
    version: 1,
    id: eventId(),
    source: currentTabId(),
    reason: "identity-change",
    userId,
    organizationId,
  });
}

export function subscribeSessionChanges(listener: (event: SessionChange) => void) {
  if (typeof window === "undefined") return () => undefined;

  const seen = new Set<string>();
  const receive = (value: unknown) => {
    if (!isSessionChange(value) || value.source === currentTabId() || seen.has(value.id)) return;
    if (seen.size >= 32) seen.clear();
    seen.add(value.id);
    listener(value);
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    try {
      receive(JSON.parse(event.newValue));
    } catch {
      // Ignore unrelated or malformed same-origin storage writes.
    }
  };
  const onMessage = (event: MessageEvent<unknown>) => receive(event.data);
  let channel: BroadcastChannel | null = null;

  try {
    if (typeof window.BroadcastChannel === "function") {
      channel = new window.BroadcastChannel(CHANNEL_NAME);
      channel.addEventListener("message", onMessage);
    }
  } catch {
    channel = null;
  }
  window.addEventListener("storage", onStorage);

  return () => {
    window.removeEventListener("storage", onStorage);
    if (channel) {
      channel.removeEventListener("message", onMessage);
      channel.close();
    }
  };
}

/**
 * What a tab does about a change another tab announced.
 *
 * A tab that shows no account has nothing to hide, so it stays as it is; without that, two
 * signed-out tabs keep reloading each other. A tab already on the announced account keeps
 * working. Any other tab drops what it shows: after a sign-out it also forgets the stored
 * account, after a change of account it leaves the stored one, which is the new account's now.
 */
export function sessionChangeAction(
  event: SessionChange,
  held: { userId: string; organizationId: string } | null,
): "ignore" | "sign-out" | "reload" {
  if (!held) return "ignore";
  if (event.reason === "logout") return "sign-out";
  return event.userId === held.userId && event.organizationId === held.organizationId ? "ignore" : "reload";
}

export function registerSessionCleanup(cleanup: () => void) {
  sessionCleanups.add(cleanup);
  return () => {
    sessionCleanups.delete(cleanup);
  };
}

export function clearSessionMemory() {
  for (const cleanup of sessionCleanups) {
    try {
      cleanup();
    } catch {
      // One cleanup must not prevent the remaining session state from being destroyed.
    }
  }
}
