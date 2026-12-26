import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const origin = "https://127.0.0.1:3100";
assert.equal(process.env.CI, "true");
assert.equal(process.env.EXECUTION_CONTROLS_TEST_TARGET, "local-disposable");
assert.equal(process.env.DATABASE_URL, "postgres://execution_ci:disposable_ci_only@127.0.0.1:54329/before_launch_execution_ci");
assert.ok(process.env.EXECUTION_CONTROLS_OPERATOR_KEY?.length >= 32);

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ ignoreHTTPSErrors: true, serviceWorkers: "block" });
  await page.route("**/*", route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
  await page.goto(origin + "/clients");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.goto(origin + "/login");
  await page.getByLabel("Operator access key").fill(process.env.EXECUTION_CONTROLS_OPERATOR_KEY);
  await page.getByRole("button", { name: "Open workspace" }).click();
  await page.waitForURL(origin + "/");
  await page.goto(origin + "/clients");
  await expect(page.getByText("Foreign client")).toHaveCount(0);

  const create = async name => {
    await page.getByLabel("Client name").fill(name);
    await page.getByRole("button", { name: "Create profile" }).click();
  };
  await create("Studio One");
  await expect(page.getByRole("heading", { name: "Studio One" })).toBeVisible();
  const choice = page.locator("#project-choice");
  await expect(choice.locator("option")).toHaveCount(2);
  await choice.selectOption({ index: 1 });
  await page.getByRole("button", { name: "Link project" }).click();
  await expect(page.getByText("completed · 73.25")).toBeVisible();
  await page.reload();
  await expect(page.locator('a[href^="/runs/"]')).toHaveCount(1);
  await create("Studio One");
  await expect(page.getByRole("alert").filter({ hasText: "unique client name" })).toBeVisible();
  await create("Studio Two");
  await expect(page.getByRole("heading", { name: "Studio Two" })).toBeVisible();
  await expect(page.getByText("No recorded runs for this client.")).toBeVisible();
  await expect(choice).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("link", { name: "Studio One" }).click();
  await expect(page.getByText("completed · 73.25")).toBeVisible();
  await page.context().clearCookies();
  await page.reload();
  await expect(page).toHaveURL(/\/login\?next=/);
  console.log("Client assignment, prior history, duplicate rejection, mobile switching and signed-out access passed.");
} finally {
  await browser.close();
}
