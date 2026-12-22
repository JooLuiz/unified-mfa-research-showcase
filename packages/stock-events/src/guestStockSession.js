/**
 * Owns the guest's per-tab stock identity.
 * Role: Creates the in-memory guest stock session id shared by the shared watch stream and the
 *   shell's own reservation calls, so both always agree on one identity. The id lives for this
 *   page load; a reload starts a new guest session, as the guest cart is in memory too.
 * Not in this file: Mesh transport or the stock watch client's subscription lifecycle.
 * Key dependencies: none. `@shared/stock-events` is a federation singleton, so the shell and every
 *   remote in the tab read the same module state.
 * See also: src/createStockWatchClient.js; src/stockReservationCommands.js.
 */

/** @type {string | null} */
let guestStockSessionId = null;

function generateGuestStockSessionId() {
  return `guest-stock-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Reads this tab's guest stock session id, creating one on first use.
 *
 * @returns {string} Stable guest session id for the lifetime of this page load.
 * @sideEffects Stores the id in module memory on the first call.
 */
function getOrCreateGuestStockSessionId() {
  if (!guestStockSessionId) {
    guestStockSessionId = generateGuestStockSessionId();
  }
  return guestStockSessionId;
}

export { getOrCreateGuestStockSessionId };
