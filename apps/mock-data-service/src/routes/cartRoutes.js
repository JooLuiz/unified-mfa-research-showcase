/**
 * Serves the saved-cart routes for the mock data service.
 * Role: Handles GET and PUT /cart, mounted at /api, and publishes cart.changed to the owner's connections.
 *   The event carries the writer's `sourceTabId` so that tab can skip its own echo.
 * Not in this file: Stock reservations (src/routes/stockRoutes.js).
 * Key dependencies: carts.json via the JSON store, the event hub.
 * See also: src/routes/orderRoutes.js (clears the cart after an order).
 */

const express = require("express");
const { extractUserIdFromToken } = require("../domain/auth");

const CARTS_FILE = "carts.json";
const EMPTY_CART = { items: [], appliedCoupon: null, updatedAt: null };
const MAX_SOURCE_TAB_ID_LENGTH = 64;

/**
 * Reads the optional tab id a client sends with a cart save.
 *
 * @param {unknown} rawTabId - Value from the request body.
 * @returns {string|null} The tab id, or null when missing or invalid.
 */
function normalizeSourceTabId(rawTabId) {
  return typeof rawTabId === "string" && rawTabId.length > 0 && rawTabId.length <= MAX_SOURCE_TAB_ID_LENGTH
    ? rawTabId
    : null;
}

/**
 * Tells the owner's connections that the saved cart changed.
 *
 * @param {object} eventHub - Event hub.
 * @param {string} userId - Cart owner.
 * @param {{ items: object[], appliedCoupon: object|null, updatedAt: string }} cart - Saved cart.
 * @param {string|null} [sourceTabId] - Tab that made the change.
 */
function publishCartChanged(eventHub, userId, cart, sourceTabId = null) {
  eventHub.publish({ channel: "cart", event: "cart.changed", userId, data: { ...cart, sourceTabId } });
}

/**
 * Keeps only well-formed cart items with a positive whole quantity.
 *
 * @param {unknown} rawItems - Items from the request body.
 * @returns {{ productId: string, quantity: number }[]} Clean items.
 */
function normalizeCartItems(rawItems) {
  if (!Array.isArray(rawItems)) {
    return [];
  }
  return rawItems
    .map((item) => ({ productId: item?.productId, quantity: Math.floor(Number(item?.quantity)) }))
    .filter((item) => typeof item.productId === "string" && item.quantity > 0);
}

/**
 * Removes a user's saved cart and tells the owner's connections it is empty.
 *
 * @param {object} jsonStore - JSON file store.
 * @param {object} eventHub - Event hub.
 * @param {string} userId - Cart owner.
 * @param {string|null} [sourceTabId] - Tab that placed the order, so it can skip the event.
 */
async function clearSavedCart(jsonStore, eventHub, userId, sourceTabId = null) {
  const carts = await jsonStore.readJsonFileWithDefault(CARTS_FILE, {});
  delete carts[userId];
  await jsonStore.writeJsonFile(CARTS_FILE, carts);
  publishCartChanged(eventHub, userId, { ...EMPTY_CART, updatedAt: new Date().toISOString() }, sourceTabId);
}

/**
 * Creates the cart router.
 *
 * @param {{ jsonStore: object, eventHub: object }} dependencies
 * @returns {import("express").Router} Router with the cart routes.
 */
function createCartRouter({ jsonStore, eventHub }) {
  const router = express.Router();

  /** GET /cart. Auth: Bearer token. Output: { items, appliedCoupon, updatedAt }. */
  router.get("/cart", async (request, response) => {
    const userId = extractUserIdFromToken(request.headers.authorization);
    if (!userId) {
      response.status(401).json({ message: "Missing or invalid token" });
      return;
    }
    try {
      const carts = await jsonStore.readJsonFileWithDefault(CARTS_FILE, {});
      const { items, appliedCoupon, updatedAt = null } = carts[userId] || EMPTY_CART;
      response.json({ items, appliedCoupon, updatedAt });
    } catch (error) {
      response.status(500).json({ message: "Unable to load cart", details: error.message });
    }
  });

  /** PUT /cart. Auth: Bearer token. Input: { items, appliedCoupon, sourceTabId? }. Output: the saved cart. */
  router.put("/cart", async (request, response) => {
    const userId = extractUserIdFromToken(request.headers.authorization);
    if (!userId) {
      response.status(401).json({ message: "Missing or invalid token" });
      return;
    }
    try {
      const savedCart = {
        items: normalizeCartItems(request.body?.items),
        appliedCoupon: request.body?.appliedCoupon || null,
        updatedAt: new Date().toISOString(),
      };
      const carts = await jsonStore.readJsonFileWithDefault(CARTS_FILE, {});
      carts[userId] = savedCart;
      await jsonStore.writeJsonFile(CARTS_FILE, carts);
      publishCartChanged(eventHub, userId, savedCart, normalizeSourceTabId(request.body?.sourceTabId));
      response.json(savedCart);
    } catch (error) {
      response.status(500).json({ message: "Unable to save cart", details: error.message });
    }
  });

  return router;
}

module.exports = { createCartRouter, clearSavedCart, normalizeCartItems, normalizeSourceTabId };
