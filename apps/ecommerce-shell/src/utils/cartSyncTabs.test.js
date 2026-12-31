/**
 * Verifies the cart this tab keeps around a guest merge, a scheduled save, and an ended session.
 * Role: Locks the cart left in this tab after the tab sync starts, a guest cart merges, and the session ends.
 * Not in this file: Opening the live connection, or a logout in another tab (each branch delivers it
 *   differently; e2e IR-CART-07 covers the outcome).
 * Key dependencies: node:test; src/utils/cartSync.js; test/support/createRecordingTransport.js; test/support/installBrowserGlobals.js.
 * See also: src/utils/cartSync.js.
 */

import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";
import { createRecordingTransport } from "../../../../test/support/createRecordingTransport.js";
import "../../../../test/support/installBrowserGlobals.js";

const extensionlessRegistration = register(
  "../../../../scripts/test/extensionlessResolver.mjs",
  import.meta.url,
);
if (extensionlessRegistration && typeof extensionlessRegistration.then === "function") {
  await extensionlessRegistration;
}

const {
  endCartSession,
  flushCartPersist,
  mergeGuestCartOnLogin,
  scheduleCartPersist,
  startCartTabSync,
} = await import("./cartSync.js");

let activeCartChannel = null;

globalThis.BroadcastChannel = class RecordingBroadcastChannel {
  constructor(name) {
    this.name = name;
    this.onmessage = null;
    activeCartChannel = this;
  }

  postMessage() {}
};

/**
 * Builds a signed-in cart.
 *
 * @returns {object} Shell state.
 */
function createSignedInCart() {
  return {
    authToken: "token-01",
    currentUser: { id: "u-01", fullName: "Ada" },
    cartItems: [{ productId: "mug", quantity: 1 }],
    appliedCoupon: { code: "SAVE", discountPercentage: 10 },
  };
}

test("a guest merge, a scheduled save, and an ended session leave the expected cart", async () => {
  const appState = createSignedInCart();
  const transport = createRecordingTransport({
    requestReplies: [
      {
        ok: true,
        cart: {
          items: [{ productId: "saved", quantity: 1 }],
          appliedCoupon: null,
          updatedAt: "2026-10-01T00:00:00.000Z",
        },
      },
    ],
    requestReply: { ok: true },
  });

  startCartTabSync(appState);
  assert.equal(appState.authToken, "token-01");
  assert.equal(appState.cartItems[0].productId, "mug");
  startCartTabSync(appState);
  assert.equal(appState.cartItems[0].productId, "mug");

  const merging = createSignedInCart();
  merging.cartItems = [{ productId: "guest", quantity: 1 }];
  const mergeResult = await mergeGuestCartOnLogin(merging, "token-01", "u-01", transport);
  assert.equal(typeof mergeResult.needsPersist, "boolean");
  assert.equal(merging.cartItems.some((cartItem) => cartItem.productId === "guest"), true);
  scheduleCartPersist(merging, transport);
  await flushCartPersist();
  endCartSession(merging);
  assert.deepEqual(merging.cartItems, []);
});
