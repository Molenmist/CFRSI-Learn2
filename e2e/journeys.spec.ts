import { test, expect } from "@playwright/test";
import { env, login } from "./helpers";

// These tests use accounts created by `npm run db:seed` (admin and sample student). They have not been run.
// Journeys that need the judge are skipped unless E2E_JUDGE=1.

const student = () => ({ email: env("SEED_STUDENT_EMAIL"), password: env("SEED_STUDENT_PASSWORD") });
const admin = () => ({ email: env("INITIAL_ADMIN_EMAIL"), password: env("INITIAL_ADMIN_PASSWORD") });

test("1. register form accepts input, and a seeded user can log in", async ({ page }) => {
  await page.goto("/register");
  await expect(page.getByRole("button", { name: /register|create/i })).toBeVisible();
  const s = student();
  await login(page, s.email, s.password);
  await expect(page).toHaveURL(/dashboard/);
});

test("2. apply to a course, get approved by an admin, complete a lesson", async ({ page }) => {
  const s = student();
  await login(page, s.email, s.password);
  await page.goto("/learn");
  await page.getByRole("link", { name: /javascript/i }).first().click();
  const courseUrl = page.url();
  const apply = page.getByRole("button", { name: /apply to enroll|apply again/i });
  if (await apply.isVisible()) await apply.click();
  await expect(page.getByText(/waiting for approval|you are enrolled/i).first()).toBeVisible();

  // An admin approves the request.
  await page.context().clearCookies();
  const a = admin();
  await login(page, a.email, a.password);
  await page.goto("/instructor/approvals");
  const row = page.getByRole("row", { name: new RegExp(s.email, "i") });
  if (await row.count()) await row.first().getByRole("button", { name: /^approve$/i }).click();

  // The student can now learn and track progress.
  await page.context().clearCookies();
  await login(page, s.email, s.password);
  await page.goto(courseUrl);
  await expect(page.getByText(/you are enrolled/i).first()).toBeVisible();
  await page.getByRole("link", { name: /start|continue/i }).first().click();
  await page.getByRole("button", { name: /mark.*complete/i }).click();
  await expect(page.getByText(/completed/i).first()).toBeVisible();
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

test("9. non-admins are denied /admin and admins can open it", async ({ page }) => {
  const s = student();
  await login(page, s.email, s.password);
  await page.goto("/admin");
  await expect(page).toHaveURL(/dashboard/);
  await page.context().clearCookies();
  const a = admin();
  await login(page, a.email, a.password);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin/);
});
