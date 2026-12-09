import "server-only";

import { backendSessionCookie } from "./config";

const authWrites = ["login", "register", "logout", "forgot-password", "reset-password", "change-password"] as const;
type BackendAuthWrite = (typeof authWrites)[number];
export type BackendAuthOperation = BackendAuthWrite | "session" | "admin-access";
export type BackendSession = { userId: string; displayName: string; role: "learner" | "admin" };

export function isBackendAuthWrite(value: string): value is BackendAuthWrite {
  return authWrites.some(operation => operation === value);
}

export class BackendAuthUnavailable extends Error {
  constructor() {
    super("Backend authentication is unavailable.");
  }
}

function configuredOrigin(value: string) {
  try {
    const url = new URL(value);
    if ((url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password
      && url.pathname === "/" && !url.search && !url.hash) return url.origin;
  } catch { /* Invalid origin. */ }
  throw new BackendAuthUnavailable();
}

export function authFrontendOrigin() {
  return configuredOrigin(process.env.AUTH_FRONTEND_ORIGIN ?? "http://localhost:3000");
}

export function backendApiOrigin() {
  return configuredOrigin(process.env.BACKEND_API_ORIGIN ?? "http://localhost:5000");
}

export function isBackendSessionToken(token: string | undefined): token is string {
  return typeof token === "string" && /^[a-f0-9]{64}$/i.test(token);
}

export async function backendAuthRequest(operation: BackendAuthOperation, token?: string, body?: string) {
  const origin = backendApiOrigin();
  const method = operation === "session" || operation === "admin-access" ? "GET" : "POST";
  const path = operation === "admin-access" ? "/api/admin/access" : `/api/auth/${operation}`;
  const headers = new Headers({ Accept: "application/json" });
  if (isBackendSessionToken(token)) headers.set("Cookie", `${backendSessionCookie}=${token}`);
  if (method === "POST") headers.set("Origin", authFrontendOrigin());
  if (body !== undefined) headers.set("Content-Type", "application/json");

  try {
    return await fetch(new URL(path, origin), {
      method, headers, body, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new BackendAuthUnavailable();
  }
}

export async function relayBackendAuth(operation: BackendAuthOperation, token?: string, body?: string) {
  const response = await backendAuthRequest(operation, token, body);
  const headers = new Headers({ "Cache-Control": "no-store" });
  const contentType = response.headers.get("Content-Type");
  if (contentType) headers.set("Content-Type", contentType);
  for (const cookie of response.headers.getSetCookie()) {
    if (cookie.startsWith(`${backendSessionCookie}=`)) headers.append("Set-Cookie", cookie);
  }
  return new Response(response.body, { status: response.status, headers });
}

export async function readBackendSession(token: string | undefined): Promise<BackendSession | null> {
  if (!isBackendSessionToken(token)) return null;

  const response = await backendAuthRequest("session", token);
  if (response.status === 401) return null;
  if (!response.ok) throw new BackendAuthUnavailable();

  const data: unknown = await response.json().catch(() => null);
  if (!data || typeof data !== "object" || !("userId" in data) || !("displayName" in data) || !("role" in data)
    || typeof data.userId !== "string" || typeof data.displayName !== "string"
    || (data.role !== "learner" && data.role !== "admin")) throw new BackendAuthUnavailable();

  return { userId: data.userId, displayName: data.displayName, role: data.role };
}
