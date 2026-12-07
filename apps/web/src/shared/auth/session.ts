import "server-only";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { routes, safeReturnTo } from "@/shared/lib/routes";

import { readBackendSession } from "./backend";
import { backendAuthEnabled, backendSessionCookie, googleAuthEnabled, isMockRole, mockSessionCookie } from "./config";
import { auth, signOut } from "./google";

const mockIdentityCookie = "dailyenglish_mock_identity";
const mockNameCookie = "dailyenglish_mock_name";

function initialsFor(name: string) {
  const words = name.split(/\s+/);
  return [words[0], words.length > 1 ? words.at(-1) : undefined]
    .filter(Boolean).map((word) => Array.from(word ?? "")[0]).join("").toLocaleUpperCase("vi");
}

export type Session = {
  userId: string;
  displayName: string;
  initials: string;
  role: "learner" | "admin";
  isMock: boolean;
};

export const getSession = cache(async (): Promise<Session | null> => {
  if (backendAuthEnabled) {
    const cookieStore = await cookies();
    const session = await readBackendSession(cookieStore.get(backendSessionCookie)?.value);
    return session ? { ...session, initials: initialsFor(session.displayName), isMock: false } : null;
  }

  if (googleAuthEnabled) {
    const { user } = await auth() ?? {};
    if (user?.id) {
      const displayName = user.name?.trim() || "Học viên";
      return { userId: `google:${user.id}`, displayName, initials: initialsFor(displayName), role: "learner", isMock: false };
    }
  }

  const cookieStore = await cookies();
  const role = cookieStore.get(mockSessionCookie)?.value;

  if (!isMockRole(role)) return null;

  const identity = cookieStore.get(mockIdentityCookie)?.value;
  const displayName = cookieStore.get(mockNameCookie)?.value?.trim() || (role === "admin" ? "Quản trị viên" : "Minh An");
  return {
    userId: identity && /^[a-f0-9]{32}$/.test(identity) ? `mock:${identity}` : `mock:${role}`,
    displayName,
    initials: cookieStore.has(mockNameCookie) ? initialsFor(displayName) : role === "admin" ? "QT" : "AN",
    role,
    isMock: true,
  };
});

export async function requireSession(returnTo: string): Promise<Session> {
  const session = await getSession();
  if (!session) {
    redirect(`${routes.login}?returnTo=${encodeURIComponent(safeReturnTo(returnTo))}`);
  }
  return session;
}

export async function requireAdmin(): Promise<Session> {
  const session = await getSession();
  if (!session) {
    redirect(`${routes.login}?returnTo=${encodeURIComponent(routes.adminEtl)}`);
  }
  if (session.role !== "admin") redirect(routes.app);
  return session;
}

export async function setMockSession(role: Session["role"], remember = true, email = "", displayName = ""): Promise<void> {
  if (!isMockRole(role)) throw new Error("Local mock authentication is disabled.");
  const cookieStore = await cookies();
  const options = {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    ...(remember ? { maxAge: 60 * 60 * 24 * 7 } : {}),
  };
  cookieStore.set(mockSessionCookie, role, options);
  cookieStore.set(mockIdentityCookie, createHash("sha256").update(`${role}:${email.toLowerCase()}`).digest("hex").slice(0, 32), options);
  if (displayName.trim()) cookieStore.set(mockNameCookie, displayName.trim().slice(0, 60), options);
  else cookieStore.delete(mockNameCookie);
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(mockSessionCookie);
  cookieStore.delete(mockIdentityCookie);
  cookieStore.delete(mockNameCookie);
  if (googleAuthEnabled) await signOut({ redirect: false, redirectTo: routes.home });
}
