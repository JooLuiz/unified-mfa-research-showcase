/**
 * Startup step that rebuilds stock reservations from saved carts.
 * Role: Reads carts.json (missing or invalid counts as empty), reserves each user's cart in the
 *   ledger, and writes back carts whose quantities had to shrink to fit the stock.
 * Not in this file: Reservation math (src/domain/stockLedger.js) or cart routes (src/routes/cartRoutes.js).
 * Key dependencies: carts.json via the JSON store.
 * See also: src/server.js.
 */

const CARTS_FILE = "carts.json";

async function readSavedCarts(jsonStore) {
  try {
    const carts = await jsonStore.readJsonFileWithDefault(CARTS_FILE, {});
    return carts && typeof carts === "object" && !Array.isArray(carts) ? carts : {};
  } catch (error) {
    console.warn("readSavedCarts - invalid carts.json, starting without reservations", error);
    return {};
  }
}

function sameItems(left, right) {
  return (
    left.length === right.length &&
    left.every(
      (item, index) =>
        item.productId === right[index].productId && item.quantity === right[index].quantity,
    )
  );
}

/**
 * Reserves every saved cart in the ledger and saves carts that no longer fit.
 *
 * @param {{ jsonStore: object, stockLedger: object }} services - JSON store and stock ledger.
 * @returns {Promise<void>}
 */
async function restoreCartReservations({ jsonStore, stockLedger }) {
  const carts = await readSavedCarts(jsonStore);
  let changed = false;
  for (const [userId, savedCart] of Object.entries(carts)) {
    const savedItems = Array.isArray(savedCart?.items) ? savedCart.items : [];
    const heldItems = stockLedger.restoreReservations(userId, savedItems);
    if (!sameItems(savedItems, heldItems)) {
      carts[userId] = { ...savedCart, items: heldItems, updatedAt: new Date().toISOString() };
      changed = true;
    }
  }
  if (changed) {
    try {
      await jsonStore.writeJsonFile(CARTS_FILE, carts);
    } catch (error) {
      console.warn("restoreCartReservations - could not save adjusted carts", error);
    }
  }
}

module.exports = { restoreCartReservations };
