const { test, expect } = require("../../fixtures");
const { restoreMockData } = require("../../support/reset-mock-data");

// IR-SOCIAL-12 - A post card on the posts page and on the account page opens that post.

const LATEST_POST_TEXT =
  "Late night brainstorm session with the team. Whiteboards full, ideas";
const ACCOUNT_POST_TEXT = "New noise cancelling headphones arrived.";

test.beforeEach(() => {
  restoreMockData();
});

async function signInAsCarla(page) {
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Username or email").fill("carla.nguyen");
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
}

test("a card on the posts page opens that post", async ({ page }) => {
  await page.goto("/posts", { waitUntil: "domcontentloaded" });
  const card = page
    .locator("article.post-card")
    .filter({ hasText: LATEST_POST_TEXT });
  await card.getByText(LATEST_POST_TEXT, { exact: false }).click();
  await expect(page).toHaveURL(/\/posts\/post-21$/);
  await expect(
    page.locator(".single-post-card").getByText(LATEST_POST_TEXT, { exact: false }),
  ).toBeVisible();
});

test("a card on the account page opens that post", async ({ page }) => {
  await signInAsCarla(page);
  await page
    .locator("#headerMount")
    .getByRole("button", { name: "Carla Nguyen", exact: true })
    .click();
  await expect(page).toHaveURL(/\/account$/);
  const card = page
    .locator("article.post-card")
    .filter({ hasText: ACCOUNT_POST_TEXT });
  await card.getByText(ACCOUNT_POST_TEXT, { exact: false }).click();
  await expect(page).toHaveURL(/\/posts\/post-06$/);
  await expect(
    page.locator(".single-post-card").getByText(ACCOUNT_POST_TEXT, { exact: false }),
  ).toBeVisible();
});
