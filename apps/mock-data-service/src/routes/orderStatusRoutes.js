/**
 * Serves order status changes for the mock data service.
 * Role: Handles PUT /orders/:orderId/status, mounted at /api: checks the transition, saves it,
 *   returns stock on cancellation, and publishes order.status-changed on the `orders` channel.
 * Not in this file: Lifecycle rules (src/domain/orderStatus.js) or order creation (src/routes/orderRoutes.js).
 * Key dependencies: orders.json, users.json, and stock.json via the JSON store; the stock ledger; the event hub.
 * See also: src/routes/eventRoutes.js.
 */

const express = require("express");
const { extractUserIdFromToken, isAdminUser } = require("../domain/auth");
const { FORBIDDEN_TRANSITION, readOrderStatus, resolveTransition } = require("../domain/orderStatus");
const { publishStockChanges } = require("./stockRoutes");
const { buildStatusChangeNotifications } = require("../domain/notifications");

/**
 * Publishes a status change to the order's customer and to every admin.
 *
 * @param {object} eventHub - Event hub.
 * @param {object} order - Updated order.
 */
function publishOrderStatus(eventHub, order) {
  const data = { orderId: order.id, status: order.status, statusUpdatedAt: order.statusUpdatedAt };
  eventHub.publish({ channel: "orders", event: "order.status-changed", data, userId: order.userId });
  eventHub.publish({ channel: "orders", event: "order.status-changed", data, role: "admin" });
}

/**
 * Creates the order status router.
 *
 * @param {{ jsonStore: object, stockLedger: object, eventHub: object, notificationPublisher: object }} dependencies
 * @returns {import("express").Router} Router with the status route.
 */
function createOrderStatusRouter({ jsonStore, stockLedger, eventHub, notificationPublisher }) {
  const router = express.Router();

  /**
   * PUT /orders/:orderId/status. Auth: Bearer token (owner as customer, or admin).
   * Input: { status }. Output: the updated order. 409 for a move the lifecycle does not allow.
   */
  router.put("/orders/:orderId/status", async (request, response) => {
    try {
      const userId = extractUserIdFromToken(request.headers.authorization);
      if (!userId) {
        response.status(401).json({ message: "Missing or invalid token" });
        return;
      }
      const usersData = await jsonStore.readJsonFile("users.json");
      const requester = usersData.find((userRecord) => userRecord.id === userId);
      if (!requester) {
        response.status(401).json({ message: "Unknown user" });
        return;
      }

      const ordersData = await jsonStore.readJsonFileWithDefault("orders.json", []);
      const orderIndex = ordersData.findIndex((order) => order.id === request.params.orderId);
      if (orderIndex === -1) {
        response.status(404).json({ message: "Order not found" });
        return;
      }
      const storedOrder = ordersData[orderIndex];
      const role = isAdminUser(requester) ? "admin" : "customer";
      if (role === "customer" && storedOrder.userId !== userId) {
        response.status(403).json({ message: "Not allowed to change this order" });
        return;
      }

      const nextStatus = request.body?.status;
      const verdict = resolveTransition(storedOrder, nextStatus, role);
      if (!verdict.ok) {
        const statusCode = verdict.code === FORBIDDEN_TRANSITION ? 403 : 409;
        response.status(statusCode).json({
          message: `Cannot change order from ${readOrderStatus(storedOrder)} to ${nextStatus}`,
          code: verdict.code,
          status: readOrderStatus(storedOrder),
        });
        return;
      }

      const updatedOrder = {
        ...storedOrder,
        status: nextStatus,
        statusUpdatedAt: new Date().toISOString(),
      };
      ordersData[orderIndex] = updatedOrder;
      await jsonStore.writeJsonFile("orders.json", ordersData);

      if (verdict.restock) {
        const items = Array.isArray(storedOrder.items) ? storedOrder.items : [];
        stockLedger.restock(items);
        await jsonStore.writeJsonFile("stock.json", stockLedger.snapshot());
        publishStockChanges(eventHub, stockLedger, [...new Set(items.map((item) => item.productId))]);
      }

      publishOrderStatus(eventHub, updatedOrder);
      await notificationPublisher.notifySafely(async () =>
        buildStatusChangeNotifications(updatedOrder, await notificationPublisher.readAdminIds()),
      );
      response.json(updatedOrder);
    } catch (error) {
      response.status(500).json({ message: "Unable to change order status", details: error.message });
    }
  });

  return router;
}

module.exports = { createOrderStatusRouter };
