/**
 * Stock reservation commands for the ecommerce shell.
 * Role: Owns the HTTP calls that hold, change, release, and claim stock units.
 * Not in this file: Cart state or toasts (src/utils/cartChanges.js).
 * Key dependencies: Mock data service /api/stock routes.
 * See also: src/utils/visitorSession.js.
 */

import { MOCK_API_BASE_URL } from "../utils/constants";
import fetchJson from "../utils/fetchJson";
import { getVisitorSessionId } from "../utils/visitorSession";

function buildHeaders(appState) {
  return {
    "Content-Type": "application/json",
    ...(appState.authToken ? { Authorization: `Bearer ${appState.authToken}` } : {}),
  };
}

/**
 * Sets how many units of a product this user (or visitor) holds; 0 releases them.
 *
 * @param {object} appState - Shell state with the optional auth token.
 * @param {string} productId - Product id.
 * @param {number} quantity - Units to hold.
 * @returns {Promise<{ ok: boolean, available: number | null }>} Outcome and the units the server allows.
 */
async function reserveStock(appState, productId, quantity) {
  try {
    const result = await fetchJson(
      `${MOCK_API_BASE_URL}/stock/reservations/${encodeURIComponent(productId)}`,
      {
        method: "PUT",
        headers: buildHeaders(appState),
        body: JSON.stringify({ quantity, sessionId: getVisitorSessionId() }),
      },
    );
    return { ok: true, available: result.available };
  } catch (error) {
    console.warn("reserveStock - error", error);
    return { ok: false, available: error.body?.available ?? null };
  }
}

/**
 * Moves the visitor's reservations to the logged-in user.
 *
 * @param {object} appState - Shell state with the auth token.
 * @returns {Promise<boolean>} Whether the claim succeeded.
 */
async function claimVisitorReservations(appState) {
  try {
    await fetchJson(`${MOCK_API_BASE_URL}/stock/reservations/claim`, {
      method: "POST",
      headers: buildHeaders(appState),
      body: JSON.stringify({ sessionId: getVisitorSessionId() }),
    });
    return true;
  } catch (error) {
    console.warn("claimVisitorReservations - error", error);
    return false;
  }
}

export { reserveStock, claimVisitorReservations };
