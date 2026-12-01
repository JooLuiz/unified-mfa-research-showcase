/**
 * Serves admin-only read routes for the mock data service.
 * Role: Handles GET /admin/orders, GET /admin/posts, and the admin live-notifications SSE
 *   stream (POST /admin/connection-tickets + GET /admin/events), mounted at /api.
 * Not in this file: Token helpers (src/domain/auth.js), the read use cases
 *   (src/domain/adminReads.js), user-scoped routes, data mutation,
 *   or the broadcast implementation (src/infrastructure/adminEvents.js).
 * Key dependencies: orders.json, posts.json, and users.json via the JSON store;
 *   src/domain/connectionTickets.js; src/infrastructure/adminEvents.js.
 * See also: src/server.js; src/routes/orderRoutes.js and src/routes/postRoutes.js (broadcast producers).
 */

const express = require("express");
const { resolveAuthenticatedUserId, isAdminUser } = require("../domain/auth");
const {
  getOrderForAdmin,
  listAllOrdersForAdmin,
  listAllPostsForAdmin,
} = require("../domain/adminReads");
const {
  buildConnectionRolesFromUserRole,
  issueConnectionTicket,
  consumeConnectionTicket,
} = require("../domain/connectionTickets");
const {
  ADMIN_REQUIRED_CODE,
  ORDER_NOT_FOUND_CODE,
  USER_NOT_FOUND_CODE,
} = require("../domain/useCaseCodes");

const ADMIN_SSE_HEARTBEAT_INTERVAL_MS = 20_000;
const ADMIN_READ_FAILURES = Object.freeze({
  [USER_NOT_FOUND_CODE]: { status: 404, message: "User not found" },
  [ADMIN_REQUIRED_CODE]: { status: 403, message: "Admin access required" },
  [ORDER_NOT_FOUND_CODE]: { status: 404, message: "Order not found" },
});

/**
 * Creates the admin router.
 *
 * @param {{ readJsonFile: (fileName: string) => Promise<any>, readJsonFileWithDefault: (fileName: string, defaultValue: any) => Promise<any> }} jsonStore - JSON file store bound to the data directory.
 * @param {{ registerClient: (response: import("express").Response) => void, broadcastEvent: (eventType: string, payload: object) => void }} adminEventStream - Broadcaster for live admin events.
 * @returns {import("express").Router} Router with admin-only read routes and the live-notifications stream.
 */
function createAdminRouter(jsonStore, adminEventStream) {
  const router = express.Router();

  async function requireAdminUser(request, response) {
    const sessionRevocations = await jsonStore.readJsonFileWithDefault("sessionRevocations.json", []);
    const userIdFromToken = resolveAuthenticatedUserId(request.headers.authorization, sessionRevocations);
    if (!userIdFromToken) {
      response.status(401).json({ message: "Missing or invalid token" });
      return null;
    }

    const usersData = await jsonStore.readJsonFile("users.json");
    const matchingUser = usersData.find(
      (userRecord) => userRecord.id === userIdFromToken,
    );
    if (!matchingUser) {
      response.status(404).json({ message: "User not found" });
      return null;
    }
    if (!isAdminUser(matchingUser)) {
      response.status(403).json({ message: "Admin access required" });
      return null;
    }
    return matchingUser;
  }

  /**
   * Registers one admin GET route that runs an admin read use case for the token's user.
   *
   * @param {string} path - Route path.
   * @param {{ run: (userId: string, request: import("express").Request) => Promise<{ ok: boolean, result?: unknown, code?: string }>, failureMessage: string }} routeInput - Use case and 500 message.
   * @returns {void}
   */
  function serveAdminRead(path, { run, failureMessage }) {
    router.get(path, async (request, response) => {
      try {
        const sessionRevocations = await jsonStore.readJsonFileWithDefault("sessionRevocations.json", []);
        const userIdFromToken = resolveAuthenticatedUserId(request.headers.authorization, sessionRevocations);
        if (!userIdFromToken) {
          response.status(401).json({ message: "Missing or invalid token" });
          return;
        }

        const readResult = await run(userIdFromToken, request);
        if (!readResult.ok) {
          const failure = ADMIN_READ_FAILURES[readResult.code];
          response.status(failure.status).json({ message: failure.message });
          return;
        }
        response.json(readResult.result);
      } catch (error) {
        response.status(500).json({ message: failureMessage, details: error.message });
      }
    });
  }

  /** GET /admin/orders. Auth: Bearer token with admin role. Output: every order with its customer embedded. */
  serveAdminRead("/admin/orders", {
    run: (userId) => listAllOrdersForAdmin({ jsonStore, userId }),
    failureMessage: "Unable to load all orders",
  });

  /** GET /admin/orders/:orderId. Auth: Bearer token with admin role. Output: single order with customer embedded. */
  serveAdminRead("/admin/orders/:orderId", {
    run: (userId, request) => getOrderForAdmin({ jsonStore, userId, orderId: request.params.orderId }),
    failureMessage: "Unable to load order",
  });

  /** GET /admin/posts. Auth: Bearer token with admin role. Output: every post with its author embedded. */
  serveAdminRead("/admin/posts", {
    run: (userId) => listAllPostsForAdmin({ jsonStore, userId }),
    failureMessage: "Unable to load all posts",
  });

  /**
   * POST /admin/connection-tickets. Auth: Bearer token with admin role. Output: a one-time
   * ticket the admin shell exchanges for an authenticated SSE connection, since EventSource
   * cannot send an Authorization header on the connecting request.
   */
  router.post("/admin/connection-tickets", async (request, response) => {
    try {
      const adminUser = await requireAdminUser(request, response);
      if (!adminUser) {
        return;
      }

      const ticket = issueConnectionTicket({
        userId: adminUser.id,
        roles: buildConnectionRolesFromUserRole(adminUser.role),
      });

      response.json({ ticket });
    } catch (error) {
      response.status(500).json({
        message: "Unable to issue connection ticket",
        details: error.message,
      });
    }
  });

  /**
   * GET /admin/events. Auth: one-time connection ticket issued by POST
   * /admin/connection-tickets, consumed here. Output: a Server-Sent Events stream of
   * `order_created` and `post_created` events broadcast by orderRoutes.js and postRoutes.js.
   */
  router.get("/admin/events", (request, response) => {
    const credential = consumeConnectionTicket(request.query.ticket);
    if (!credential || !credential.roles.includes("admin")) {
      response.status(401).json({ message: "Invalid or expired connection ticket" });
      return;
    }

    response.setHeader("Content-Type", "text/event-stream");
    response.setHeader("Cache-Control", "no-cache");
    response.setHeader("Connection", "keep-alive");
    response.flushHeaders();

    adminEventStream.registerClient(response);

    const heartbeatIntervalId = setInterval(() => {
      response.write(": ping\n\n");
    }, ADMIN_SSE_HEARTBEAT_INTERVAL_MS);

    response.on("close", () => {
      clearInterval(heartbeatIntervalId);
    });
  });

  return router;
}

module.exports = { createAdminRouter };
