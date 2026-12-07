import type { NextRequest } from "next/server";

import { relayBackendAuth } from "@/shared/auth/backend";
import { backendAuthEnabled, backendSessionCookie } from "@/shared/auth/config";

export async function GET(request: NextRequest) {
  if (!backendAuthEnabled) return new Response(null, { status: 404 });
  try {
    return await relayBackendAuth("admin-access", request.cookies.get(backendSessionCookie)?.value);
  } catch {
    return Response.json({ code: "backend_unavailable", message: "Dịch vụ đăng nhập đang tạm gián đoạn." }, {
      status: 503, headers: { "Cache-Control": "no-store" },
    });
  }
}
