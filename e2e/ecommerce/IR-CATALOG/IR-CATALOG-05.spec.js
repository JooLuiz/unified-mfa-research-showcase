const { test, expect } = require("../../fixtures");
const { restoreMockData } = require("../../support/reset-mock-data");

// IR-CATALOG-05 - The latest product-list filters survive a reload of the store.

test.beforeEach(() => {
  restoreMockData();
});

test("the product list keeps the last filters after a reload", async ({
  page,
}) => {
  await page.goto("/products", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Search").fill("lamp");
  await page.getByLabel("Min Price").fill("40");
  await page.getByLabel("Max Price").fill("50");
  await page.getByRole("checkbox", { name: "Lighting" }).check();
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByText("Total Quantity: 1")).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByLabel("Search", { exact: true })).toHaveValue("lamp");
  await expect(page.getByLabel("Min Price", { exact: true })).toHaveValue("40");
  await expect(page.getByLabel("Max Price", { exact: true })).toHaveValue("50");
  await expect(page.getByRole("checkbox", { name: "Lighting" })).toBeChecked();
  await expect(page.getByText("Total Quantity: 1")).toBeVisible();
  await expect(
    page.getByText("Minimalist Desk Lamp", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Smart Table Lamp", { exact: true })).toHaveCount(
    0,
  );
});
