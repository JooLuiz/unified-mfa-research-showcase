/**
 * Verifies the order details page text for loading, missing, failed, and loaded orders.
 * Role: Locks the copy a shopper or admin sees for each load outcome and for a loaded order's sections.
 * Not in this file: Status actions per actor (see order-details-renderers.test.js) or composable state.
 * Key dependencies: node:test; vue; src/OrderDetailsView.js; test/support/mountVueComponent.js;
 *   test/support/createRecordingTransport.js.
 * See also: src/OrderDetailsView.js; src/useOrderDetails.test.js.
 */

import assert from "node:assert/strict";
import test from "node:test";
import "../../../test/support/installBrowserGlobals.js";
import { findElement } from "../../../test/support/installDomDocument.js";
import { loadAppModule } from "../../../test/support/loadAppModule.js";
import { mountVueComponent } from "../../../test/support/mountVueComponent.js";
import { createRecordingTransport } from "../../../test/support/createRecordingTransport.js";

const { nextTick } = await import("vue");
const { OrderDetailsComponent } = await loadAppModule(new URL("./OrderDetailsView.js", import.meta.url).href);

/** Lets pending request promises settle and Vue flush. */
async function flushRequests() {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await nextTick();
}

/**
 * Mounts the page for an order path with a host transport, then restores the path.
 *
 * @param {{ request: Function }} transport - Host transport stand-in.
 * @param {(root: object) => Promise<void>} run - Assertions against the mounted page.
 * @param {string} [pathname] - Page path.
 * @returns {Promise<void>}
 */
async function withOrderPage(transport, run, pathname = "/order-details/order-01") {
  const originalWarn = console.warn;
  console.warn = () => {};
  window.location.pathname = pathname;
  const mounted = await mountVueComponent(OrderDetailsComponent, { transport });
  try {
    await run(mounted.root);
  } finally {
    mounted.unmount();
    console.warn = originalWarn;
    window.location.pathname = "/";
  }
}

for (const [code, copy] of [
  ["forbidden", "This order belongs to another account."],
  ["not-found", "Order not found."],
  ["request-failed", "Unable to load order details."],
]) {
  test(`a ${code} reply shows "${copy}"`, async () => {
    await withOrderPage(createRecordingTransport({ requestReply: { ok: false, code } }), async (root) => {
      await flushRequests();
      assert.equal(root.textContent, copy);
    });
  });
}

test("a pending load shows Loading order, and a path without an id says so", async () => {
  await withOrderPage({ request: () => new Promise(() => {}) }, async (root) => {
    await flushRequests();
    assert.equal(root.textContent, "Loading order...");
  });
  await withOrderPage(createRecordingTransport(), async (root) => {
    await flushRequests();
    assert.equal(root.textContent, "No order id was provided.");
  }, "/orders");
});

test("no transport and no order shows Order not found", async () => {
  const mounted = await mountVueComponent(OrderDetailsComponent, {});
  try {
    assert.equal(mounted.root.textContent, "Order not found.");
  } finally {
    mounted.unmount();
  }
});

test("a loaded order shows its items, coupon, discount, and shipping address", async () => {
  const mounted = await mountVueComponent(OrderDetailsComponent, {
    order: {
      id: "order-01",
      status: "shipped",
      placedAt: "2026-03-01T12:00:00.000Z",
      items: [
        { productId: "mug", name: "Blue Mug", quantity: 2, unitPrice: 10 },
        { productId: "lamp", quantity: 1, unitPrice: 30 },
      ],
      subtotal: 50,
      discountAmount: 5,
      totalAmount: 45,
      appliedCoupon: { code: "SAVE10" },
      shippingAddress: { street: "1 Main St", city: "London", postalCode: "N1", country: "UK" },
    },
  });

  try {
    const text = mounted.root.textContent;
    assert.match(text, /Order order-01/);
    assert.match(text, /Blue Mug/);
    assert.match(text, /lamp/);
    assert.match(text, /\$20\.00/);
    assert.match(text, /SAVE10 \(-\$5\.00\)/);
    assert.match(text, /Discount:-\$5\.00/);
    assert.match(text, /Shipping address/);
    assert.match(text, /1 Main St/);
    assert.match(text, /London/);
    assert.match(text, /N1 - UK/);
  } finally {
    mounted.unmount();
  }
});

test("an order with no items, coupon, discount, status, or address shows only the basics", async () => {
  const mounted = await mountVueComponent(OrderDetailsComponent, {
    order: { id: "order-02", subtotal: "n/a", totalAmount: 0 },
  });

  try {
    const text = mounted.root.textContent;
    assert.match(text, /Order order-02/);
    assert.match(text, /Placed on -/);
    assert.match(text, /None/);
    assert.match(text, /\$0\.00/);
    assert.doesNotMatch(text, /Discount:/);
    assert.doesNotMatch(text, /Shipping address/);
    assert.equal(findElement(mounted.root, (node) => node.nodeName === "TABLE"), null);
    assert.match(text, /Request cancellation/);
  } finally {
    mounted.unmount();
  }
});
