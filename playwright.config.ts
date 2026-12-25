import { defineConfig } from "@playwright/test";

const PORT = 3141;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  use: { baseURL: `http://localhost:${PORT}`, actionTimeout: 10_000, trace: "retain-on-failure" },
  webServer: { command: `npm run start -- --port ${PORT}`, url: `http://localhost:${PORT}` },
});
