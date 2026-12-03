/**
 * Shared command descriptors for the server adapter.
 * Role: Maps topic and event names onto gateway commands.
 * Not in this file: Shell-only cart, order, export, and admin live descriptors
 *   (apps star-slash src/events/eventEndpoints.js); catalog, post, account, and order reads
 *   (src/catalogEndpoints.js, src/postEndpoints.js, src/accountEndpoints.js,
 *   src/orderEndpoints.js), merged in here.
 * Key dependencies: src/readResponse.js.
 * See also: src/createServerEvents.js; src/openEventConnection.js;
 *   apps/mock-data-service/src/inbound/ (the gateway handlers that reply).
 *   On main every descriptor is an HTTP route; this branch publishes every one as a gateway command.
 */

import { createServerRequest } from "./createResourceRead.js";
import {
  readAcceptedOutcome,
  readItemListOutcome,
  readLikeOutcome,
  readOrderStatusOutcome,
  readStockOutcome,
} from "./readResponse.js";
import { accountEndpoints } from "./accountEndpoints.js";
import { catalogReadEndpoints } from "./catalogEndpoints.js";
import { orderReadEndpoints } from "./orderEndpoints.js";
import { postReadEndpoints } from "./postEndpoints.js";

/**
 * @param {string} publishEvent - Gateway event the stock handler listens for.
 * @returns {object} Stock command descriptor.
 */
function createStockCommand(publishEvent) {
  return {
    publishTopic: "stock",
    publishEvent,
    acceptEvent: "accepted",
    rejectEvent: "rejected",
    toGatewayPayload(payload, requestId) {
      return {
        requestId,
        productId: payload.productId,
        quantity: payload.quantity,
        sessionId: payload.sessionId || "",
      };
    },
    toOutcome: readStockOutcome,
  };
}

/**
 * Builds the shared request and connection maps.
 *
 * @returns {{ requests: object, connections: object }}
 */
function createSharedEndpoints() {
  const requests = {
    ...catalogReadEndpoints,
    ...postReadEndpoints,
    ...accountEndpoints,
    ...orderReadEndpoints,
    "stock:reserve": createStockCommand("reserve"),
    "stock:set": createStockCommand("release"),
    "orders:status-change": {
      publishTopic: "orders",
      publishEvent: "status-change-requested",
      acceptEvent: "status-accepted",
      rejectEvent: "status-rejected",
      toGatewayPayload(payload, requestId) {
        return {
          requestId,
          orderId: payload.orderId,
          nextStatus: payload.status,
          actor: payload.actor,
        };
      },
      toOutcome: readOrderStatusOutcome,
    },
    "account:update": createServerRequest("account:update", {
      fields: ["update"],
      rejectWithoutAuth: true,
      missingAuthResult: { ok: false },
      networkResult() {
        return { ok: false };
      },
      toOutcome(payload) {
        return { ok: true, user: payload.user };
      },
    }),
    "community-likes:toggle": {
      publishTopic: "community-likes",
      publishEvent: "toggle",
      acceptEvent: "accepted",
      rejectEvent: "rejected",
      toGatewayPayload(payload, requestId) {
        return { requestId, postId: payload.postId };
      },
      toOutcome: readLikeOutcome,
    },
    "session:sign-out-everywhere": createServerRequest("session:sign-out-everywhere", {
      rejectWithoutAuth: true,
      missingAuthResult: { ok: false, status: 401 },
      toOutcome: readAcceptedOutcome,
    }),
    "notification-inbox:fetch": createServerRequest("notification-inbox:fetch", {
      fields: ["shell"],
      resultWithoutRequest(payload) {
        return payload.shell ? null : { ok: true, items: [] };
      },
      rejectWithoutAuth: true,
      missingAuthResult: { ok: true, items: [] },
      toOutcome(payload) {
        return { ok: true, items: Array.isArray(payload.items) ? payload.items : [] };
      },
    }),
    "notification-inbox:mark-read": {
      publishTopic: "notification-inbox",
      publishEvent: "mark-read",
      acceptEvent: "read-accepted",
      rejectEvent: "read-rejected",
      toGatewayPayload(payload, requestId) {
        return { requestId, notificationId: payload.notificationId };
      },
      toOutcome(payload) {
        return payload.notification
          ? { ok: true, notification: payload.notification }
          : { ok: false, code: payload.code || "request-failed" };
      },
    },
    "notification-inbox:mark-all-read": {
      publishTopic: "notification-inbox",
      publishEvent: "mark-all-read",
      acceptEvent: "read-all-accepted",
      rejectEvent: "read-all-rejected",
      toGatewayPayload(payload, requestId) {
        return { requestId, shell: payload.shell };
      },
      toOutcome: readItemListOutcome,
    },
  };

  return { requests, connections: {} };
}

export { createSharedEndpoints, readAcceptedOutcome };
