/**
 * Notification records for the mock data service.
 * Role: Builds inbox records and the texts sent when an order is placed or changes status, or a post is liked.
 * Not in this file: Storage and SSE delivery (src/infrastructure/notificationPublisher.js) or HTTP routes.
 * Key dependencies: src/domain/identifiers.js.
 * See also: src/routes/notificationRoutes.js.
 */

const { generateIdentifier } = require("./identifiers");

/** Apps that own an inbox. */
const NOTIFICATION_APPS = new Set(["ecommerce", "social", "admin"]);

/** Customer-facing texts for each status set by an admin. */
const CUSTOMER_STATUS_TEXTS = {
  shipped: { title: "Order shipped", message: "is on its way." },
  delivered: { title: "Order delivered", message: "was delivered." },
  cancelled: { title: "Order cancelled", message: "was cancelled." },
  placed: { title: "Cancellation declined", message: "will continue as placed." },
};

/**
 * Builds one unread inbox record.
 *
 * @param {{ userId: string, app: string, title: string, message: string, link: string }} fields
 * @returns {object} Notification record.
 */
function buildNotification({ userId, app, title, message, link }) {
  return {
    id: generateIdentifier("notification"),
    userId,
    app,
    title,
    message,
    link,
    read: false,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Short label for an order in messages.
 *
 * @param {{ id: string }} order - Order.
 * @returns {string} Label.
 */
function orderLabel(order) {
  return `Order ${order.id}`;
}

/**
 * Customer link to an order.
 *
 * @param {{ id: string }} order - Order.
 * @returns {string} Ecommerce path.
 */
function customerOrderLink(order) {
  return `/order-details/${encodeURIComponent(order.id)}`;
}

/**
 * Admin link to an order.
 *
 * @param {{ id: string }} order - Order.
 * @returns {string} Admin path.
 */
function adminOrderLink(order) {
  return `/orders/${encodeURIComponent(order.id)}`;
}

/**
 * Records for a newly placed order: one for the customer and one per admin.
 *
 * @param {{ id: string, userId: string }} order - New order.
 * @param {string[]} adminIds - Admin user ids.
 * @returns {object[]} Notification records.
 */
function buildOrderPlacedNotifications(order, adminIds) {
  const customerRecord = buildNotification({
    userId: order.userId,
    app: "ecommerce",
    title: "Order placed",
    message: `${orderLabel(order)} was placed.`,
    link: customerOrderLink(order),
  });
  const adminRecords = adminIds.map((adminId) =>
    buildNotification({
      userId: adminId,
      app: "admin",
      title: "New order",
      message: `${orderLabel(order)} was placed.`,
      link: adminOrderLink(order),
    }),
  );
  return [customerRecord, ...adminRecords];
}

/**
 * Records for a status change: admins for a cancellation request, the customer otherwise.
 *
 * @param {{ id: string, userId: string, status: string }} order - Updated order.
 * @param {string[]} adminIds - Admin user ids.
 * @returns {object[]} Notification records (empty when the status has no text).
 */
function buildStatusChangeNotifications(order, adminIds) {
  if (order.status === "cancellation-requested") {
    return adminIds.map((adminId) =>
      buildNotification({
        userId: adminId,
        app: "admin",
        title: "Cancellation requested",
        message: `${orderLabel(order)}: the customer asked to cancel.`,
        link: adminOrderLink(order),
      }),
    );
  }
  const texts = CUSTOMER_STATUS_TEXTS[order.status];
  if (!texts) {
    return [];
  }
  return [
    buildNotification({
      userId: order.userId,
      app: "ecommerce",
      title: texts.title,
      message: `${orderLabel(order)} ${texts.message}`,
      link: customerOrderLink(order),
    }),
  ];
}

/**
 * Record telling a post's author that someone liked it.
 *
 * @param {{ id: string, authorId: string }} post - Liked post.
 * @param {{ fullName?: string, username?: string }} liker - User who liked.
 * @returns {object} Notification record.
 */
function buildPostLikedNotification(post, liker) {
  const likerName = liker.fullName || liker.username || "Someone";
  return buildNotification({
    userId: post.authorId,
    app: "social",
    title: "New like",
    message: `${likerName} liked your post.`,
    link: `/posts/${encodeURIComponent(post.id)}`,
  });
}

/**
 * Reads the app filter from a query value.
 *
 * @param {unknown} rawApp - Query value.
 * @returns {string|null} A known app or null.
 */
function parseNotificationApp(rawApp) {
  return typeof rawApp === "string" && NOTIFICATION_APPS.has(rawApp) ? rawApp : null;
}

module.exports = {
  buildNotification,
  buildOrderPlacedNotifications,
  buildStatusChangeNotifications,
  buildPostLikedNotification,
  parseNotificationApp,
};
