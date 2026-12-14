/**
 * Stock ledger for the mock data service.
 * Role: Holds on-hand stock and per-owner reservations, and answers how many units are free.
 * Not in this file: Persistence (src/routes/stockRoutes.js writes stock.json) or event publishing.
 * Key dependencies: None.
 * See also: src/routes/stockRoutes.js, src/routes/orderRoutes.js.
 *
 * An owner is a user id or `visitor:<sessionId>`. Free stock = on hand - every reservation.
 */

const INSUFFICIENT_STOCK = "INSUFFICIENT_STOCK";

/**
 * Builds the error thrown when a request asks for more units than exist.
 *
 * @param {string} productId - Product that ran short.
 * @param {number} available - Units the owner could still hold.
 * @returns {Error} Error with code INSUFFICIENT_STOCK.
 */
function insufficientStockError(productId, available) {
  const error = new Error(`Not enough stock for ${productId}`);
  error.code = INSUFFICIENT_STOCK;
  error.productId = productId;
  error.available = available;
  return error;
}

/**
 * Creates a stock ledger.
 *
 * @param {Record<string, number>} initialStock - On-hand units by product id.
 * @returns {object} Ledger API.
 */
function createStockLedger(initialStock) {
  const onHand = new Map(Object.entries(initialStock).map(([id, units]) => [id, Number(units) || 0]));
  const reservationsByOwner = new Map();

  function ownerReservations(owner) {
    if (!reservationsByOwner.has(owner)) {
      reservationsByOwner.set(owner, new Map());
    }
    return reservationsByOwner.get(owner);
  }

  function totalReserved(productId) {
    let reserved = 0;
    for (const reservations of reservationsByOwner.values()) {
      reserved += reservations.get(productId) || 0;
    }
    return reserved;
  }

  /**
   * Units nobody holds yet.
   *
   * @param {string} productId - Product id.
   * @returns {number} Free units (never below 0).
   */
  function available(productId) {
    return Math.max((onHand.get(productId) || 0) - totalReserved(productId), 0);
  }

  /**
   * Units an owner holds for a product.
   *
   * @param {string} owner - Owner key.
   * @param {string} productId - Product id.
   * @returns {number} Reserved units.
   */
  function reservedBy(owner, productId) {
    return reservationsByOwner.get(owner)?.get(productId) || 0;
  }

  /**
   * Sets how many units an owner holds; 0 releases the reservation.
   *
   * @param {string} owner - Owner key.
   * @param {string} productId - Product id.
   * @param {number} quantity - Units to hold.
   * @throws {Error} INSUFFICIENT_STOCK when quantity exceeds free + already held units.
   */
  function setReservation(owner, productId, quantity) {
    const wanted = Math.max(Math.floor(Number(quantity) || 0), 0);
    const ownerLimit = available(productId) + reservedBy(owner, productId);
    if (wanted > ownerLimit) {
      throw insufficientStockError(productId, ownerLimit);
    }
    const reservations = ownerReservations(owner);
    if (wanted === 0) {
      reservations.delete(productId);
    } else {
      reservations.set(productId, wanted);
    }
  }

  /**
   * Moves every reservation from one owner to another, adding quantities.
   *
   * @param {string} fromOwner - Owner giving up the reservations.
   * @param {string} toOwner - Owner receiving them.
   * @returns {string[]} Product ids that moved.
   */
  function transferReservations(fromOwner, toOwner) {
    const source = reservationsByOwner.get(fromOwner);
    if (!source || fromOwner === toOwner) {
      return [];
    }
    const target = ownerReservations(toOwner);
    for (const [productId, units] of source) {
      target.set(productId, (target.get(productId) || 0) + units);
    }
    reservationsByOwner.delete(fromOwner);
    return [...source.keys()];
  }

  /**
   * Removes ordered units from stock and clears the owner's reservations.
   *
   * @param {string} owner - Owner placing the order.
   * @param {{ productId: string, quantity: number }[]} items - Ordered items.
   * @throws {Error} INSUFFICIENT_STOCK when any item cannot be covered; nothing changes then.
   */
  function commitOrder(owner, items) {
    for (const item of items) {
      const limit = available(item.productId) + reservedBy(owner, item.productId);
      if (Number(item.quantity) > limit) {
        throw insufficientStockError(item.productId, limit);
      }
    }
    for (const item of items) {
      onHand.set(item.productId, (onHand.get(item.productId) || 0) - Number(item.quantity));
    }
    reservationsByOwner.delete(owner);
  }

  /**
   * On-hand units, for persisting to stock.json.
   *
   * @returns {Record<string, number>} Units by product id.
   */
  function snapshot() {
    return Object.fromEntries(onHand);
  }

  return { available, reservedBy, setReservation, transferReservations, commitOrder, snapshot };
}

module.exports = { createStockLedger, INSUFFICIENT_STOCK };
