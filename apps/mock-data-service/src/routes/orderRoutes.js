/**
 * Serves order routes for the mock data service.
 * Role: Handles POST /orders, GET /orders, and GET /orders/:orderId, mounted at /api.
 *   A new order publishes order.created to admins and an empty cart.changed to its owner.
 * Not in this file: Status changes (src/routes/orderStatusRoutes.js), token helpers (src/domain/auth.js) or id generation (src/domain/identifiers.js).
 * Key dependencies: orders.json and users.json via the JSON store.
 * See also: src/server.js.
 */

const express = require("express");
const { extractUserIdFromToken, isAdminUser } = require("../domain/auth");
const { generateIdentifier } = require("../domain/identifiers");
const { INSUFFICIENT_STOCK } = require("../domain/stockLedger");
const { DEFAULT_ORDER_STATUS, normalizeOrderItems, readOrderStatus } = require("../domain/orderStatus");
const { publishStockChanges } = require("./stockRoutes");
const { buildOrderPlacedNotifications } = require("../domain/notifications");
const { clearSavedCart, normalizeSourceTabId } = require("./cartRoutes");

/**
 * Puts back the units of an order that could not be saved and re-holds the saved cart.
 *
 * @param {object} jsonStore - JSON file store.
 * @param {object} stockLedger - Stock ledger.
 * @param {string} userId - Owner of the order.
 * @param {{ productId: string, quantity: number }[]} stockItems - Units removed by commitOrder.
 * @returns {Promise<void>}
 */
async function undoCommittedOrder(jsonStore, stockLedger, userId, stockItems) {
  stockLedger.restock(stockItems);
  try {
    const carts = await jsonStore.readJsonFileWithDefault("carts.json", {});
    stockLedger.restoreReservations(userId, carts[userId]?.items);
  } catch (error) {
    console.warn("undoCommittedOrder - could not restore cart reservations", error);
  }
}

/**
 * Creates the order router.
 *
 * @param {{ readJsonFile: (fileName: string) => Promise<any>, readJsonFileWithDefault: (fileName: string, defaultValue: any) => Promise<any>, writeJsonFile: (fileName: string, data: any) => Promise<void> }} jsonStore - JSON file store bound to the data directory.
 * @param {{ stockLedger: object, eventHub: object }} stockServices - Ledger committed on each order and hub that publishes stock.changed, and the notification publisher.
 * @returns {import("express").Router} Router with the /orders routes.
 */
function createOrderRouter(jsonStore, { stockLedger, eventHub, notificationPublisher }) {
  const router = express.Router();

  router.post("/orders", async (request, response) => {
    try {
      const userIdFromToken = extractUserIdFromToken(request.headers.authorization);
      if (!userIdFromToken) {
        response.status(401).json({ message: "Missing or invalid token" });
        return;
      }

      const usersData = await jsonStore.readJsonFile("users.json");
      const matchingUser = usersData.find(
        (userRecord) => userRecord.id === userIdFromToken,
      );
      if (!matchingUser) {
        response.status(404).json({ message: "User not found" });
        return;
      }

      const orderPayload = request.body || {};
      const orderItems = Array.isArray(orderPayload.items) ? orderPayload.items : [];
      const stockItems = normalizeOrderItems(orderItems);
      if (!stockItems) {
        response.status(400).json({
          message: "An order needs at least one item, each with a productId and a whole quantity of 1 or more",
        });
        return;
      }

      try {
        stockLedger.commitOrder(matchingUser.id, stockItems);
      } catch (error) {
        if (error.code === INSUFFICIENT_STOCK) {
          response.status(409).json({
            message: "Not enough stock",
            productId: error.productId,
            available: error.available,
          });
          return;
        }
        throw error;
      }

      const newOrder = {
        id: generateIdentifier("order"),
        userId: matchingUser.id,
        items: orderItems,
        subtotal: Number(orderPayload.subtotal) || 0,
        discountAmount: Number(orderPayload.discountAmount) || 0,
        totalAmount: Number(orderPayload.totalAmount) || 0,
        appliedCoupon: orderPayload.appliedCoupon || null,
        shippingAddress: orderPayload.shippingAddress || matchingUser.address || null,
        status: DEFAULT_ORDER_STATUS,
        placedAt: new Date().toISOString(),
      };

      try {
        const ordersData = await jsonStore.readJsonFileWithDefault("orders.json", []);
        ordersData.push(newOrder);
        await jsonStore.writeJsonFile("orders.json", ordersData);
      } catch (error) {
        await undoCommittedOrder(jsonStore, stockLedger, matchingUser.id, stockItems);
        throw error;
      }

      await jsonStore.writeJsonFile("stock.json", stockLedger.snapshot());
      publishStockChanges(eventHub, stockLedger, stockItems.map((item) => item.productId));
      await clearSavedCart(
        jsonStore,
        eventHub,
        matchingUser.id,
        normalizeSourceTabId(orderPayload.sourceTabId),
      );
      eventHub.publish({
        channel: "orders",
        event: "order.created",
        role: "admin",
        data: {
          id: newOrder.id,
          userId: newOrder.userId,
          placedAt: newOrder.placedAt,
          status: newOrder.status,
          totalAmount: newOrder.totalAmount,
        },
      });
      await notificationPublisher.notifySafely(async () =>
        buildOrderPlacedNotifications(newOrder, await notificationPublisher.readAdminIds()),
      );

      response.status(201).json(newOrder);
    } catch (error) {
      response.status(500).json({
        message: "Unable to place order",
        details: error.message,
      });
    }
  });

  router.get("/orders", async (request, response) => {
    try {
      const userIdFromToken = extractUserIdFromToken(request.headers.authorization);
      if (!userIdFromToken) {
        response.status(401).json({ message: "Missing or invalid token" });
        return;
      }

      const ordersData = await jsonStore.readJsonFileWithDefault("orders.json", []);
      const userOrders = ordersData
        .filter((order) => order.userId === userIdFromToken)
        .map((order) => ({ ...order, status: readOrderStatus(order) }));
      response.json({
        total: userOrders.length,
        items: userOrders,
      });
    } catch (error) {
      response.status(500).json({
        message: "Unable to load orders",
        details: error.message,
      });
    }
  });

  router.get("/orders/:orderId", async (request, response) => {
    try {
      const userIdFromToken = extractUserIdFromToken(request.headers.authorization);
      if (!userIdFromToken) {
        response.status(401).json({ message: "Missing or invalid token" });
        return;
      }

      const ordersData = await jsonStore.readJsonFileWithDefault("orders.json", []);
      const matchingOrder = ordersData.find(
        (order) => order.id === request.params.orderId,
      );

      if (!matchingOrder) {
        response.status(404).json({ message: "Order not found" });
        return;
      }

      if (matchingOrder.userId !== userIdFromToken) {
        const usersData = await jsonStore.readJsonFile("users.json");
        const requester = usersData.find((userRecord) => userRecord.id === userIdFromToken);
        if (!isAdminUser(requester)) {
          response.status(403).json({ message: "Not allowed to access this order" });
          return;
        }
      }

      response.json({ ...matchingOrder, status: readOrderStatus(matchingOrder) });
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
