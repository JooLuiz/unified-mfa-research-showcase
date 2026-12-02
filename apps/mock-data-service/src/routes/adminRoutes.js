/**
 * Serves admin-only read routes for the mock data service.
 * Role: Handles GET /admin/orders, GET /admin/orders/:orderId, and GET /admin/posts, mounted at /api,
 *   returning all users' records.
 * Not in this file: Token helpers (src/domain/auth.js), the read use cases (src/domain/adminReads.js),
 *   user-scoped routes, data mutation, or admin live-event publishing (src/infrastructure/adminEvents.js).
 * Key dependencies: src/domain/adminReads.js; src/domain/useCaseCodes.js.
 * See also: src/server.js.
 */

const express = require("express");
const { resolveAuthenticatedUserId } = require("../domain/auth");
const {
  getOrderForAdmin,
  listAllOrdersForAdmin,
  listAllPostsForAdmin,
} = require("../domain/adminReads");
const {
  ADMIN_REQUIRED_CODE,
  ORDER_NOT_FOUND_CODE,
  USER_NOT_FOUND_CODE,
} = require("../domain/useCaseCodes");

const ADMIN_READ_FAILURES = Object.freeze({
  [USER_NOT_FOUND_CODE]: { status: 404, message: "User not found" },
  [ADMIN_REQUIRED_CODE]: { status: 403, message: "Admin access required" },
  [ORDER_NOT_FOUND_CODE]: { status: 404, message: "Order not found" },
});

/**
 * Creates the admin router.
 *
 * @param {{ readJsonFile: (fileName: string) => Promise<any>, readJsonFileWithDefault: (fileName: string, defaultValue: any) => Promise<any> }} jsonStore - JSON file store bound to the data directory.
 * @returns {import("express").Router} Router with admin-only read routes.
 */
function createAdminRouter(jsonStore) {
  const router = express.Router();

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

  return router;
}

module.exports = { createAdminRouter };
