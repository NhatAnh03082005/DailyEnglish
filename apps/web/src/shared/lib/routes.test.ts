import { describe, expect, it } from "vitest";

import { routes, safeReturnTo } from "@/shared/lib/routes";

describe("safeReturnTo", () => {
  it("keeps an internal route and its query", () => {
    expect(safeReturnTo("/app/practice?exam=toeic&part=5")).toBe(
      "/app/practice?exam=toeic&part=5",
    );
  });

  it("rejects protocol-relative redirects", () => {
    expect(safeReturnTo("//malicious.example/path")).toBe(routes.app);
  });

  it("rejects absolute external URLs", () => {
    expect(safeReturnTo("https://malicious.example/path")).toBe(routes.app);
  });

  it("uses the app entry when the value is absent", () => {
    expect(safeReturnTo(undefined)).toBe(routes.app);
  });
});
