/**
 * Serves authentication routes for the mock data service.
 * Role: Handles POST /auth/login and POST /auth/connection-ticket, mounted at /api, and maps
 *   each use case outcome onto an HTTP status.
 * Not in this file: Credential matching (src/domain/users.js), token helpers (src/domain/auth.js),
 *   or ticket issuing (src/domain/connectionTickets.js).
 * Key dependencies: src/domain/users.js; src/domain/connectionTickets.js (issueTicketForUser);
 *   src/domain/useCaseCodes.js.
 * See also: src/server.js.
 */

const express = require("express");
const { issueTicketForUser } = require("../domain/connectionTickets");
const { UNAUTHORIZED_CODE, USER_NOT_FOUND_CODE } = require("../domain/useCaseCodes");
const { authenticateUser } = require("../domain/users");

/**
 * HTTP status and message for each issueTicketForUser failure code.
 */
const TICKET_FAILURES = Object.freeze({
  [UNAUTHORIZED_CODE]: { status: 401, message: "Missing or invalid token" },
  [USER_NOT_FOUND_CODE]: { status: 404, message: "User not found" },
});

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
      const ticketOutcome = await issueTicketForUser({
        jsonStore,
        authorization: request.headers.authorization,
      });
      if (!ticketOutcome.ok) {
        const failure = TICKET_FAILURES[ticketOutcome.code];
        response.status(failure.status).json({ message: failure.message });
        return;
      }

      response.type("text/plain").send(ticketOutcome.result.ticket);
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
