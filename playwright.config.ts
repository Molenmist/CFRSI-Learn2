import { defineConfig } from "@playwright/test";

// Needs a running app, a migrated and seeded database, and the judge for the coding journeys.
// See README "Running the end-to-end tests". Set E2E_BASE_URL to test an already running server.
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  retries: 0,
  workers: 1, // journeys share one database
  use: { baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000", trace: "retain-on-failure" },
  webServer: process.env.E2E_BASE_URL ? undefined : { command: "npm run dev", url: "http://localhost:3000/api/health", reuseExistingServer: true, timeout: 120_000 },
});
