const { test, expect } = require("../../fixtures");
const { restoreMockData } = require("../../support/reset-mock-data");
const { readMockData } = require("../../support/read-mock-data");

// IR-FAQ-01 - The store home FAQ form saves name, email, contact method, and the question.

test.beforeEach(() => {
  restoreMockData();
});

test("the home FAQ form sends the question", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const faqFrame = page.frameLocator('iframe[title="FAQ Formulary"]');
  await expect(
    faqFrame.getByRole("heading", { name: "FAQ Formulary" }),
  ).toBeVisible();
  await faqFrame.getByLabel("Name").fill("Guest Shopper");
  await faqFrame.getByLabel("Email").fill("guest.shopper@example.com");
  await faqFrame
    .getByLabel("How would you like to be contacted?")
    .selectOption("whatsapp");
  await faqFrame.getByLabel("Your question").fill("Do you ship the desk lamp?");
  await faqFrame.getByRole("button", { name: "Send" }).click();
  await expect(page.locator('iframe[title="FAQ Formulary"]')).toHaveCount(0);
  await expect(page.getByText("form submitted successfully")).toBeVisible();
  await expect
    .poll(async () => (await readMockData("faq-answers.json")).at(-1))
    .toMatchObject({
      name: "Guest Shopper",
      email: "guest.shopper@example.com",
      contactMethod: "whatsapp",
      question: "Do you ship the desk lamp?",
    });
});
