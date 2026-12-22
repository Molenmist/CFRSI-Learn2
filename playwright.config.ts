import { defineConfig } from "@playwright/test";

// Needs a running app, a migrated and seeded database, and the judge for the coding journeys.
// See README "Running the end-to-end tests". Set E2E_BASE_URL to test an already running server.
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  retries: 0,
  workers: 1, // journeys share one database
  use: { baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000", trace: "retain-on-failure" },
  // The journeys sign students up through Learn itself and open pages without the portal, so the test server runs with the
  // two development-only switches. Production ignores both: sign-up stays closed and the admission gate stays on.
  // When testing an already running server (E2E_BASE_URL) set ALLOW_LOCAL_REGISTRATION=1 and LEARN_REQUIRE_ADMISSION=0 on it.
  webServer: process.env.E2E_BASE_URL ? undefined : { command: "npm run dev", url: "http://localhost:3000/api/health", reuseExistingServer: true, timeout: 120_000, env: { ALLOW_LOCAL_REGISTRATION: "1", LEARN_REQUIRE_ADMISSION: "0" } },
});
