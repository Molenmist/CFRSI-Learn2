import type { Page } from "@playwright/test";

/** Reads a link the dev server printed to its log. The server is started by Playwright's webServer, so the
 *  helper instead verifies through the database-free route: tests use the seeded, pre-verified accounts. */
export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Set ${name} to run this test (see README, "Running the end-to-end tests").`);
  return v;
}

export async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL("**/dashboard");
}
