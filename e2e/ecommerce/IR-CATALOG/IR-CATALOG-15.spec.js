const { test, expect } = require("../../fixtures");
const { restoreMockData } = require("../../support/reset-mock-data");
const { updateMockData } = require("../../support/edit-mock-data");

// IR-CATALOG-15 - A home showcase that fails to load shows its error and no cards.

test.beforeEach(() => {
  restoreMockData();
});

// This spec edits stored data, so later specs that do not reset it start from the seed.
test.afterEach(() => {
  restoreMockData();
});

test("a showcase the server no longer has shows the showcase error and no cards", async ({
  page,
}) => {
  await page.goto("/products", { waitUntil: "domcontentloaded" });
  await expect(page.locator("article.card-shell").first()).toBeVisible();
  await updateMockData("showcases.json", (showcases) => showcases.slice(1));
  await page.locator("button:has(.header-logo-title)").click();

  const showcase = page.locator("angular-product-showcase");
  await expect(showcase.getByText("Unable to load showcase.")).toBeVisible();
  await expect(showcase.locator("article.card-shell")).toHaveCount(0);
});
