/**
 * Order status actions for the order details MFE.
 * Role: Lists the status buttons a viewer may use and sends PUT /orders/:orderId/status.
 * Not in this file: Button rendering (src/order-status-renderers.js) or live updates (src/useOrderStatusLive.js).
 * Key dependencies: Mock data service PUT /orders/:orderId/status.
 * See also: apps/mock-data-service/src/domain/orderStatus.js (the server keeps the same table).
 */

const STATUS_LABELS = {
  placed: "Placed",
  "cancellation-requested": "Cancellation requested",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const ACTIONS_BY_STATUS = {
  placed: [
    { id: "order-details.request-cancellation", role: "customer", label: "Request cancellation", nextStatus: "cancellation-requested" },
    { id: "order-details.ship", role: "admin", label: "Ship order", nextStatus: "shipped" },
    { id: "order-details.cancel", role: "admin", label: "Cancel order", nextStatus: "cancelled" },
  ],
  shipped: [
    { id: "order-details.deliver", role: "admin", label: "Mark as delivered", nextStatus: "delivered" },
  ],
  "cancellation-requested": [
    { id: "order-details.accept-cancellation", role: "admin", label: "Accept cancellation", nextStatus: "cancelled" },
    { id: "order-details.decline-cancellation", role: "admin", label: "Decline cancellation", nextStatus: "placed" },
  ],
};

/**
 * Readable label for a status.
 *
 * @param {string} status - Order status.
 * @returns {string} Label.
 */
function statusLabel(status) {
  return STATUS_LABELS[status] || STATUS_LABELS.placed;
}

/**
 * Actions the viewer may take on an order in the given status.
 *
 * @param {string} status - Current order status.
 * @param {"customer"|"admin"} viewerRole - Who is looking at the order.
 * @returns {{ id: string, label: string, nextStatus: string }[]} Available actions.
 */
function actionsFor(status, viewerRole) {
  return (ACTIONS_BY_STATUS[status || "placed"] || []).filter((action) => action.role === viewerRole);
}

/**
 * Asks the server to move the order to the next status.
 *
 * @param {string} apiBaseUrl - Mock API base URL.
 * @param {string} authToken - Bearer token of the viewer.
 * @param {string} orderId - Order id.
 * @param {string} nextStatus - Requested status.
 * @returns {Promise<object>} Updated order.
 * @throws {Error} With the server message when the change is refused.
 */
async function changeOrderStatus(apiBaseUrl, authToken, orderId, nextStatus) {
  const response = await fetch(`${apiBaseUrl}/orders/${encodeURIComponent(orderId)}/status`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authToken}`,
    },
    body: JSON.stringify({ status: nextStatus }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.message || `Status change failed (${response.status})`);
  }
  return body;
}

export { actionsFor, changeOrderStatus, statusLabel };
