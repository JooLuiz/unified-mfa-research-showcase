/**
 * Serves authentication routes for the mock data service.
 * Role: Handles POST /auth/login, mounted at /api, and maps the login use case outcome onto an HTTP status.
 * Not in this file: Credential matching (src/domain/users.js) or token helpers (src/domain/auth.js).
 * Key dependencies: src/domain/users.js.
 * See also: src/server.js.
 */

const express = require("express");
const { authenticateUser } = require("../domain/users");

/**
 * Creates the authentication router.
 *
 * @param {{ readJsonFile: (fileName: string) => Promise<any> }} jsonStore - JSON file store bound to the data directory.
 * @returns {import("express").Router} Router with the login route.
 */
function createAuthRouter(jsonStore) {
  const router = express.Router();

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
