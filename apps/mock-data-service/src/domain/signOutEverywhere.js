/**
 * Revokes every session of one user and tells that user's open tabs.
 * Role: One use case for "sign out everywhere": records the revocation watermark, then broadcasts
 *   the revoked session.
 * Not in this file: Watermark math (src/domain/sessionRevocation.js) or how a caller learns the
 *   user id or receives the outcome (HTTP status or gateway reply).
 * Key dependencies: sessionRevocations.json via the JSON store; src/domain/sessionRevocation.js.
 * See also: src/routes/sessionRoutes.js (POST /auth/sign-out-everywhere).
 */

const { revokeAllSessionsForUser } = require("./sessionRevocation");

/**
 * Revokes all sessions issued up to now.
 *
 * @param {{
 *   jsonStore: object,
 *   userId: string,
 *   streams: { session: { broadcastSessionRevoked: (userId: string) => void } },
 *   now?: number,
 * }} signOutInput - Store, caller, broadcaster, and optional clock.
 * @returns {Promise<{ ok: true, result: { revokedAt: number } }>} The stored watermark.
 * @sideEffects Writes sessionRevocations.json; broadcasts the revoked session.
 */
async function signOutEverywhere({ jsonStore, userId, streams, now = Date.now() }) {
  const sessionRevocations = await jsonStore.readJsonFileWithDefault("sessionRevocations.json", []);
  const updatedRevocations = revokeAllSessionsForUser(sessionRevocations, userId, now);
  await jsonStore.writeJsonFile("sessionRevocations.json", updatedRevocations);
  streams.session.broadcastSessionRevoked(userId);
  return { ok: true, result: { revokedAt: now } };
}

module.exports = { signOutEverywhere };
