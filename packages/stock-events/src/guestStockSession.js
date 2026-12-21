/**
 * Owns the guest's per-browser stock identity.
 * Role: Reads or creates the localStorage-backed guest stock session id shared by the shared
 *   watch stream and the shell's own reservation calls, so both always agree on one identity.
 * Not in this file: HTTP calls or the EventSource lifecycle.
 * Key dependencies: localStorage. Every tab of the browser shares one guest id, like the visitor cart.
 * See also: src/createStockWatchClient.js; src/stockReservationCommands.js.
 */

const GUEST_STOCK_SESSION_STORAGE_KEY = "ecommerce-shell:stock-session";

function generateGuestStockSessionId() {
  return `guest-stock-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Reads this browser's guest stock session id, creating and storing one on first use.
 *
 * @returns {string} Stable guest session id shared by every tab of this browser.
 * @sideEffects Writes localStorage on the first call in this browser.
 */
function getOrCreateGuestStockSessionId() {
  const existingSessionId = localStorage.getItem(GUEST_STOCK_SESSION_STORAGE_KEY);
  if (existingSessionId) {
    return existingSessionId;
  }
  const nextSessionId = generateGuestStockSessionId();
  localStorage.setItem(GUEST_STOCK_SESSION_STORAGE_KEY, nextSessionId);
  return nextSessionId;
}

export { GUEST_STOCK_SESSION_STORAGE_KEY, getOrCreateGuestStockSessionId };
