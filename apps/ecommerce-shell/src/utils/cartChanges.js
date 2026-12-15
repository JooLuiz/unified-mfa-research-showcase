/**
 * Cart changes for the ecommerce shell.
 * Role: Applies every cart change through a stock reservation, then persists the cart
 * (server for users, localStorage for visitors), shares it with the other tabs, and owns the cart toasts.
 * Not in this file: Cart math (src/utils/cartActions.js) or HTTP details (src/commands/).
 * Key dependencies: src/commands/stockCommands.js, src/commands/cartCommands.js,
 *   src/utils/cartQueue.js, src/utils/cartSync.js.
 * See also: src/main.js (add-to-cart), src/pages/checkoutPage.js, src/pages/authenticationPages.js.
 */

import { reserveStock, claimVisitorReservations } from "../commands/stockCommands";
import { fetchSavedCart, saveCart } from "../commands/cartCommands";
import { readVisitorCart, writeVisitorCart, clearVisitorCart } from "./visitorSession";
import { notify } from "../notifications/notificationBus";
import { runInCartQueue, publishCart } from "./cartQueue";
import { rememberCartVersion, isOlderCartVersion, shareSavedCart } from "./cartSync";

/**
 * Saves the cart where it belongs (the server when logged in, localStorage otherwise) and
 * shares the saved version with the other tabs of this browser.
 *
 * @param {object} appState - Shell state.
 * @returns {Promise<void>}
 */
async function persistCart(appState) {
  if (appState.authToken) {
    const savedCart = await saveCart(appState);
    if (savedCart) {
      shareSavedCart(appState, savedCart);
    }
    return;
  }
  writeVisitorCart(appState.cartItems);
  shareSavedCart(appState, {
    items: appState.cartItems,
    appliedCoupon: null,
    updatedAt: new Date().toISOString(),
  });
}

function currentQuantity(appState, productId) {
  return appState.cartItems.find((item) => item.productId === productId)?.quantity || 0;
}

async function applyQuantity(appState, productId, quantity) {
  const nextQuantity = Math.max(Math.floor(Number(quantity) || 0), 0);
  const reservation = await reserveStock(appState, productId, nextQuantity);
  if (!reservation.ok) {
    const product = appState.productsById[productId];
    const limitText =
      reservation.available === null ? "" : ` Only ${reservation.available} available.`;
    notify({
      type: "error",
      title: "Stock issue",
      message: `Could not reserve ${product?.name || productId}.${limitText}`,
    });
    return false;
  }

  if (nextQuantity === 0) {
    appState.cartItems = appState.cartItems.filter((item) => item.productId !== productId);
  } else if (currentQuantity(appState, productId) > 0) {
    appState.cartItems = appState.cartItems.map((item) =>
      item.productId === productId ? { ...item, quantity: nextQuantity } : item,
    );
  } else {
    appState.cartItems = [...appState.cartItems, { productId, quantity: nextQuantity }];
  }
  publishCart(appState);
  await persistCart(appState);
  return true;
}

/**
 * Sets a product's cart quantity after reserving the units; 0 removes the item.
 * Shows "Stock issue" and leaves the cart unchanged when the reservation fails.
 *
 * @param {object} appState - Shell state.
 * @param {string} productId - Product id.
 * @param {number} quantity - New quantity.
 * @returns {Promise<boolean>} Whether the cart changed.
 */
function changeCartQuantity(appState, productId, quantity) {
  return runInCartQueue(() => applyQuantity(appState, productId, quantity));
}

/**
 * Adds units of a product to the cart and shows "Item added" on success.
 *
 * @param {object} appState - Shell state.
 * @param {string} productId - Product id.
 * @param {number} addedQuantity - Units to add.
 * @returns {Promise<boolean>} Whether the cart changed.
 */
function addToCart(appState, productId, addedQuantity) {
  return runInCartQueue(async () => {
    const nextQuantity = currentQuantity(appState, productId) + addedQuantity;
    const changed = await applyQuantity(appState, productId, nextQuantity);
    if (changed) {
      notify({
        type: "success",
        title: "Item added",
        message: `${appState.productsById[productId]?.name || productId} is in your cart.`,
      });
    }
    return changed;
  });
}

/**
 * Removes a product from the cart and shows "Item removed" on success.
 *
 * @param {object} appState - Shell state.
 * @param {string} productId - Product id.
 * @returns {Promise<boolean>} Whether the cart changed.
 */
function removeFromCart(appState, productId) {
  return runInCartQueue(async () => {
    const changed = await applyQuantity(appState, productId, 0);
    if (changed) {
      notify({ type: "success", title: "Item removed", message: "The item left your cart." });
    }
    return changed;
  });
}

/**
 * Loads the starting cart (the saved server cart when logged in, else the visitor cart) in the
 * cart queue, so carts that other tabs sent meanwhile are kept: a saved cart older than the
 * version this tab already holds is skipped, and a failed read keeps the current cart.
 *
 * @param {object} appState - Shell state.
 * @returns {Promise<boolean>} Whether the cart was loaded.
 */
function loadInitialCart(appState) {
  return runInCartQueue(async () => {
    if (appState.authToken) {
      const savedCart = await fetchSavedCart(appState);
      if (!savedCart || isOlderCartVersion(savedCart.updatedAt)) {
        return false;
      }
      appState.cartItems = savedCart.items || [];
      appState.appliedCoupon = savedCart.appliedCoupon || null;
      rememberCartVersion(savedCart.updatedAt);
    } else {
      appState.cartItems = await reReserveVisitorCart(appState, readVisitorCart());
    }
    publishCart(appState);
    return true;
  });
}

/**
 * Sends the visitor cart's reservations again, since the server may have restarted and lost them.
 * Lines that no longer fit shrink to what is available (or leave the cart) with a "Stock issue" toast.
 *
 * @param {object} appState - Shell state for a visitor.
 * @param {{ productId: string, quantity: number }[]} items - Visitor cart items.
 * @returns {Promise<{ productId: string, quantity: number }[]>} Items that are reserved.
 */
async function reReserveVisitorCart(appState, items) {
  const keptItems = [];
  let changed = false;
  for (const item of items) {
    let reservation = await reserveStock(appState, item.productId, item.quantity);
    let quantity = item.quantity;
    if (!reservation.ok && typeof reservation.available !== "number") {
      keptItems.push(item);
      continue;
    }
    if (!reservation.ok && reservation.available > 0) {
      quantity = reservation.available;
      reservation = await reserveStock(appState, item.productId, quantity);
    }
    if (reservation.ok) {
      keptItems.push({ productId: item.productId, quantity });
    }
    changed = changed || !reservation.ok || quantity !== item.quantity;
  }
  if (changed) {
    writeVisitorCart(keptItems);
    notify({
      type: "error",
      title: "Stock issue",
      message: "Some items in your cart are no longer available and were updated.",
    });
  }
  return keptItems;
}

/**
 * Login step that runs in the cart queue, so cart changes made meanwhile wait for it:
 * claims the visitor's reservations, merges the visitor cart into the saved cart (adding
 * quantities), saves it, and clears the visitor cart. Then stores the session.
 * When any step fails, the visitor cart stays untouched and a "Cart not merged" toast shows.
 *
 * @param {object} appState - Shell state, still without the new session.
 * @param {string} token - Token returned by the login.
 * @param {() => void} applySession - Stores the session; always runs, after the merge.
 * @returns {Promise<boolean>} Whether the merge succeeded.
 */
function mergeVisitorCartOnLogin(appState, token, applySession) {
  return runInCartQueue(async () => {
    try {
      await mergeIntoSavedCart(appState, token);
      return true;
    } catch (error) {
      console.warn("mergeVisitorCartOnLogin - error", error);
      notify({
        type: "error",
        title: "Cart not merged",
        message: "Your visitor cart could not be merged. It is kept for your next sign in.",
      });
      return false;
    } finally {
      applySession();
    }
  });
}

async function mergeIntoSavedCart(appState, token) {
  const sessionState = { ...appState, authToken: token };
  const visitorItems = readVisitorCart();
  if (!(await claimVisitorReservations(sessionState))) {
    throw new Error("Could not claim visitor reservations");
  }
  const savedCart = await fetchSavedCart(sessionState);
  if (!savedCart) {
    throw new Error("Could not load the saved cart");
  }
  const mergedByProduct = new Map();
  for (const item of [...(savedCart?.items || []), ...visitorItems]) {
    mergedByProduct.set(item.productId, (mergedByProduct.get(item.productId) || 0) + item.quantity);
  }
  sessionState.cartItems = [...mergedByProduct].map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
  sessionState.appliedCoupon = savedCart?.appliedCoupon || appState.appliedCoupon;
  if (!(await saveCart(sessionState))) {
    throw new Error("Could not save the merged cart");
  }
  appState.cartItems = sessionState.cartItems;
  appState.appliedCoupon = sessionState.appliedCoupon;
  publishCart(appState);
  clearVisitorCart();
}

/**
 * Empties the in-memory cart on logout; the user's reservations and saved cart stay on the server.
 *
 * @param {object} appState - Shell state.
 */
function resetCartOnLogout(appState) {
  appState.cartItems = [];
  appState.appliedCoupon = null;
  publishCart(appState);
}

export {
  persistCart,
  changeCartQuantity,
  addToCart,
  removeFromCart,
  loadInitialCart,
  mergeVisitorCartOnLogin,
  resetCartOnLogout,
};
