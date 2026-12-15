import type { NextRequest } from "next/server";

import { writingPreviewEnabled } from "@/features/writing/config";
import { authFrontendOrigin, isBackendSessionToken } from "@/shared/auth/backend";
import { backendAuthEnabled, backendSessionCookie } from "@/shared/auth/config";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function backendPath(parts: string[], method: string) {
  const [resource, id, action] = parts;
  if (resource === "admin" && id === "etl" && action === "jobs" &&
    (parts.length === 3 ||
      (method === "GET" && parts.length === 4 && ["study4-collection", "review-summary"].includes(parts[3])) ||
      (method === "POST" && parts.length === 4 && ["approve-all", "publish-all", "study4-backfill-full-audio"].includes(parts[3])) ||
      (uuid.test(parts[3] ?? "") &&
      ((method === "GET" && parts.length === 4) ||
        (method === "GET" && parts.length === 6 && parts[4] === "media" && /^[a-z0-9-]{1,80}$/.test(parts[5])) ||
        (method === "POST" && parts.length === 5 && ["approve", "approve-all", "reject", "publish", "publish-all", "replay", "retry"].includes(parts[4])))))) {
    return `/api/${parts.join("/")}`;
  }
  if (resource === "admin" && id === "etl") {
    if (method === "GET" && parts.length === 3 && (action === "word-sources" || action === "word-sets"))
      return `/api/${parts.join("/")}`;
    if (action === "word-sets" && uuid.test(parts[3] ?? "") &&
      ((parts.length === 4 && (method === "GET" || method === "PUT")) ||
        (parts.length === 5 && method === "POST" && parts[4] === "publish")))
      return `/api/${parts.join("/")}`;
  }
  if (resource === "vocabulary" && id === "sets") {
    if (method === "GET" && parts.length === 2) return "/api/vocabulary/sets";
    if (uuid.test(action ?? "") &&
      ((method === "GET" && (parts.length === 3 ||
        (parts.length === 6 && parts[3] === "media" && uuid.test(parts[4]) && parts[5] === "audio"))) ||
        (method === "POST" && parts.length === 4 && parts[3] === "words")))
      return `/api/${parts.join("/")}`;
  }
  if (resource === "vocabulary" && id === "words" && parts.length === 2) return "/api/vocabulary/words";
  if (resource === "vocabulary" && id === "words" && method === "GET" && parts.length === 5 &&
    action === "media" && uuid.test(parts[3]) && parts[4] === "audio") return `/api/${parts.join("/")}`;
  if (resource === "vocabulary" && id === "quiz" && method === "POST" &&
    (parts.length === 2 || (parts.length === 3 && action === "answers"))) return `/api/${parts.join("/")}`;
  if (resource === "vocabulary" && id === "quiz" && method === "GET" && uuid.test(action) &&
    (parts.length === 3 || (parts.length === 6 && parts[3] === "media" && uuid.test(parts[4]) && parts[5] === "audio"))) {
    return `/api/${parts.join("/")}`;
  }
  if (resource === "progress" && method === "GET" && parts.length === 2 && (id === "summary" || id === "activities" || id === "home")) {
    return `/api/${parts.join("/")}`;
  }
  if (resource === "leaderboard" && method === "GET" && parts.length === 1) return "/api/leaderboard";
  if (resource === "lumi" && ((method === "GET" && parts.length === 1) ||
    (method === "PUT" && parts.length === 2 && id === "equipment"))) return `/api/${parts.join("/")}`;
  if (resource === "account" && parts.length === 2 && (id === "profile" || id === "goals") && (method === "GET" || method === "PUT")) {
    return `/api/${parts.join("/")}`;
  }
  if (resource === "writing" && writingPreviewEnabled) {
    if (id === "prompts" && method === "GET" && parts.length === 2) return "/api/writing/prompts";
    if (id !== "attempts") return null;
    if (parts.length === 2 && method === "POST") return "/api/writing/attempts";
    if (!action || !uuid.test(action)) return null;
    if (method === "GET" && parts.length === 3) return `/api/writing/attempts/${action}`;
    if (method === "POST" && parts.length === 4 && ["draft", "submit"].includes(parts[3])) return `/api/${parts.join("/")}`;
    return null;
  }
  if (method === "GET" && resource === "practice-tests" && parts.length === 1) return "/api/practice-tests";
  if (method === "PUT" && resource === "practice-tests" && parts.length === 3 && uuid.test(id ?? "") &&
    action === "bookmark") return `/api/${parts.join("/")}`;
  if (resource !== "attempts") return null;
  if (method === "POST" && parts.length === 1) return "/api/attempts";
  if (!id || !uuid.test(id)) return null;
  if (method === "GET" && action === "media" && parts.length === 5 &&
    uuid.test(parts[3]) && ["audio", "image"].includes(parts[4])) return `/api/${parts.join("/")}`;
  if (parts.length > 3) return null;
  if (method === "GET" && (!action || ["result", "mistakes", "review", "transcripts", "vocabulary"].includes(action))) return `/api/${parts.join("/")}`;
  if (method === "POST" && ["answers", "submit", "retry-mistakes", "complete-listening"].includes(action ?? "")) return `/api/${parts.join("/")}`;
  return null;
}

function error(status: number, code: string, message: string) {
  return Response.json({ code, message }, { status, headers: { "Cache-Control": "no-store" } });
}

async function handle(request: NextRequest, context: { params: Promise<{ practice: string[] }> }) {
  const path = backendPath((await context.params).practice, request.method);
  if (!backendAuthEnabled || !path) return error(404, "not_found", "Không tìm thấy API.");
  const token = request.cookies.get(backendSessionCookie)?.value;
  if (!isBackendSessionToken(token)) return error(401, "unauthorized", "Vui lòng đăng nhập để làm bài.");
  try {
    const media = path.includes("/media/");
    const headers = new Headers({ Cookie: `${backendSessionCookie}=${token}`, Accept: media ? "*/*" : "application/json" });
    if (media) {
      for (const name of ["Range", "If-Range"]) {
        const value = request.headers.get(name);
        if (value) headers.set(name, value);
      }
    }
    let body: string | undefined;
    if (request.method === "POST" || request.method === "PUT") {
      const writing = path.startsWith("/api/writing/");
      const wordSet = path.startsWith("/api/admin/etl/word-sets/");
      const noBody = !writing && !wordSet && /\/(submit|approve|approve-all|publish|publish-all|replay|retry|complete-listening)$/.test(path);
      const byteLimit = writing && path.endsWith("/draft") ? 96 * 1024 : wordSet ? 8192 : 4096;
      const origin = authFrontendOrigin();
      if (request.headers.get("Origin") !== origin) return error(403, "invalid_origin", "Nguồn yêu cầu không hợp lệ.");
      headers.set("Origin", origin);
      const key = request.headers.get("Idempotency-Key");
      if (key) headers.set("Idempotency-Key", key);
      if (request.body) {
        if (Number(request.headers.get("Content-Length")) > byteLimit) return error(413, "payload_too_large", "Dữ liệu quá lớn.");
        if (!noBody && !request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) {
          return error(415, "unsupported_media_type", "API yêu cầu JSON.");
        }
        const reader = request.body.getReader();
        const decoder = new TextDecoder();
        let bytes = 0;
        body = "";
        for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
          bytes += chunk.value.byteLength;
          if (bytes > byteLimit) {
            await reader.cancel();
            return error(413, "payload_too_large", "Dữ liệu quá lớn.");
          }
          body += decoder.decode(chunk.value, { stream: true });
        }
        body += decoder.decode();
        if (noBody) {
          if (bytes > 0) return error(400, path.endsWith("/submit") ? "unexpected_submit_body" : "unexpected_body", "Thao tác này không nhận dữ liệu bổ sung.");
          body = undefined;
        } else headers.set("Content-Type", "application/json");
      }
    }
    const upstream = new URL(path, process.env.BACKEND_API_ORIGIN ?? "http://localhost:5000");
    upstream.search = request.nextUrl.search;
    const response = await fetch(upstream, {
      method: request.method, headers, body, cache: "no-store", redirect: "manual",
      signal: AbortSignal.timeout(path.startsWith("/api/admin/etl/jobs/") && path.endsWith("/publish-all") ? 180000 :
        path.startsWith("/api/admin/etl/") && path.endsWith("/publish") ? 60000 : 8000),
    });
    const outgoing = new Headers({ "Cache-Control": "no-store" });
    const contentType = response.headers.get("Content-Type");
    if (contentType) outgoing.set("Content-Type", contentType);
    const totalCount = response.headers.get("X-Total-Count");
    if (path === "/api/practice-tests" && totalCount !== null) outgoing.set("X-Total-Count", totalCount);
    if (media) {
      for (const name of ["Accept-Ranges", "Content-Range", "Content-Length", "ETag"]) {
        const value = response.headers.get(name);
        if (value) outgoing.set(name, value);
      }
    }
    return new Response(response.body, { status: response.status, headers: outgoing });
  } catch {
    return error(503, "backend_unavailable", "Không kết nối được máy chủ làm bài. Vui lòng thử lại.");
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
