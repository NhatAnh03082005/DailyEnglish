import type { NextRequest } from "next/server";

import { authFrontendOrigin, isBackendSessionToken } from "@/shared/auth/backend";
import { backendAuthEnabled, backendSessionCookie } from "@/shared/auth/config";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function backendPath(parts: string[], method: string) {
  const [resource, id, action] = parts;
  if (resource === "vocabulary" && id === "words" && parts.length === 2) return "/api/vocabulary/words";
  if (resource === "vocabulary" && id === "quiz" && method === "POST" &&
    (parts.length === 2 || (parts.length === 3 && action === "answers"))) return `/api/${parts.join("/")}`;
  if (resource === "vocabulary" && id === "quiz" && method === "GET" && parts.length === 3 && uuid.test(action)) {
    return `/api/${parts.join("/")}`;
  }
  if (resource === "progress" && method === "GET" && parts.length === 2 && (id === "summary" || id === "activities")) {
    return `/api/${parts.join("/")}`;
  }
  if (method === "GET" && resource === "practice-tests" && parts.length === 1) return "/api/practice-tests";
  if (resource !== "attempts") return null;
  if (method === "POST" && parts.length === 1) return "/api/attempts";
  if (!id || !uuid.test(id) || parts.length > 3) return null;
  if (method === "GET" && (!action || action === "result" || action === "mistakes")) return `/api/${parts.join("/")}`;
  if (method === "POST" && (action === "answers" || action === "submit")) return `/api/${parts.join("/")}`;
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
    const headers = new Headers({ Cookie: `${backendSessionCookie}=${token}`, Accept: "application/json" });
    let body: string | undefined;
    if (request.method === "POST") {
      const isSubmit = path.endsWith("/submit");
      const origin = authFrontendOrigin();
      if (request.headers.get("Origin") !== origin) return error(403, "invalid_origin", "Nguồn yêu cầu không hợp lệ.");
      headers.set("Origin", origin);
      const key = request.headers.get("Idempotency-Key");
      if (key) headers.set("Idempotency-Key", key);
      if (request.body) {
        if (Number(request.headers.get("Content-Length")) > 4096) return error(413, "payload_too_large", "Dữ liệu quá lớn.");
        if (!isSubmit && !request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) {
          return error(415, "unsupported_media_type", "API yêu cầu JSON.");
        }
        const reader = request.body.getReader();
        const decoder = new TextDecoder();
        let bytes = 0;
        body = "";
        for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
          bytes += chunk.value.byteLength;
          if (bytes > 4096) {
            await reader.cancel();
            return error(413, "payload_too_large", "Dữ liệu quá lớn.");
          }
          body += decoder.decode(chunk.value, { stream: true });
        }
        body += decoder.decode();
        if (isSubmit) {
          if (bytes > 0) return error(400, "unexpected_submit_body", "Yêu cầu nộp bài không nhận dữ liệu bổ sung.");
          body = undefined;
        } else headers.set("Content-Type", "application/json");
      }
    }
    const upstream = new URL(path, process.env.BACKEND_API_ORIGIN ?? "http://localhost:5000");
    upstream.search = request.nextUrl.search;
    const response = await fetch(upstream, {
      method: request.method, headers, body, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000),
    });
    const outgoing = new Headers({ "Cache-Control": "no-store" });
    const contentType = response.headers.get("Content-Type");
    if (contentType) outgoing.set("Content-Type", contentType);
    return new Response(response.body, { status: response.status, headers: outgoing });
  } catch {
    return error(503, "backend_unavailable", "Không kết nối được máy chủ làm bài. Vui lòng thử lại.");
  }
}

export const GET = handle;
export const POST = handle;
