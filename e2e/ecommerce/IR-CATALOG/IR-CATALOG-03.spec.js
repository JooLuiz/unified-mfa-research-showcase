const { test, expect } = require("../../fixtures");
const { restoreMockData } = require("../../support/reset-mock-data");

// IR-CATALOG-03 - The product list shows filtered, sorted products and the category list.

test.beforeEach(() => {
  restoreMockData();
});

test("the product list filters by text, price, and category, and sorts the result", async ({
  page,
}) => {
  await page.goto("/products", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("checkbox", { name: "Furniture" })).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Electronics" }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Accessories" }),
  ).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Lighting" })).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Stationery" }),
  ).toBeVisible();
  await page.getByLabel("Search").fill("lamp");
  await page.getByRole("checkbox", { name: "Lighting" }).check();
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByText("Total Quantity: 2")).toBeVisible();
  await expect(
    page.getByText("Minimalist Desk Lamp", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Smart Table Lamp", { exact: true }),
  ).toBeVisible();
  await page.locator(".product-sort-select").selectOption("price-desc");
  const cards = page.locator("article.card-shell");
  await expect(cards.first()).toContainText("Smart Table Lamp");
  await expect(cards.nth(1)).toContainText("Minimalist Desk Lamp");
  await page.getByLabel("Min Price").fill("40");
  await page.getByLabel("Max Price").fill("50");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByText("Total Quantity: 1")).toBeVisible();
  await expect(
    page.getByText("Minimalist Desk Lamp", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Smart Table Lamp", { exact: true })).toHaveCount(
    0,
  );
});
