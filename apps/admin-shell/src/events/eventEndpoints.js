/**
 * Admin HTTP routes that are not shared with other shells.
 * Role: Maps the admin live stream, the admin order-status stream, and the admin order and post
 *   table reads.
 * Not in this file: The status write, which uses the shared orders/status-change command.
 * Key dependencies: @shared/server-events.
 * See also: src/events/eventBus.js; src/events/adminLiveEvents.js.
 */

import { createResourceRead, exchangeTicket } from "@shared/server-events";

/**
 * @returns {{ requests: object, connections: object }} Shell request and connection maps.
 */
function createAdminEndpoints() {
  return {
    requests: {
      "admin-orders:list": createResourceRead({
        key: "orders",
        path() {
          return "/admin/orders";
        },
      }),
      "admin-posts:list": createResourceRead({
        key: "posts",
        path() {
          return "/admin/posts";
        },
      }),
    },
    connections: {
      adminLive: {
        id: "admin-live",
        requiresAuth: true,
        frames: [
          { sseName: "order_created", topic: "admin-live", event: "order-created" },
          { sseName: "post_created", topic: "admin-live", event: "post-created" },
          {
            sseName: "community.post-likes-changed",
            topic: "admin-live",
            event: "likes-changed",
          },
        ],
        buildUrl(input) {
          return exchangeTicket({
            ...input,
            ticketPath: "/admin/connection-tickets",
            streamPath: "/admin/events",
          });
        },
      },
      adminOrders: {
        id: "admin-orders",
        requiresAuth: true,
        frames: [{ sseName: "orders.status-changed", topic: "orders", event: "status-changed" }],
        buildUrl(input) {
          return exchangeTicket({
            ...input,
            ticketPath: "/admin/orders/connection-tickets",
            streamPath: "/admin/orders/stream",
          });
        },
      },
    },
  };
}

export { createAdminEndpoints };
