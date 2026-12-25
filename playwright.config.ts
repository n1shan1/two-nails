import { defineConfig } from "@playwright/test";

const PORT = 3141;
const LIVE = process.env.LIVE; // Such as LIVE=https://two-nails.vercel.app, to test the published site.

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  use: { baseURL: LIVE ?? `http://localhost:${PORT}`, actionTimeout: 10_000, trace: "retain-on-failure" },
  webServer: LIVE ? undefined : { command: `npm run start -- --port ${PORT}`, url: `http://localhost:${PORT}` },
});
