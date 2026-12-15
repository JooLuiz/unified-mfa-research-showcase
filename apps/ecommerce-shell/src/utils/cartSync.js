/**
 * Cart sync between tabs for the ecommerce shell.
 * Role: Gives each tab an id, shares cart changes with other tabs of this browser through a
 *   BroadcastChannel, and applies carts that come from other tabs (or the server), dropping
 *   older versions, other identities and no-op changes.
 * Not in this file: Opening the live connections (src/live/cartLive.js) or local cart changes
 *   (src/utils/cartChanges.js).
 * Key dependencies: BroadcastChannel; src/utils/cartQueue.js; src/utils/cartActions.js.
 * See also: src/commands/cartCommands.js (sends TAB_ID with each save).
 */

import { runInCartQueue, publishCart } from "./cartQueue";
import { getCartItemCount, getCartTotalValue } from "./cartActions";

const TAB_ID = crypto.randomUUID();
const CART_CHANNEL_NAME = "ecommerce-shell:cart";
const cartChannel = typeof BroadcastChannel === "function" ? new BroadcastChannel(CART_CHANNEL_NAME) : null;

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
 * Records a cart this tab just saved and shares it with the other tabs of this browser.
 *
 * @param {object} appState - Shell state.
 * @param {{ items: object[], appliedCoupon: object|null, updatedAt: string }} cart - Saved cart.
 */
function shareSavedCart(appState, cart) {
  rememberCartVersion(cart.updatedAt);
  cartChannel?.postMessage({ ownerId: readCartOwnerId(appState), cart, sourceTabId: TAB_ID });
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
  const headerElement = document.querySelector("react-header-mfe");
  if (headerElement?.state) {
    headerElement.state = {
      ...headerElement.state,
      totalPrice: getCartTotalValue(appState),
      itemCount: getCartItemCount(appState),
    };
  }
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

/**
 * Calls the handler for each cart another tab of this browser shares.
 *
 * @param {(message: { ownerId: string|null, cart: object }) => void} handler - Message handler.
 * @returns {() => void} Stops listening.
 */
function onSharedCart(handler) {
  if (!cartChannel) {
    return () => {};
  }
  const listener = (event) => {
    if (event.data?.sourceTabId !== TAB_ID) {
      handler(event.data);
    }
  };
  cartChannel.addEventListener("message", listener);
  return () => cartChannel.removeEventListener("message", listener);
}

export {
  TAB_ID,
  readCartOwnerId,
  rememberCartVersion,
  isOlderCartVersion,
  shareSavedCart,
  applyRemoteCart,
  onSharedCart,
};
