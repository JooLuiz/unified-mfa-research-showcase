const { test, expect } = require("../../fixtures");
const { restoreMockData } = require("../../support/reset-mock-data");

// IR-SOCIAL-11 - A single post that cannot be loaded shows the error copy instead of a card.

test.beforeEach(() => {
  restoreMockData();
});

test("an unknown post id shows that the post was not found", async ({ page }) => {
  await page.goto("/posts/post-missing", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".single-post-error")).toHaveText("Post not found.");
  await expect(page.locator(".single-post-card")).toHaveCount(0);
});
