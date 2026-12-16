/**
 * Serves authentication routes for the mock data service.
 * Role: Handles POST /auth/login and POST /auth/sign-out-everywhere, mounted at /api.
 * Not in this file: Token parsing helpers (src/domain/auth.js) or user profile routes.
 * Key dependencies: users.json via the JSON store, the session registry, and the event hub.
 * See also: src/server.js.
 */

const express = require("express");
const { buildPublicUser, buildAuthToken, extractUserIdFromToken } = require("../domain/auth");

/**
 * Creates the authentication router.
 *
 * @param {{ readJsonFile: (fileName: string) => Promise<any> }} jsonStore - JSON file store bound to the data directory.
 * @param {{ registerSession: Function, revokeUserSessions: Function }} sessionRegistry - Issues and revokes sessions.
 * @param {{ closeClientsForUser: Function }} eventHub - Ends the live streams of revoked sessions.
 * @returns {import("express").Router} Router with the auth routes.
 */
function createAuthRouter(jsonStore, sessionRegistry, eventHub) {
  const router = express.Router();

  router.post("/auth/login", async (request, response) => {
    try {
      const { username, password } = request.body || {};
      const usersData = await jsonStore.readJsonFile("users.json");
      const matchingUser = usersData.find((userRecord) => {
        const usernameMatches =
          userRecord.username === username || userRecord.email === username;
        const passwordMatches = userRecord.password === password;
        return usernameMatches && passwordMatches;
      });

      if (!matchingUser) {
        response.status(401).json({ message: "Invalid credentials" });
        return;
      }

      const token = buildAuthToken(matchingUser);
      sessionRegistry.registerSession(token, matchingUser.id);
      response.json({
        token,
        user: buildPublicUser(matchingUser),
      });
    } catch (error) {
      response.status(500).json({
        message: "Unable to authenticate",
        details: error.message,
      });
    }
  });

  /**
   * POST /auth/sign-out-everywhere. Auth: Bearer token (an inactive session is rejected by the
   * session guard). Revokes every session of the user, including this one, and ends their live
   * streams with session.revoked. Output: 204.
   */
  router.post("/auth/sign-out-everywhere", (request, response) => {
    const userId = extractUserIdFromToken(request.headers.authorization);
    if (!userId) {
      response.status(401).json({ message: "Missing or invalid token" });
      return;
    }
    sessionRegistry.revokeUserSessions(userId);
    eventHub.closeClientsForUser(userId, {
      event: "session.revoked",
      data: { reason: "sign-out-everywhere" },
    });
    response.status(204).end();
  });

  return router;
}

module.exports = { createAuthRouter };
