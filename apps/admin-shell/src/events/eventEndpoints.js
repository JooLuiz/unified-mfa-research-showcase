/**
 * Admin shell requests and subscriptions that are not shared with other shells.
 * Role: Maps the admin live contracts onto the gateway's admin topic, and the admin order and
 *   post table reads, which stay HTTP on this branch.
 * Not in this file: The status write, which uses the shared orders/status-change command
 *   (packages/server-events/src/eventEndpoints.js).
 * Key dependencies: @shared/server-events.
 * See also: src/events/eventBus.js; src/events/adminLiveEvents.js.
 *   On main the live contracts are SSE frames on /admin/events; this branch subscribes to gateway events.
 */

import { createResourceRead } from "@shared/server-events";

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
        frames: [
          { topic: "admin-live", event: "order-created", gatewayTopic: "admin", gatewayEvent: "order_created" },
          { topic: "admin-live", event: "post-created", gatewayTopic: "admin", gatewayEvent: "post_created" },
          {
            topic: "admin-live",
            event: "likes-changed",
            gatewayTopic: "admin",
            gatewayEvent: "post_likes_changed",
          },
        ],
      },
    },
  };
}

export { createAdminEndpoints };
