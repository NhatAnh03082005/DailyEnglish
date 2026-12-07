import { defineConfig } from "orval";

export default defineConfig({
  dailyEnglish: {
    input: "./openapi/dailyenglish.v1.yaml",
    output: {
      target: "./src/shared/api/generated/dailyEnglish.ts",
      schemas: "./src/shared/api/generated/model",
      client: "fetch",
      mode: "split",
      clean: true,
      baseUrl: "/api/backend",
    },
  },
});
