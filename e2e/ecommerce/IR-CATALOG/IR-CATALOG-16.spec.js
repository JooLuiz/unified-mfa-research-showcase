const { test, expect } = require("../../fixtures");
const { restoreMockData } = require("../../support/reset-mock-data");

// IR-CATALOG-16 - Product details keeps quantity at least 1.

const PRODUCT_NAME = "Mechanical Wireless Keyboard";

test.beforeEach(() => {
  restoreMockData();
});

test("decrementing at quantity 1 stays at 1", async ({ page }) => {
  await page.goto("/product?productId=p-03", { waitUntil: "domcontentloaded" });
  const details = page.locator(".pdp-shell");
  await expect(details.getByRole("heading", { name: PRODUCT_NAME })).toBeVisible();
  const quantity = details.locator(".pdp-quantity-value-input");
  const decrease = details.getByRole("button", { name: "-", exact: true });
  const increase = details.getByRole("button", { name: "+", exact: true });

  await decrease.click();
  await decrease.click();
  await expect(quantity).toHaveValue("1");
  await increase.click();
  await expect(quantity).toHaveValue("2");
  await decrease.click();
  await expect(quantity).toHaveValue("1");
});
