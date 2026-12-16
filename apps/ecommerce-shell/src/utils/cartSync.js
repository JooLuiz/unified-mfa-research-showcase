/**
 * Cart sync between tabs for the ecommerce shell.
 * Role: Gives each tab an id, remembers the cart version this tab holds, and applies carts that
 *   come from other tabs (visitor cart in localStorage) or the server (SSE), dropping older
 *   versions, other identities and no-op changes.
 * Not in this file: Opening the live connections (src/live/cartLive.js) or local cart changes
 *   (src/utils/cartChanges.js).
 * Key dependencies: src/utils/cartQueue.js; src/utils/cartActions.js; src/utils/mountActions.js.
 * See also: src/commands/cartCommands.js (sends TAB_ID with each save).
 */

import { runInCartQueue, publishCart } from "./cartQueue";
import { getCartItemCount, getCartTotalValue } from "./cartActions";
import { updateHeader } from "./mountActions";

const TAB_ID = crypto.randomUUID();

let lastCartUpdatedAt = null;

/**
 * Returns the cart owner this tab works for: the user id when logged in, null for a visitor.
 *
 * @param {object} appState - Shell state.
 * @returns {string|null} Owner id.
 */
function readCartOwnerId(appState) {
  return appState.authToken ? appState.currentUser?.id ?? null : null;
}

/**
 * Sets the version of the cart this tab holds (null forgets it, e.g. after login or logout).
 *
 * @param {string|null|undefined} updatedAt - ISO time of the cart version.
 */
function rememberCartVersion(updatedAt) {
  lastCartUpdatedAt = updatedAt || null;
}


/**
 * Tells whether a cart version is older than the one this tab already holds.
 *
 * @param {string|null|undefined} updatedAt - ISO time of the cart version.
 * @returns {boolean} True when it is older.
 */
function isOlderCartVersion(updatedAt) {
  return Boolean(updatedAt && lastCartUpdatedAt && updatedAt < lastCartUpdatedAt);
}

function isSameCart(appState, cart, includesCoupon) {
  const sameItems = JSON.stringify(appState.cartItems) === JSON.stringify(cart.items || []);
  const sameCoupon =
    !includesCoupon ||
    JSON.stringify(appState.appliedCoupon ?? null) === JSON.stringify(cart.appliedCoupon ?? null);
  return sameItems && sameCoupon;
}

/**
 * Updates the header in place and tells the current page a remote cart was applied
 * (the checkout page remounts only what changed), so forms on the page are kept.
 *
 * @param {object} appState - Shell state.
 */
function refreshCartViews(appState) {
  window.dispatchEvent(new CustomEvent("cart:remote-applied"));
  updateHeader({
    totalPrice: getCartTotalValue(appState),
    itemCount: getCartItemCount(appState),
  });
}

/**
 * Replaces the tab's cart with one from another tab or the server, after pending local
 * changes. Skips carts of another owner, older versions, and carts equal to the current one.
 *
 * @param {object} appState - Shell state.
 * @param {{ items: object[], appliedCoupon?: object|null, updatedAt?: string|null }} cart - Incoming cart.
 * @param {string|null} ownerId - Owner the cart belongs to (null for a visitor).
 * @returns {Promise<boolean>} Whether the cart changed.
 */
function applyRemoteCart(appState, cart, ownerId) {
  return runInCartQueue(async () => {
    if (!cart || ownerId !== readCartOwnerId(appState)) {
      return false;
    }
    if (isOlderCartVersion(cart.updatedAt)) {
      return false;
    }
    rememberCartVersion(cart.updatedAt || lastCartUpdatedAt);
    const includesCoupon = ownerId !== null;
    if (isSameCart(appState, cart, includesCoupon)) {
      return false;
    }
    appState.cartItems = Array.isArray(cart.items) ? cart.items : [];
    if (includesCoupon) {
      appState.appliedCoupon = cart.appliedCoupon ?? null;
    }
    publishCart(appState);
    refreshCartViews(appState);
    return true;
  });
}

export {
  TAB_ID,
  readCartOwnerId,
  rememberCartVersion,
  isOlderCartVersion,
  applyRemoteCart,
};
