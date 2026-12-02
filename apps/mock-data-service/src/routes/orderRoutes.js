/**
 * Serves order routes for the mock data service.
 * Role: Handles POST /orders, GET /orders, and GET /orders/:orderId, mounted at /api.
 * Not in this file: Token helpers (src/domain/auth.js), the placement use case
 *   (src/domain/placeOrder.js), the read use cases (src/domain/readOrders.js), or the broadcast implementations
 *   (src/infrastructure/adminEvents.js, src/infrastructure/cartEvents.js,
 *   src/infrastructure/stockEvents.js).
 * Key dependencies: orders.json and users.json via the JSON store.
 * See also: src/server.js; src/routes/adminRoutes.js; src/routes/cartRoutes.js; live stock
 *   (main: src/routes/stockRoutes.js; mesh: src/inbound/stockHandler.js).
 */

const express = require("express");
const { resolveAuthenticatedUserId } = require("../domain/auth");
const { ORDER_REQUEST_INVALID_CODE } = require("../domain/orderProcessing");
const { placeOrder } = require("../domain/placeOrder");
const { getOrderForUser, listOrdersForUser } = require("../domain/readOrders");
const {
  FORBIDDEN_CODE,
  ORDER_NOT_FOUND_CODE,
  USER_NOT_FOUND_CODE,
} = require("../domain/useCaseCodes");

const ORDER_READ_FAILURES = Object.freeze({
  [ORDER_NOT_FOUND_CODE]: { status: 404, message: "Order not found" },
  [USER_NOT_FOUND_CODE]: { status: 404, message: "User not found" },
  [FORBIDDEN_CODE]: { status: 403, message: "Not allowed to access this order" },
});

/**
 * Creates the order router.
 *
 * @param {{ readJsonFile: (fileName: string) => Promise<any>, readJsonFileWithDefault: (fileName: string, defaultValue: any) => Promise<any>, writeJsonFile: (fileName: string, data: any) => Promise<void> }} jsonStore - JSON file store bound to the data directory.
 * @param {{ broadcastEvent: (eventType: string, payload: object) => void }} adminEventStream - Broadcaster notified when a new order is placed.
 * @param {{ broadcastCartChanged: (userId: string, cart: object) => void }} cartEventStream - Notifies that user's open cart streams after the cart row is removed.
 * @param {{ broadcastStockChanged: (productId: string, available: number) => void }} stockEventStream - Notifies stock watchers after the sold products' stock is decremented.
 * @param {{ broadcastNotificationChanged: (userId: string, shell: string, notification: object) => void }} [notificationInboxEventStream] - Broadcaster for notification inbox rows.
 * @returns {import("express").Router} Router with the /orders routes.
 */
function createOrderRouter(
  jsonStore,
  adminEventStream,
  cartEventStream,
  stockEventStream,
  notificationInboxEventStream,
) {
  const router = express.Router();

  router.post("/orders", async (request, response) => {
    try {
      const sessionRevocations = await jsonStore.readJsonFileWithDefault("sessionRevocations.json", []);
      const userIdFromToken = resolveAuthenticatedUserId(request.headers.authorization, sessionRevocations);
      if (!userIdFromToken) {
        response.status(401).json({ message: "Missing or invalid token" });
        return;
      }

      const orderResult = await placeOrder({
        jsonStore,
        userId: userIdFromToken,
        payload: request.body,
        streams: {
          admin: adminEventStream,
          cart: cartEventStream,
          stock: stockEventStream,
          notificationInbox: notificationInboxEventStream,
        },
      });

      if (!orderResult.ok) {
        if (orderResult.code === USER_NOT_FOUND_CODE) {
          response.status(404).json({ message: "User not found" });
          return;
        }
        if (orderResult.code === ORDER_REQUEST_INVALID_CODE) {
          response.status(400).json({ message: "An order must include at least one item" });
          return;
        }
        response.status(500).json({ message: "Unable to place order", details: orderResult.code });
        return;
      }

      response.status(201).json(orderResult.result);
    } catch (error) {
      response.status(500).json({
        message: "Unable to place order",
        details: error.message,
      });
    }
  });

  async function resolveCallerUserId(request) {
    const sessionRevocations = await jsonStore.readJsonFileWithDefault("sessionRevocations.json", []);
    return resolveAuthenticatedUserId(request.headers.authorization, sessionRevocations);
  }

  router.get("/orders", async (request, response) => {
    try {
      const userIdFromToken = await resolveCallerUserId(request);
      if (!userIdFromToken) {
        response.status(401).json({ message: "Missing or invalid token" });
        return;
      }

      const ordersResult = await listOrdersForUser({ jsonStore, userId: userIdFromToken });
      response.json(ordersResult.result);
    } catch (error) {
      response.status(500).json({
        message: "Unable to load orders",
        details: error.message,
      });
    }
  });

  router.get("/orders/:orderId", async (request, response) => {
    try {
      const userIdFromToken = await resolveCallerUserId(request);
      if (!userIdFromToken) {
        response.status(401).json({ message: "Missing or invalid token" });
        return;
      }

      const orderResult = await getOrderForUser({
        jsonStore,
        userId: userIdFromToken,
        orderId: request.params.orderId,
      });
      if (!orderResult.ok) {
        const failure = ORDER_READ_FAILURES[orderResult.code];
        response.status(failure.status).json({ message: failure.message });
        return;
      }

      response.json(orderResult.result);
    } catch (error) {
      response.status(500).json({
        message: "Unable to load order",
        details: error.message,
      });
    }
  });

  return router;
}

module.exports = { createOrderRouter };
