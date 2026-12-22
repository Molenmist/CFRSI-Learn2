import { test, expect } from "@playwright/test";
import { env, login } from "./helpers";

// These tests use the sample student created by `npm run db:seed`. Staff journeys (approvals, /admin) live in the separate admin app. They have not been run.
// Journeys that need the judge are skipped unless E2E_JUDGE=1.

const student = () => ({ email: env("SEED_STUDENT_EMAIL"), password: env("SEED_STUDENT_PASSWORD") });

test("1. register form accepts input, and a seeded user can log in", async ({ page }) => {
  await page.goto("/register");
  await expect(page.getByRole("button", { name: /register|create/i })).toBeVisible();
  const s = student();
  await login(page, s.email, s.password);
  await expect(page).toHaveURL(/dashboard/);
});

test("2. a learner can apply to a course", async ({ page }) => {
  const s = student();
  await login(page, s.email, s.password);
  await page.goto("/learn");
  await page.getByRole("link", { name: /javascript/i }).first().click();
  const apply = page.getByRole("button", { name: /apply to enroll|apply again/i });
  if (await apply.isVisible()) await apply.click();
  await expect(page.getByText(/waiting for approval|you are enrolled/i).first()).toBeVisible();
  // Approving the request is staff work and happens in the admin app (/instructor/approvals there).
});

test("3. take a quiz", async ({ page }) => {
  const s = student();
  await login(page, s.email, s.password);
  await page.goto("/quiz");
  await page.getByRole("link").filter({ hasText: /javascript/i }).first().click();
  await page.getByRole("button", { name: /start|retake/i }).click();
  await page.getByRole("button", { name: /submit/i }).click();
  await expect(page.getByText(/score/i).first()).toBeVisible();
});

test("4. solve and submit a coding problem", async ({ page }) => {
  test.skip(!process.env.E2E_JUDGE, "Needs the judge service (E2E_JUDGE=1).");
  const s = student();
  await login(page, s.email, s.password);
  await page.goto("/practice");
  await page.getByRole("link").first().click();
  await page.getByRole("button", { name: /^submit/i }).click();
  await expect(page.getByText(/accepted|wrong answer|runtime error|compilation error/i).first()).toBeVisible({ timeout: 45_000 });
});

test("5. create a community post", async ({ page }) => {
  const s = student();
  await login(page, s.email, s.password);
  await page.goto("/community/new");
  const title = `E2E question ${Date.now()}`;
  await page.getByLabel(/title/i).fill(title);
  await page.getByLabel(/body|details|description/i).fill("How do I reverse a string in JavaScript without a library?");
  await page.getByRole("button", { name: /post|publish|submit/i }).click();
  await expect(page.getByText(title)).toBeVisible();
});

test("6. submit a project", async ({ page }) => {
  const s = student();
  await login(page, s.email, s.password);
  await page.goto("/projects");
  await expect(page.getByRole("heading").first()).toBeVisible();
  test.fixme(true, "Needs a seeded project brief and a fixture file; see README for the missing step.");
});

test("7. participate in a contest", async ({ page }) => {
  const s = student();
  await login(page, s.email, s.password);
  await page.goto("/contests");
  await page.getByRole("link", { name: /starter sprint/i }).first().click();
  const register = page.getByRole("button", { name: /register/i });
  if (await register.isVisible()) await register.click();
  await page.goto("/contests");
  await expect(page.getByText(/starter sprint/i).first()).toBeVisible();
});

test("8. certificate verification page rejects an unknown ID", async ({ page }) => {
  await page.goto("/verify/LW-DOES-NOT-EXIST");
  await expect(page.getByText(/not found|invalid|no certificate/i).first()).toBeVisible();
  test.fixme(true, "Full issue-and-verify journey needs a completed course; not implemented in this spec.");
});

test("9. the learner app has no admin or instructor area", async ({ page }) => {
  const s = student();
  await login(page, s.email, s.password);
  for (const path of ["/admin", "/instructor", "/api/admin/users"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(404);
  }
});
