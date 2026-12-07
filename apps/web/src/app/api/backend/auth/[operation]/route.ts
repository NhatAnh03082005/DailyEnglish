import type { NextRequest } from "next/server";

import { authFrontendOrigin, relayBackendAuth } from "@/shared/auth/backend";
import { backendAuthEnabled, backendSessionCookie } from "@/shared/auth/config";

type Context = { params: Promise<{ operation: string }> };

function error(status: number, code: string, message: string) {
  return Response.json({ code, message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: NextRequest, { params }: Context) {
  if (!backendAuthEnabled || (await params).operation !== "session") return error(404, "not_found", "Không tìm thấy API.");
  try { return await relayBackendAuth("session", request.cookies.get(backendSessionCookie)?.value); }
  catch { return error(503, "backend_unavailable", "Dịch vụ đăng nhập đang tạm gián đoạn."); }
}

export async function POST(request: NextRequest, { params }: Context) {
  const { operation } = await params;
  if (!backendAuthEnabled || (operation !== "login" && operation !== "register" && operation !== "logout")) {
    return error(404, "not_found", "Không tìm thấy API.");
  }

  try {
    if (request.headers.get("Origin") !== authFrontendOrigin()) return error(403, "invalid_origin", "Nguồn yêu cầu không hợp lệ.");
    const token = request.cookies.get(backendSessionCookie)?.value;
    if (operation === "logout") return await relayBackendAuth(operation, token);
    if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
      return error(415, "unsupported_media_type", "API yêu cầu dữ liệu JSON.");
    }
    if (Number(request.headers.get("Content-Length")) > 4096) return error(413, "payload_too_large", "Nội dung yêu cầu quá lớn.");
    const body = await request.text();
    if (new TextEncoder().encode(body).byteLength > 4096) return error(413, "payload_too_large", "Nội dung yêu cầu quá lớn.");
    return await relayBackendAuth(operation, token, body);
  } catch {
    return error(503, "backend_unavailable", "Dịch vụ đăng nhập đang tạm gián đoạn.");
  }
}
