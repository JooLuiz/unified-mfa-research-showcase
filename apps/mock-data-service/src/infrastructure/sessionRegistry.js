/**
 * In-memory registry of login sessions for the mock data service.
 * Role: Tracks issued tokens per user and decides whether a token is still active.
 * Not in this file: Token format (src/domain/auth.js) or closing live connections (src/infrastructure/eventHub.js).
 * Key dependencies: src/domain/auth.js.
 * See also: src/routes/authRoutes.js, src/routes/eventRoutes.js.
 */

const { extractUserIdFromToken, extractTokenIssuedAt } = require("../domain/auth");

/**
 * Creates a session registry.
 *
 * Tokens issued before a server restart are not in the registry but stay valid,
 * unless their user revoked every session after they were issued.
 *
 * @param {{ now?: () => number }} [options] - Clock override for tests.
 * @returns {object} Registry API.
 */
function createSessionRegistry({ now = Date.now } = {}) {
  const tokensByUser = new Map();
  const revokedBeforeByUser = new Map();

  /**
   * Records a freshly issued token for a user.
   *
   * @param {string} token - Issued mock token.
   * @param {string} userId - Owner of the token.
   */
  function registerSession(token, userId) {
    const userTokens = tokensByUser.get(userId) || new Set();
    userTokens.add(token);
    tokensByUser.set(userId, userTokens);
  }

  /**
   * Reports whether a token is well formed and not revoked.
   *
   * @param {string} token - Mock token, with or without the Bearer prefix.
   * @returns {boolean} True when the token can be used.
   */
  function isSessionActive(token) {
    const userId = extractUserIdFromToken(token);
    const issuedAt = extractTokenIssuedAt(token);
    if (!userId || issuedAt === null) {
      return false;
    }
    const revokedBefore = revokedBeforeByUser.get(userId);
    return revokedBefore === undefined || issuedAt > revokedBefore;
  }

  /**
   * Revokes every session the user holds now.
   *
   * @param {string} userId - User whose sessions end.
   * @returns {string[]} Tokens that were registered for the user.
   */
  function revokeUserSessions(userId) {
    revokedBeforeByUser.set(userId, now());
    const revokedTokens = listUserSessions(userId);
    tokensByUser.delete(userId);
    return revokedTokens;
  }

  /**
   * Lists the registered tokens of a user.
   *
   * @param {string} userId - User to inspect.
   * @returns {string[]} Registered tokens.
   */
  function listUserSessions(userId) {
    return [...(tokensByUser.get(userId) || [])];
  }

  return { registerSession, isSessionActive, revokeUserSessions, listUserSessions };
}

module.exports = { createSessionRegistry };
