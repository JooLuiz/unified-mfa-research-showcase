const { test, expect } = require("../../fixtures");
const { restoreMockData } = require("../../support/reset-mock-data");
const { seedNotification } = require("../../support/seed-notification");
const { seedOrder } = require("../../support/seed-order");

// IR-NOTIFY-02 - The store bell and inbox load the notices already saved for this user, and a linked notice
// opens its order.

const API_BASE_URL = "http://localhost:4000/api";
const SEEDED_ORDER_ID = "order-e2e-placed";
const SAVED_MESSAGE = `Your order #${SEEDED_ORDER_ID} has been placed successfully.`;

test.beforeEach(() => {
  restoreMockData();
});

async function signInThroughTheForm(page) {
  await page.getByLabel("Username or email").fill("alice.parker");
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
}

/**
 * Saves a placed order and its linked store notice for alice.parker.
 *
 * @returns {Promise<void>}
 */
async function seedPlacedNotice() {
  await seedOrder("alice.parker", {
    id: SEEDED_ORDER_ID,
    items: [
      {
        productId: "p-04",
        name: "Precision Optical Mouse",
        quantity: 1,
        unitPrice: 55,
      },
    ],
    subtotal: 55,
    discountAmount: 0,
    totalAmount: 55,
  });
  await seedNotification({
    username: "alice.parker",
    shell: "ecommerce",
    type: "Order placed",
    title: "Order placed",
    message: SAVED_MESSAGE,
    link: `/order-details/${SEEDED_ORDER_ID}`,
  });
}

test("the bell and inbox load the saved store notice", async ({ page }) => {
  await seedPlacedNotice();
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await signInThroughTheForm(page);
  const bell = page.getByRole("button", { name: "Notifications" });
  await expect(bell.locator(".notification-bell-badge")).toHaveText("1");
  await bell.click();
  const dropdown = page.locator(".notification-dropdown");
  await expect(dropdown.getByText("Order placed")).toBeVisible();
  await expect(dropdown.getByText(SAVED_MESSAGE)).toBeVisible();
  await expect(dropdown.getByText("New order")).toHaveCount(0);
  await dropdown.getByRole("button", { name: "See all" }).click();
  await expect(page).toHaveURL(/\/notifications$/);
  const inbox = page.locator(".notifications-page-container");
  await expect(
    inbox.getByRole("heading", { name: "Notification Inbox" }),
  ).toBeVisible();
  await expect(inbox.getByText("Order placed")).toBeVisible();
  await expect(inbox.getByText(SAVED_MESSAGE)).toBeVisible();
  await expect(inbox.getByText("New order")).toHaveCount(0);
});

test("a linked notice opens its order from the bell and from the inbox", async ({ page }) => {
  await seedPlacedNotice();
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await signInThroughTheForm(page);
  await page.getByRole("button", { name: "Notifications" }).click();
  await page
    .locator(".notification-dropdown .notification-item")
    .filter({ hasText: SAVED_MESSAGE })
    .click();
  await expect(page).toHaveURL(new RegExp(`/order-details/${SEEDED_ORDER_ID}$`));

  await page.goto("/notifications", { waitUntil: "domcontentloaded" });
  const inbox = page.locator(".notifications-page-container");
  await expect(inbox.getByText(SAVED_MESSAGE)).toBeVisible();
  await inbox.locator(".notification-item").filter({ hasText: SAVED_MESSAGE }).click();
  await expect(page).toHaveURL(new RegExp(`/order-details/${SEEDED_ORDER_ID}$`));
});
