import { useAuthStore } from "@/lib/auth";
import { broadcastLogout, clearSessionMemory } from "@/lib/session-sync";

export const API_BASE = "/gateway-api";

/** The second factor a step-up asked for: an authenticator code, an emailed code, or the passkey itself. */
export type SecondFactor = "totp" | "email" | "passkey";

export class ApiError extends Error {
  status: number;
  migration?: "v1" | "password";
  secondFactor?: SecondFactor;

  constructor(status: number, message: string, migration?: "v1" | "password", secondFactor?: SecondFactor) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.migration = migration;
    this.secondFactor = secondFactor;
  }
}

function isSafeErrorText(value: string) {
  const text = value.trim();
  if (!text || text.length > 280) return false;
  if (text.startsWith("<")) return false;
  if (/traceback|exception|stack|at\s+\S+\s+\(/i.test(text)) return false;
  return true;
}

function migrationFrom(detail: unknown): "v1" | "password" | undefined {
  if (!detail || typeof detail !== "object" || Array.isArray(detail)) return undefined;
  const value = (detail as { migration?: unknown }).migration;
  if (value === "v1" || value === "password") return value;
  if (value === true) return "password";
  return undefined;
}

function secondFactorFrom(detail: unknown): SecondFactor | undefined {
  if (!detail || typeof detail !== "object" || Array.isArray(detail)) return undefined;
  const value = (detail as { second_factor?: unknown }).second_factor;
  return value === "totp" || value === "email" || value === "passkey" ? value : undefined;
}

export async function apiErrorMessage(
  response: Response,
): Promise<{ message: string; migration?: "v1" | "password"; secondFactor?: SecondFactor }> {
  const fallback = response.statusText || "Request failed";
  const text = await response.text();
  if (!text) return { message: fallback };
  try {
    const body = JSON.parse(text) as { detail?: unknown; message?: unknown };
    const migration = migrationFrom(body.detail);
    const secondFactor = secondFactorFrom(body.detail);
    if (typeof body.detail === "string" && isSafeErrorText(body.detail)) {
      return { message: body.detail.trim(), migration };
    }
    if (body.detail && typeof body.detail === "object" && !Array.isArray(body.detail)) {
      const message = (body.detail as { message?: unknown }).message;
      if (typeof message === "string" && isSafeErrorText(message)) {
        return { message: message.trim(), migration, secondFactor };
      }
    }
    if (Array.isArray(body.detail)) {
      const first = body.detail[0] as { msg?: unknown } | undefined;
      if (typeof first?.msg === "string" && isSafeErrorText(first.msg)) {
        return { message: first.msg.trim(), migration };
      }
    }
    if (typeof body.message === "string" && isSafeErrorText(body.message)) {
      return { message: body.message.trim(), migration };
    }
    if (migration) return { message: fallback, migration };
  } catch {
    if (isSafeErrorText(text)) return { message: text.trim() };
  }
  return { message: fallback };
}

async function send(path: string, init?: RequestInit, auth = true): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (!headers.has("Content-Type") && init?.body) {
    headers.set("Content-Type", "application/json");
  }
  const authStateAtDispatch = useAuthStore.getState();
  const token = authStateAtDispatch.token;
  if (auth && token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  // An anonymous GET /auth/me asks whether anyone is signed in, so its 401 must not send a
  // public-page visitor to login. Once identity or bearer state exists, or for another method,
  // the same response means that session ended and every local copy must be destroyed.
  const isAnonymousSessionProbe =
    path === "/auth/me" &&
    (init?.method ?? "GET").toUpperCase() === "GET" &&
    !authStateAtDispatch.user &&
    !authStateAtDispatch.token;
  if (response.status === 401 && auth && path !== "/auth/login" && !isAnonymousSessionProbe) {
    clearSessionMemory();
    try {
      useAuthStore.getState().clear();
    } catch {
      // The broadcast and full reload below remain the authoritative teardown fallback.
    }
    broadcastLogout();
    // The invitation page holds its one-time token only in memory, so leaving it would lose the
    // invitation. It needs no session: with the old identity gone, it shows its form.
    const staysOnPage =
      typeof window !== "undefined" && /^\/(login|accept-invite)(\/|$)/.test(window.location.pathname);
    if (typeof window !== "undefined" && !staysOnPage) {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full reload on an expired session drops every cached query of the old account
      window.location.assign("/login");
    }
  }

  if (!response.ok) {
    const parsed = await apiErrorMessage(response);
    throw new ApiError(response.status, parsed.message, parsed.migration, parsed.secondFactor);
  }

  return response;
}

export async function request<T>(path: string, init?: RequestInit, auth = true): Promise<T> {
  const response = await send(path, init, auth);
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

/** One page of a list, and the cursor for the page after it (null on the last page). */
export async function getPage<T>(path: string): Promise<{ items: T[]; next: string | null }> {
  const response = await send(path);
  return { items: (await response.json()) as T[], next: response.headers.get("X-Next-Cursor") };
}

export function get<T>(path: string) {
  return request<T>(path);
}

export function post<T>(path: string, body?: unknown, auth = true) {
  return request<T>(
    path,
    {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    auth
  );
}

export function patch<T>(path: string, body: unknown) {
  return request<T>(path, { method: "PATCH", body: JSON.stringify(body) });
}

export function del(path: string) {
  return request<void>(path, { method: "DELETE" });
}
