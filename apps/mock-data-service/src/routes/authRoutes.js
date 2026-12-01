/**
 * Serves authentication routes for the mock data service.
 * Role: Handles POST /auth/login and POST /auth/connection-ticket, mounted at /api, and maps
 *   each use case outcome onto an HTTP status.
 * Not in this file: Credential matching (src/domain/users.js), token helpers (src/domain/auth.js),
 *   or ticket issuing (src/domain/connectionTickets.js).
 * Key dependencies: src/domain/users.js; src/domain/auth.js; src/domain/connectionTickets.js.
 * See also: src/server.js.
 */

const express = require("express");
const { extractTokenIssuedAt, resolveAuthenticatedUserId } = require("../domain/auth");
const {
  buildConnectionRolesFromUserRole,
  issueConnectionTicket,
} = require("../domain/connectionTickets");
const { authenticateUser } = require("../domain/users");

/**
 * Creates the authentication router.
 *
 * @param {{ readJsonFile: (fileName: string) => Promise<any>, readJsonFileWithDefault: (fileName: string, defaultValue: any) => Promise<any> }} jsonStore - JSON file store bound to the data directory.
 * @returns {import("express").Router} Router with the login route.
 */
function createAuthRouter(jsonStore) {
  const router = express.Router();

  router.post("/auth/connection-ticket", async (request, response) => {
    try {
      const sessionRevocations = await jsonStore.readJsonFileWithDefault("sessionRevocations.json", []);
      const userId = resolveAuthenticatedUserId(request.headers.authorization, sessionRevocations);
      if (!userId) {
        response.status(401).json({ message: "Missing or invalid token" });
        return;
      }

      const usersData = await jsonStore.readJsonFile("users.json");
      const matchingUser = usersData.find((userRecord) => userRecord.id === userId);
      if (!matchingUser) {
        response.status(404).json({ message: "User not found" });
        return;
      }

      const connectionTicket = issueConnectionTicket({
        userId: matchingUser.id,
        roles: buildConnectionRolesFromUserRole(matchingUser.role),
        tokenIssuedAt: extractTokenIssuedAt(request.headers.authorization),
      });

      response.type("text/plain").send(connectionTicket);
    } catch (error) {
      response.status(500).json({
        message: "Unable to issue connection ticket",
        details: error.message,
      });
    }
  });

  router.post("/auth/login", async (request, response) => {
    try {
      const { username, password } = request.body || {};
      const outcome = await authenticateUser({ jsonStore, username, password });
      if (!outcome.ok) {
        response.status(401).json({ message: "Invalid credentials" });
        return;
      }
      response.json(outcome.result);
    } catch (error) {
      response.status(500).json({
        message: "Unable to authenticate",
        details: error.message,
      });
    }
  });

  return router;
}

module.exports = { createAuthRouter };
