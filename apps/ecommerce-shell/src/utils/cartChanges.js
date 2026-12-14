/**
 * Cart changes for the ecommerce shell.
 * Role: Applies every cart change through a stock reservation, then persists the cart
 * (server for users, localStorage for visitors) and owns the cart toasts.
 * Not in this file: Cart math (src/utils/cartActions.js) or HTTP details (src/commands/).
 * Key dependencies: src/commands/stockCommands.js, src/commands/cartCommands.js.
 * See also: src/main.js (add-to-cart), src/pages/checkoutPage.js, src/pages/authenticationPages.js.
 */

import { reserveStock, claimVisitorReservations } from "../commands/stockCommands";
import { fetchSavedCart, saveCart } from "../commands/cartCommands";
import { readVisitorCart, writeVisitorCart, clearVisitorCart } from "./visitorSession";
import { notify } from "../notifications/notificationBus";

function publishCart(appState) {
  window.__APP_SHELL_CART__ = appState.cartItems;
  window.dispatchEvent(new CustomEvent("cart:updateGlobalCart"));
}

/**
 * Saves the cart where it belongs: the server when logged in, localStorage otherwise.
 *
 * @param {object} appState - Shell state.
 * @returns {Promise<void>}
 */
async function persistCart(appState) {
  if (appState.authToken) {
    await saveCart(appState);
  } else {
    writeVisitorCart(appState.cartItems);
  }
}

function currentQuantity(appState, productId) {
  return appState.cartItems.find((item) => item.productId === productId)?.quantity || 0;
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
async function changeCartQuantity(appState, productId, quantity) {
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
 * Adds units of a product to the cart and shows "Item added" on success.
 *
 * @param {object} appState - Shell state.
 * @param {string} productId - Product id.
 * @param {number} addedQuantity - Units to add.
 * @returns {Promise<boolean>} Whether the cart changed.
 */
async function addToCart(appState, productId, addedQuantity) {
  const nextQuantity = currentQuantity(appState, productId) + addedQuantity;
  const changed = await changeCartQuantity(appState, productId, nextQuantity);
  if (changed) {
    notify({
      type: "success",
      title: "Item added",
      message: `${appState.productsById[productId]?.name || productId} is in your cart.`,
    });
  }
  return changed;
}

/**
 * Removes a product from the cart and shows "Item removed" on success.
 *
 * @param {object} appState - Shell state.
 * @param {string} productId - Product id.
 * @returns {Promise<boolean>} Whether the cart changed.
 */
async function removeFromCart(appState, productId) {
  const changed = await changeCartQuantity(appState, productId, 0);
  if (changed) {
    notify({ type: "success", title: "Item removed", message: "The item left your cart." });
  }
  return changed;
}

/**
 * Loads the starting cart: the saved server cart when logged in, else the visitor cart.
 *
 * @param {object} appState - Shell state.
 * @returns {Promise<void>}
 */
async function loadInitialCart(appState) {
  if (appState.authToken) {
    const savedCart = await fetchSavedCart(appState);
    appState.cartItems = savedCart?.items || [];
    appState.appliedCoupon = savedCart?.appliedCoupon || null;
  } else {
    appState.cartItems = readVisitorCart();
  }
  publishCart(appState);
}

/**
 * After login: claims the visitor's reservations, merges the visitor cart into the saved
 * cart (adding quantities), saves it, and clears the visitor cart.
 *
 * @param {object} appState - Shell state, already holding the new session.
 * @returns {Promise<void>}
 */
async function mergeVisitorCartOnLogin(appState) {
  const visitorItems = readVisitorCart();
  await claimVisitorReservations(appState);
  const savedCart = await fetchSavedCart(appState);
  const mergedByProduct = new Map();
  for (const item of [...(savedCart?.items || []), ...visitorItems]) {
    mergedByProduct.set(item.productId, (mergedByProduct.get(item.productId) || 0) + item.quantity);
  }
  appState.cartItems = [...mergedByProduct].map(([productId, quantity]) => ({ productId, quantity }));
  appState.appliedCoupon = savedCart?.appliedCoupon || appState.appliedCoupon;
  publishCart(appState);
  await saveCart(appState);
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
