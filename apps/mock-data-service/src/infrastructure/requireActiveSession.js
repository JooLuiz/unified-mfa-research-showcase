/**
 * Express guard that rejects requests made with a revoked session token.
 * Role: Answers 401 { code: "session_revoked" } when the Bearer token names a user whose session is no longer active.
 * Not in this file: Session bookkeeping (src/infrastructure/sessionRegistry.js) or per-route auth rules.
 * Key dependencies: src/domain/auth.js token helpers and the session registry.
 * See also: src/server.js (mounted before every router).
 */

const { extractUserIdFromToken } = require("../domain/auth");

const SESSION_REVOKED = "session_revoked";

/**
 * Builds the 401 body sent for a revoked session.
 *
 * @returns {{ message: string, code: string }} Response body.
 */
function buildSessionRevokedBody() {
  return { message: "Session is not active", code: SESSION_REVOKED };
}

/**
 * Creates the middleware. Requests without a parsable token pass through, so visitors and public
 * routes keep working and each route keeps its own handling of a missing or malformed token.
 *
 * @param {{ isSessionActive: (token: string) => boolean }} sessionRegistry - Session registry.
 * @returns {import("express").RequestHandler} Middleware.
 */
function createActiveSessionGuard(sessionRegistry) {
  return function requireActiveSession(request, response, next) {
    if (request.method === "POST" && request.path === "/auth/login") {
      next();
      return;
    }
    const authorization = request.headers.authorization;
    if (extractUserIdFromToken(authorization) && !sessionRegistry.isSessionActive(authorization)) {
      response.status(401).json(buildSessionRevokedBody());
      return;
    }
    next();
  };
}

module.exports = { createActiveSessionGuard, buildSessionRevokedBody, SESSION_REVOKED };
