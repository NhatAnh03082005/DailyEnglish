import type { NextRequest } from "next/server";

import { googleAuthEnabled } from "@/shared/auth/config";
import { handlers } from "@/shared/auth/google";

export const runtime = "nodejs";

export function GET(request: NextRequest) {
  if (!googleAuthEnabled) return new Response(null, { status: 404 });
  return handlers.GET(request);
}

export function POST(request: NextRequest) {
  if (!googleAuthEnabled) return new Response(null, { status: 404 });
  return handlers.POST(request);
}
