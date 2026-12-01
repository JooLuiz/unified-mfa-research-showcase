const { test, expect } = require("../../fixtures");
const { restoreMockData } = require("../../support/reset-mock-data");
const { updateMockData } = require("../../support/edit-mock-data");

// IR-CATALOG-12 - The home banner shows an empty state when the banner cannot be loaded.

test.beforeEach(() => {
  restoreMockData();
});

// This spec edits stored data, so later specs that do not reset it start from the seed.
test.afterEach(() => {
  restoreMockData();
});

test("a banner the server no longer has shows that no banner is available", async ({ page }) => {
  await page.goto("/products", { waitUntil: "domcontentloaded" });
  await expect(page.locator("article.card-shell").first()).toBeVisible();
  await updateMockData("banners.json", (banners) => banners.filter((banner) => banner.id !== "b-01"));
  await page.locator("button:has(.header-logo-title)").click();
  await expect(page.getByText("No banner available.")).toBeVisible();
});
