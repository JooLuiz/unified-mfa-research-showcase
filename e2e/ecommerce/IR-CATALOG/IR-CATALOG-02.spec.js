const { test, expect } = require("../../fixtures");
const { restoreMockData } = require("../../support/reset-mock-data");

// IR-CATALOG-02 - A module that receives only an id loads that banner, showcase, or product.

test.beforeEach(() => {
  restoreMockData();
});

test("the store home loads a banner, a showcase, and a product by id", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Upgrade Your Focus" }),
  ).toBeVisible();
  const showcase = page.locator("angular-product-showcase");
  await expect(
    showcase.getByRole("heading", { name: "Work from Home Essentials" }),
  ).toBeVisible();
  await expect(
    showcase.getByText("Minimalist Desk Lamp", { exact: true }),
  ).toBeVisible();
});
