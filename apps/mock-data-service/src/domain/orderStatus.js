/**
 * Order status rules for the mock data service.
 * Role: Defines the order lifecycle, who may move an order between statuses, and validates order items.
 * Not in this file: Persistence or HTTP handling (src/routes/orderRoutes.js, src/routes/orderStatusRoutes.js).
 * Key dependencies: None.
 * See also: src/domain/stockLedger.js.
 */

const DEFAULT_ORDER_STATUS = "placed";
const INVALID_TRANSITION = "INVALID_TRANSITION";
const FORBIDDEN_TRANSITION = "FORBIDDEN_TRANSITION";

/** Allowed moves: `from` → `to` → role that may make it. */
const TRANSITIONS = {
  placed: {
    "cancellation-requested": "customer",
    shipped: "admin",
    cancelled: "admin",
  },
  shipped: { delivered: "admin" },
  "cancellation-requested": { cancelled: "admin", placed: "admin" },
  delivered: {},
  cancelled: {},
};

/**
 * Status of a stored order; orders saved before statuses existed count as placed.
 *
 * @param {{ status?: string }} order - Stored order.
 * @returns {string} Current status.
 */
function readOrderStatus(order) {
  const status = order?.status;
  return typeof status === "string" && Object.hasOwn(TRANSITIONS, status)
    ? status
    : DEFAULT_ORDER_STATUS;
}

/**
 * Checks whether a role may move an order to the next status.
 *
 * @param {{ status?: string }} order - Stored order.
 * @param {unknown} nextStatus - Requested status.
 * @param {"customer"|"admin"} role - Role of the requester.
 * @returns {{ ok: true, restock: boolean } | { ok: false, code: string }} Verdict; restock is true when the units go back.
 */
function resolveTransition(order, nextStatus, role) {
  const allowedMoves = TRANSITIONS[readOrderStatus(order)];
  if (typeof nextStatus !== "string" || !Object.hasOwn(allowedMoves, nextStatus)) {
    return { ok: false, code: INVALID_TRANSITION };
  }
  const allowedRole = allowedMoves[nextStatus];
  if (!allowedRole) {
    return { ok: false, code: INVALID_TRANSITION };
  }
  if (allowedRole !== role) {
    return { ok: false, code: FORBIDDEN_TRANSITION };
  }
  return { ok: true, restock: nextStatus === "cancelled" };
}

/**
 * Validates order items and merges lines of the same product.
 *
 * @param {unknown} rawItems - Items from the request body.
 * @returns {{ productId: string, quantity: number }[] | null} Merged items, or null when any line is invalid or none exist.
 */
function normalizeOrderItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return null;
  }
  const quantityByProduct = new Map();
  for (const item of rawItems) {
    const productId = item?.productId;
    const quantity = item?.quantity;
    if (typeof productId !== "string" || productId === "") {
      return null;
    }
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1) {
      return null;
    }
    quantityByProduct.set(productId, (quantityByProduct.get(productId) || 0) + quantity);
  }
  return [...quantityByProduct].map(([productId, quantity]) => ({ productId, quantity }));
}

module.exports = {
  DEFAULT_ORDER_STATUS,
  INVALID_TRANSITION,
  FORBIDDEN_TRANSITION,
  readOrderStatus,
  resolveTransition,
  normalizeOrderItems,
};
