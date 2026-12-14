/**
 * Visitor identity and visitor cart storage for the ecommerce shell.
 * Role: Keeps the anonymous stock session id and the logged-out cart in localStorage.
 * Not in this file: Server cart or stock calls (src/commands/).
 * Key dependencies: localStorage.
 * See also: src/utils/cartChanges.js.
 */

import {
  VISITOR_SESSION_STORAGE_KEY,
  VISITOR_CART_STORAGE_KEY,
} from "./constants";

/**
 * Returns the visitor stock session id, creating it on first use.
 *
 * @returns {string} Session id.
 */
function getVisitorSessionId() {
  let sessionId = localStorage.getItem(VISITOR_SESSION_STORAGE_KEY);
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    localStorage.setItem(VISITOR_SESSION_STORAGE_KEY, sessionId);
  }
  return sessionId;
}

/**
 * Reads the cart kept while logged out.
 *
 * @returns {{ productId: string, quantity: number }[]} Visitor cart items.
 */
function readVisitorCart() {
  try {
    const storedItems = JSON.parse(localStorage.getItem(VISITOR_CART_STORAGE_KEY));
    return Array.isArray(storedItems) ? storedItems : [];
  } catch {
    return [];
  }
}

/**
 * Stores the logged-out cart.
 *
 * @param {{ productId: string, quantity: number }[]} cartItems - Items to keep.
 */
function writeVisitorCart(cartItems) {
  localStorage.setItem(VISITOR_CART_STORAGE_KEY, JSON.stringify(cartItems));
}

/** Removes the logged-out cart (after it is merged into the user's cart). */
function clearVisitorCart() {
  localStorage.removeItem(VISITOR_CART_STORAGE_KEY);
}

export { getVisitorSessionId, readVisitorCart, writeVisitorCart, clearVisitorCart };
