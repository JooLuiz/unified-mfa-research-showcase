const { test, expect } = require("../../fixtures");
const { restoreMockData } = require("../../support/reset-mock-data");
const { updateMockData } = require("../../support/edit-mock-data");

// IR-CATALOG-14 - Clicking a product card opens its details, and a card whose product fails to load says so.

const PRODUCT_NAME = "Mechanical Wireless Keyboard";

test.beforeEach(() => {
  restoreMockData();
});

// This spec edits stored data, so later specs that do not reset it start from the seed.
test.afterEach(() => {
  restoreMockData();
});

test("clicking a product card image opens that product's details", async ({
  page,
}) => {
  await page.goto("/products", { waitUntil: "domcontentloaded" });
  const card = page.locator("article.card-shell", { hasText: PRODUCT_NAME });
  await card.getByRole("img", { name: PRODUCT_NAME }).click();

  await expect(page).toHaveURL(/\/product\?productId=p-03$/);
  await expect(
    page.locator(".pdp-shell").getByRole("heading", { name: PRODUCT_NAME }),
  ).toBeVisible();
});

test("a showcase card whose product fails to load shows it is unavailable", async ({
  page,
}) => {
  await page.goto("/products", { waitUntil: "domcontentloaded" });
  await expect(page.locator("article.card-shell").first()).toBeVisible();
  await updateMockData("products.json", (products) =>
    products.filter((product) => product.id !== "p-01"),
  );
  await page.locator("button:has(.header-logo-title)").click();

  const showcase = page.locator("angular-product-showcase");
  await expect(
    showcase.locator("article.card-shell-error", {
      hasText: "Product unavailable.",
    }),
  ).toHaveCount(1);
  await expect(
    showcase.getByText("Ergonomic Office Chair", { exact: true }),
  ).toBeVisible();
});
