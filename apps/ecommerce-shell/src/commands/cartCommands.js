/**
 * Saved-cart commands for the ecommerce shell.
 * Role: Loads and saves the logged-in user's cart on the server. Each save carries this tab's
 *   id, so the tab can skip its own cart.changed echo.
 * Not in this file: Visitor cart storage (src/utils/visitorSession.js) or cart rules (src/utils/cartChanges.js).
 * Key dependencies: Mock data service GET/PUT /api/cart.
 * See also: src/utils/cartChanges.js.
 */

import { MOCK_API_BASE_URL } from "../utils/constants";
import fetchJson from "../utils/fetchJson";
import { TAB_ID } from "../utils/cartSync";

/**
 * Reads the user's saved cart.
 *
 * @param {object} appState - Shell state with the auth token.
 * @returns {Promise<{ items: object[], appliedCoupon: object | null, updatedAt: string | null } | null>} Saved cart, or null on failure.
 */
async function fetchSavedCart(appState) {
  try {
    return await fetchJson(`${MOCK_API_BASE_URL}/cart`, {
      headers: { Authorization: `Bearer ${appState.authToken}` },
    });
  } catch (error) {
    console.warn("fetchSavedCart - error", error);
    return null;
  }
}

/**
 * Saves the shell cart and coupon as the user's cart.
 *
 * @param {object} appState - Shell state with the auth token, cart items, and coupon.
 * @returns {Promise<{ items: object[], appliedCoupon: object | null, updatedAt: string } | null>} The saved cart, or null on failure.
 */
async function saveCart(appState) {
  try {
    return await fetchJson(`${MOCK_API_BASE_URL}/cart`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${appState.authToken}`,
      },
      body: JSON.stringify({
        items: appState.cartItems,
        appliedCoupon: appState.appliedCoupon,
        sourceTabId: TAB_ID,
      }),
    });
  } catch (error) {
    console.warn("saveCart - error", error);
    return null;
  }
}

export { fetchSavedCart, saveCart };
