"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";

import { backendAuthRequest, isBackendSessionToken } from "@/shared/auth/backend";
import { backendAuthEnabled, backendSessionCookie, googleAuthEnabled, mockAuthEnabled } from "@/shared/auth/config";
import { signIn } from "@/shared/auth/google";
import { clearSession, setMockSession } from "@/shared/auth/session";
import { routes, safeReturnTo } from "@/shared/lib/routes";

export async function startGoogleSignIn(formData: FormData) {
  const returnTo = safeReturnTo(String(formData.get("returnTo") ?? routes.app));
  if (!googleAuthEnabled) {
    if (!mockAuthEnabled) redirect(`${routes.login}?error=google_unavailable`);
    await setMockSession("learner", true, "google-mock@dailyenglish.local", "Học viên Google mẫu");
    redirect(returnTo);
  }
  await signIn("google", { redirectTo: returnTo });
}

async function completeBackendEmailAuth(operation: "login" | "register", fields: object, returnTo: string): Promise<never> {
  const page = operation === "register" ? routes.register : routes.login;
  let error: string | undefined;
  try {
    const cookieStore = await cookies();
    const response = await backendAuthRequest(operation, cookieStore.get(backendSessionCookie)?.value, JSON.stringify(fields));
    if (response.ok) {
      const result = new NextResponse(null, { headers: response.headers });
      const cookie = result.cookies.get(backendSessionCookie);
      if (cookie && isBackendSessionToken(cookie.value)) cookieStore.set(cookie);
      else error = "backend_unavailable";
    } else if (response.status === 409 && operation === "register") error = "email_taken";
    else if (response.status === 401) error = "invalid_credentials";
    else if (response.status === 400) error = operation === "register" ? "invalid_registration" : "invalid";
    else if (response.status === 403) error = "auth_forbidden";
    else error = "backend_unavailable";
  } catch {
    error = "backend_unavailable";
  }

  if (error) redirect(`${page}?error=${error}&returnTo=${encodeURIComponent(returnTo)}`);
  redirect(returnTo);
}

export async function loginAction(formData: FormData): Promise<never> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const returnTo = safeReturnTo(String(formData.get("returnTo") ?? routes.app));

  if (backendAuthEnabled) return completeBackendEmailAuth("login", { email, password, remember: formData.has("remember") }, returnTo);
  if (!mockAuthEnabled) redirect(`${routes.login}?error=email_unavailable`);

  if (!email || password.length < 8) {
    redirect(`${routes.login}?error=invalid&returnTo=${encodeURIComponent(returnTo)}`);
  }

  const role = email.toLowerCase() === "admin@dailyenglish.local" ? "admin" : "learner";
  await setMockSession(role, formData.has("remember"), email);
  redirect(returnTo);
}

export async function registerAction(formData: FormData): Promise<never> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const returnTo = safeReturnTo(String(formData.get("returnTo") ?? routes.app));
  const displayName = String(formData.get("displayName") ?? "");

  if (backendAuthEnabled) return completeBackendEmailAuth("register", { email, password, displayName }, returnTo);
  if (!mockAuthEnabled) redirect(`${routes.register}?error=email_unavailable`);

  if (!email || password.length < 8) {
    redirect(`${routes.register}?error=invalid&returnTo=${encodeURIComponent(returnTo)}`);
  }

  await setMockSession("learner", true, email, displayName);
  redirect(returnTo);
}

export async function logoutAction(): Promise<never> {
  if (backendAuthEnabled) {
    const cookieStore = await cookies();
    const response = await backendAuthRequest("logout", cookieStore.get(backendSessionCookie)?.value).catch(() => null);
    if (!response?.ok) redirect(`${routes.login}?error=backend_unavailable`);
  }
  await clearSession();
  redirect(routes.home);
}
