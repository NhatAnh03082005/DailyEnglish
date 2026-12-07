const authMode = process.env.DAILYENGLISH_AUTH_MODE ?? "backend";

export const backendAuthEnabled = authMode === "backend";

export const mockAuthEnabled = authMode === "mock" && process.env.NODE_ENV === "development"
  && !process.env.VERCEL
  && process.env.APP_ENV !== "production";

export const googleAuthEnabled = authMode === "mock" && Boolean(
  process.env.AUTH_GOOGLE_ID?.trim()
  && process.env.AUTH_GOOGLE_SECRET?.trim()
  && process.env.AUTH_SECRET?.trim(),
);

export const mockSessionCookie = "dailyenglish_session";
export const backendSessionCookie = "dailyenglish_session";

export function isMockRole(value: unknown): value is "learner" | "admin" {
  return mockAuthEnabled && (value === "learner" || value === "admin");
}
