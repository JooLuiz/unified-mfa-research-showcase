/**
 * Verifies the ecommerce account page, sign-out, and the shopper's order list.
 * Role: Locks account text, order rows, and the order a row opens.
 * Not in this file: Live order status delivery.
 * Key dependencies: node:test; src/pages/accountPage.js; test/support/createPageDocument.js;
 *   test/support/createRecordingTransport.js.
 * See also: src/pages/accountPage.js.
 */

import assert from "node:assert/strict";
import { afterEach } from "node:test";
import "../../../../test/support/installBrowserGlobals.js";
import {
  installPageDocument,
  queueTest,
  resetLocation,
} from "../../../../test/support/createPageDocument.js";
import { loadAppModule } from "../../../../test/support/loadAppModule.js";
import { createRecordingTransport } from "../../../../test/support/createRecordingTransport.js";
import {
  startCustomerOrderStatusStream,
  stopCustomerOrderStatusStream,
} from "@shared/order-status-events";

const { createPageRoot } = await installPageDocument();
const { installShellTransport, shellTransport: originalShellTransport } = await loadAppModule(
  new URL("../events/eventBus.js", import.meta.url).href,
);

/**
 * Answers the shell's server requests by "topic:event" for one test.
 *
 * @param {Record<string, object | ((payload: object) => object)>} requestRoutes - Outcome per request.
 * @param {object} [otherReply] - Outcome for any other request.
 * @returns {ReturnType<typeof createRecordingTransport>} The installed transport.
 */
function answerShellRequests(requestRoutes, otherReply = { ok: true }) {
  const transport = createRecordingTransport({ requestRoutes, requestReply: otherReply });
  installShellTransport(transport);
  return transport;
}

afterEach(() => {
  installShellTransport(originalShellTransport);
});

const { renderAccountPage } = await loadAppModule(new URL("./accountPage.js", import.meta.url).href);

/**
 * Finds an order row by the id stored on it.
 *
 * @param {object} node - Page root to search.
 * @param {string} orderId - Order id stored on the row.
 * @returns {object | null} The matching row.
 */
function findOrderRow(node, orderId) {
  if (node?.dataset?.orderId === orderId) {
    return node;
  }
  for (const child of node.childNodes || []) {
    const match = findOrderRow(child, orderId);
    if (match) {
      return match;
    }
  }
  return null;
}

/**
 * Builds a signed-in shopper.
 *
 * @returns {object} Shell state.
 */
function createShopper() {
  return {
    authToken: "token-01",
    currentUser: { id: "user-01", username: "ada", fullName: "Ada Lovelace", address: { city: "London" } },
  };
}

queueTest("sends a guest to login", async () => {
  resetLocation("/account");
  const pageRoot = createPageRoot();
  await renderAccountPage({ authToken: "", currentUser: null }, pageRoot, []);
  assert.equal(window.location.pathname, "/login");
});

queueTest("returns to the catalog and keeps the page when sign-out fails", async () => {
  answerShellRequests({
    "session:sign-out-everywhere": { ok: false, code: "network-error" },
    "orders:list": { ok: true, orders: { items: [] } },
  });
  resetLocation("/account");
  const pageRoot = createPageRoot();
  await renderAccountPage(createShopper(), pageRoot, []);
  assert.match(pageRoot.textContent, /My Account/);
  pageRoot.querySelector("#continueShoppingButton").click();
  assert.equal(window.location.pathname, "/products");

  const signOutButton = pageRoot.querySelector("#signOutEverywhereButton");
  signOutButton.click();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(signOutButton.disabled, true);
  assert.match(pageRoot.textContent, /You have not placed any orders yet/);
});

queueTest("explains when orders cannot be loaded", async () => {
  answerShellRequests({ "orders:list": { ok: false, code: "network-error" } });
  const pageRoot = createPageRoot();
  await renderAccountPage(createShopper(), pageRoot, []);
  assert.match(pageRoot.textContent, /Unable to load orders/);
});

queueTest("lists orders and opens the one the shopper chooses", async () => {
  answerShellRequests({
    "orders:list": {
      ok: true,
      orders: {
        items: [
          {
            id: "ord-old",
            placedAt: "2026-01-01T00:00:00.000Z",
            items: [{ productId: "mug" }],
            totalAmount: 10,
            status: "shipped",
          },
          {
            id: "ord-new",
            placedAt: "2026-02-01T00:00:00.000Z",
            items: [{ productId: "mug" }, { productId: "cup" }],
            totalAmount: 14,
            status: "placed",
          },
          {
            id: " ",
            placedAt: "",
            items: null,
            totalAmount: 0,
            status: "",
          },
        ],
      },
    },
    "exports:csv": { ok: false },
  });
  resetLocation("/account");
  const pageRoot = createPageRoot();
  const cleanups = [];
  await renderAccountPage(createShopper(), pageRoot, cleanups);
  assert.match(pageRoot.textContent, /3 orders placed/);
  assert.match(pageRoot.textContent, /Export CSV/);
  assert.match(pageRoot.textContent, /Shipped/);
  assert.match(pageRoot.textContent, /\$10\.00/);

  const blankOrder = findOrderRow(pageRoot, " ");
  blankOrder.click();
  assert.equal(window.location.pathname, "/account");

  pageRoot.querySelector("[data-order-id='ord-new']").click();
  assert.equal(window.location.pathname, "/order-details/ord-new");

  pageRoot.querySelector("#exportOrdersButton").click();
  await new Promise((resolve) => setTimeout(resolve, 0));
  answerShellRequests({ "exports:csv": { ok: true } });
  pageRoot.querySelector("#exportOrdersButton").click();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.match(pageRoot.textContent, /ord-new/);
  cleanups.forEach((cleanup) => cleanup());
  assert.match(pageRoot.textContent, /My Orders/);
});

queueTest("an orders reply without items shows the empty state", async () => {
  answerShellRequests({ "orders:list": { ok: true, orders: {} } });
  const pageRoot = createPageRoot();
  await renderAccountPage(createShopper(), pageRoot, []);
  assert.match(pageRoot.textContent, /You have not placed any orders yet/);
});

queueTest("an order without an id stays on the page and live statuses update only listed orders", async () => {
  const transport = createRecordingTransport();
  startCustomerOrderStatusStream(transport);
  answerShellRequests({
    "orders:list": {
      ok: true,
      orders: {
        items: [
          { placedAt: "2026-01-01T00:00:00.000Z", items: [], totalAmount: 5, status: "placed" },
          { id: "ord-live", placedAt: "2026-02-01T00:00:00.000Z", items: [], status: "placed" },
        ],
      },
    },
  });
  resetLocation("/account");
  const pageRoot = createPageRoot();
  const cleanups = [];
  try {
    await renderAccountPage(createShopper(), pageRoot, cleanups);
    assert.match(pageRoot.textContent, /2 orders placed/);
    assert.match(pageRoot.textContent, /\$0\.00/);

    findOrderRow(pageRoot, "undefined").click();
    assert.equal(window.location.pathname, "/account");

    const textBefore = pageRoot.textContent;
    transport.deliver("orders", "status-changed", { orderId: "ord-missing", status: "shipped" });
    assert.equal(pageRoot.textContent, textBefore);

    transport.deliver("orders", "status-changed", { orderId: "ord-live", status: "shipped" });
    assert.match(pageRoot.textContent, /Shipped/);
  } finally {
    cleanups.forEach((cleanup) => cleanup());
    stopCustomerOrderStatusStream();
  }
});
