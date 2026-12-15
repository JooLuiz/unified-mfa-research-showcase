/**
 * Serves the notification inbox for the mock data service.
 * Role: Handles GET /notifications, PUT /notifications/:id/read and PUT /notifications/read-all, mounted at /api.
 * Not in this file: Creating notifications (src/infrastructure/notificationPublisher.js).
 * Key dependencies: notifications.json via the JSON store; the notification publisher.
 * See also: src/domain/notifications.js.
 */

const express = require("express");
const { extractUserIdFromToken } = require("../domain/auth");
const { parseNotificationApp } = require("../domain/notifications");
const { NOTIFICATIONS_FILE } = require("../infrastructure/notificationPublisher");

/**
 * Whether a record belongs to the user and, when given, to the app.
 *
 * @param {object} record - Notification.
 * @param {string} userId - User id.
 * @param {string|null} app - App filter.
 * @returns {boolean} True when it matches.
 */
function matchesInbox(record, userId, app) {
  return record.userId === userId && (!app || record.app === app);
}

/**
 * Creates the notification router.
 *
 * @param {{ jsonStore: object, notificationPublisher: object }} dependencies
 * @returns {import("express").Router} Router with the inbox routes.
 */
function createNotificationRouter({ jsonStore, notificationPublisher }) {
  const router = express.Router();

  function requireUserId(request, response) {
    const userId = extractUserIdFromToken(request.headers.authorization);
    if (!userId) {
      response.status(401).json({ message: "Missing or invalid token" });
    }
    return userId;
  }

  /** GET /notifications?app=. Auth: Bearer. Output: { items (newest first), unreadCount }. */
  router.get("/notifications", async (request, response) => {
    const userId = requireUserId(request, response);
    if (!userId) {
      return;
    }
    try {
      const app = parseNotificationApp(request.query.app);
      const stored = await jsonStore.readJsonFileWithDefault(NOTIFICATIONS_FILE, []);
      const items = stored
        .filter((record) => matchesInbox(record, userId, app))
        .sort((first, second) => second.createdAt.localeCompare(first.createdAt));
      const unreadCount = items.filter((record) => !record.read).length;
      response.json({ items, unreadCount });
    } catch (error) {
      response.status(500).json({ message: "Unable to load notifications", details: error.message });
    }
  });

  /** PUT /notifications/read-all?app=. Auth: Bearer. Output: { updatedCount }. */
  router.put("/notifications/read-all", async (request, response) => {
    const userId = requireUserId(request, response);
    if (!userId) {
      return;
    }
    try {
      const app = parseNotificationApp(request.query.app);
      const stored = await jsonStore.readJsonFileWithDefault(NOTIFICATIONS_FILE, []);
      let updatedCount = 0;
      for (const record of stored) {
        if (matchesInbox(record, userId, app) && !record.read) {
          record.read = true;
          updatedCount += 1;
        }
      }
      await jsonStore.writeJsonFile(NOTIFICATIONS_FILE, stored);
      notificationPublisher.publishToUser(userId, "notification.read-all", { app });
      response.json({ updatedCount });
    } catch (error) {
      response.status(500).json({ message: "Unable to update notifications", details: error.message });
    }
  });

  /** PUT /notifications/:id/read. Auth: Bearer, owner only. Output: the updated record. */
  router.put("/notifications/:notificationId/read", async (request, response) => {
    const userId = requireUserId(request, response);
    if (!userId) {
      return;
    }
    try {
      const stored = await jsonStore.readJsonFileWithDefault(NOTIFICATIONS_FILE, []);
      const record = stored.find((item) => item.id === request.params.notificationId);
      if (!record) {
        response.status(404).json({ message: "Notification not found" });
        return;
      }
      if (record.userId !== userId) {
        response.status(403).json({ message: "Not allowed to change this notification" });
        return;
      }
      if (!record.read) {
        record.read = true;
        await jsonStore.writeJsonFile(NOTIFICATIONS_FILE, stored);
      }
      notificationPublisher.publishToUser(userId, "notification.read", { id: record.id });
      response.json(record);
    } catch (error) {
      response.status(500).json({ message: "Unable to update notification", details: error.message });
    }
  });

  return router;
}

module.exports = { createNotificationRouter };
