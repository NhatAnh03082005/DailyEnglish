import "server-only";

import { cookies } from "next/headers";
import type { HomeProgress } from "@/shared/api/generated/model";
import { backendApiOrigin, isBackendSessionToken } from "@/shared/auth/backend";
import { backendSessionCookie } from "@/shared/auth/config";

export async function readHomeProgress(): Promise<HomeProgress | null> {
  const token = (await cookies()).get(backendSessionCookie)?.value;
  if (!isBackendSessionToken(token)) return null;
  try {
    const response = await fetch(new URL("/api/progress/home", backendApiOrigin()), {
      headers: { Cookie: `${backendSessionCookie}=${token}`, Accept: "application/json" },
      cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(5000),
    });
    return response.ok ? await response.json() as HomeProgress : null;
  } catch {
    return null;
  }
}
