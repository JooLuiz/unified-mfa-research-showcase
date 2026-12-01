/**
 * Serves current-user routes for the mock data service.
 * Role: Handles GET and PUT /users/me, mounted at /api. Resolves the caller from the Bearer token and
 *   maps the user use case outcome onto an HTTP status.
 * Not in this file: Lookup and update rules (src/domain/users.js), login (src/routes/authRoutes.js),
 *   or token helpers (src/domain/auth.js).
 * Key dependencies: src/domain/users.js; src/domain/auth.js.
 * See also: src/server.js.
 */

const express = require("express");
const { resolveAuthenticatedUserId } = require("../domain/auth");
const { getCurrentUser, updateCurrentUser } = require("../domain/users");

/**
 * Registers one /users/me route that requires a valid token.
 *
 * @param {import("express").Router} router - User router.
 * @param {"get" | "put"} method - HTTP method.
 * @param {object} jsonStore - JSON file store.
 * @param {{ run: (userId: string, request: import("express").Request) => Promise<{ ok: boolean, result?: object }>, failureMessage: string }} routeInput - Use case and failure message.
 * @returns {void}
 */
function serveCurrentUser(router, method, jsonStore, { run, failureMessage }) {
  router[method]("/users/me", async (request, response) => {
    try {
      const sessionRevocations = await jsonStore.readJsonFileWithDefault("sessionRevocations.json", []);
      const userIdFromToken = resolveAuthenticatedUserId(request.headers.authorization, sessionRevocations);
      if (!userIdFromToken) {
        response.status(401).json({ message: "Missing or invalid token" });
        return;
      }
      const outcome = await run(userIdFromToken, request);
      if (!outcome.ok) {
        response.status(404).json({ message: "User not found" });
        return;
      }
      response.json(outcome.result);
    } catch (error) {
      response.status(500).json({ message: failureMessage, details: error.message });
    }
  });
}

/**
 * Creates the current-user router.
 *
 * @param {{ readJsonFile: (fileName: string) => Promise<any>, readJsonFileWithDefault: (fileName: string, defaultValue: any) => Promise<any>, writeJsonFile: (fileName: string, data: any) => Promise<void> }} jsonStore - JSON file store bound to the data directory.
 * @returns {import("express").Router} Router with the /users/me routes.
 */
function createUserRouter(jsonStore) {
  const router = express.Router();
  serveCurrentUser(router, "get", jsonStore, {
    run: (userId) => getCurrentUser({ jsonStore, userId }),
    failureMessage: "Unable to load current user",
  });
  serveCurrentUser(router, "put", jsonStore, {
    run: (userId, request) => updateCurrentUser({ jsonStore, userId, update: request.body }),
    failureMessage: "Unable to update user",
  });
  return router;
}

module.exports = { createUserRouter };
