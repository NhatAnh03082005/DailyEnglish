import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { readBackendSession } from "@/shared/auth/backend";
import { backendAuthEnabled, backendSessionCookie, googleAuthEnabled, isMockRole, mockSessionCookie } from "@/shared/auth/config";
import { auth } from "@/shared/auth/google";
import { routes } from "@/shared/lib/routes";

function checkAccess(request: NextRequest, role: "learner" | "admin" | null) {
  const returnTo = `${request.nextUrl.pathname}${request.nextUrl.search}`;

  if (!role) {
    const loginUrl = new URL(routes.login, request.url);
    loginUrl.searchParams.set("returnTo", returnTo);
    return NextResponse.redirect(loginUrl);
  }

  if (request.nextUrl.pathname.startsWith("/admin") && role !== "admin") {
    return NextResponse.redirect(new URL(routes.app, request.url));
  }

  return NextResponse.next();
}

function checkLocalAccess(request: NextRequest, googleUserId?: string) {
  const role = request.cookies.get(mockSessionCookie)?.value;
  return checkAccess(request, googleUserId ? "learner" : isMockRole(role) ? role : null);
}

const googleProxy = auth((request) => checkLocalAccess(request, request.auth?.user?.id));

export async function proxy(request: NextRequest, event: Parameters<typeof googleProxy>[1]) {
  if (backendAuthEnabled) {
    try {
      const session = await readBackendSession(request.cookies.get(backendSessionCookie)?.value);
      return checkAccess(request, session?.role ?? null);
    } catch {
      return new NextResponse("Dịch vụ đăng nhập đang tạm gián đoạn. Vui lòng thử lại.", {
        status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
  }
  if (googleAuthEnabled) return googleProxy(request, event);
  return checkLocalAccess(request);
}

export const config = {
  matcher: ["/app/:path*", "/admin/:path*"],
};
