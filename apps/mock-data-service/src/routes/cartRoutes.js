/**
 * Serves the saved-cart routes for the mock data service.
 * Role: Handles GET and PUT /cart, mounted at /api, and publishes cart.changed to the owner's connections.
 * Not in this file: Stock reservations (src/routes/stockRoutes.js).
 * Key dependencies: carts.json via the JSON store, the event hub.
 * See also: src/routes/orderRoutes.js (clears the cart after an order).
 */

const express = require("express");
const { extractUserIdFromToken } = require("../domain/auth");

const CARTS_FILE = "carts.json";
const EMPTY_CART = { items: [], appliedCoupon: null };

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
 * Removes a user's saved cart.
 *
 * @param {object} jsonStore - JSON file store.
 * @param {string} userId - Cart owner.
 */
async function clearSavedCart(jsonStore, userId) {
  const carts = await jsonStore.readJsonFileWithDefault(CARTS_FILE, {});
  delete carts[userId];
  await jsonStore.writeJsonFile(CARTS_FILE, carts);
}

/**
 * Creates the cart router.
 *
 * @param {{ jsonStore: object, eventHub: object }} dependencies
 * @returns {import("express").Router} Router with the cart routes.
 */
function createCartRouter({ jsonStore, eventHub }) {
  const router = express.Router();

  /** GET /cart. Auth: Bearer token. Output: { items, appliedCoupon }. */
  router.get("/cart", async (request, response) => {
    const userId = extractUserIdFromToken(request.headers.authorization);
    if (!userId) {
      response.status(401).json({ message: "Missing or invalid token" });
      return;
    }
    try {
      const carts = await jsonStore.readJsonFileWithDefault(CARTS_FILE, {});
      const { items, appliedCoupon } = carts[userId] || EMPTY_CART;
      response.json({ items, appliedCoupon });
    } catch (error) {
      response.status(500).json({ message: "Unable to load cart", details: error.message });
    }
  });

  /** PUT /cart. Auth: Bearer token. Input: { items, appliedCoupon }. Output: the saved cart. */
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
      eventHub.publish({ channel: "cart", event: "cart.changed", userId, data: savedCart });
      response.json(savedCart);
    } catch (error) {
      response.status(500).json({ message: "Unable to save cart", details: error.message });
    }
  });

  return router;
}

module.exports = { createCartRouter, clearSavedCart, normalizeCartItems };
