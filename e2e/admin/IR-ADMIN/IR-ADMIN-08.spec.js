const { test, expect } = require("../../fixtures");
const { restoreMockData } = require("../../support/reset-mock-data");
const { breakMockData } = require("../../support/edit-mock-data");

// IR-ADMIN-08 - The dashboard shows an error when the summary cannot be loaded.

test.beforeEach(() => {
  restoreMockData();
});

// This spec edits stored data, so later specs that do not reset it start from the seed.
test.afterEach(() => {
  restoreMockData();
});

test("a failed summary leaves the dashboard error on the page", async ({ page }) => {
  await breakMockData("orders.json");
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Username or email").fill("alice.parker");
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Unable to load dashboard data.")).toBeVisible();
});
