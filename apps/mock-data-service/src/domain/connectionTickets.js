/**
 * Issues and validates one-time connection tickets for the mock data service.
 * Role: Owns short-lived credentials consumed when a client can't send an Authorization
 *   header on the connecting request (SSE and WebSocket upgrades both qualify).
 *   issueTicketForUser is the use case every ticket issuer calls: it checks the Bearer token,
 *   the user, and the admin role before issuing.
 * Not in this file: HTTP routing or gateway configuration.
 * Key dependencies: src/domain/identifiers.js; src/domain/auth.js; src/domain/useCaseCodes.js.
 * See also: On `main`, src/routes/adminRoutes.js, cartRoutes.js, and orderStatusRoutes.js issue
 *   tickets through issueTicketForUser and consume them on their SSE streams. On the mesh
 *   branch, the connection-ticket route and gateway handler call the same use case, and
 *   src/inbound/gatewayAuth.js consumes these tickets during WebSocket upgrade.
 */

const { randomBytes } = require("crypto");
const { extractTokenIssuedAt, isAdminUser, resolveAuthenticatedUserId } = require("./auth");
const { generateIdentifier } = require("./identifiers");
const {
  ADMIN_REQUIRED_CODE,
  UNAUTHORIZED_CODE,
  USER_NOT_FOUND_CODE,
  findUserById,
} = require("./useCaseCodes");

const CONNECTION_TICKET_TTL_MS = 30_000;

/** @type {Map<string, { userId: string, roles: string[], expiresAt: number, tokenIssuedAt?: number }>} */
const connectionTicketsByValue = new Map();

/**
 * Maps a stored user role to the gateway credential roles array.
 *
 * @param {string | undefined} userRole - Role from users.json.
 * @returns {string[]} Gateway roles for the authenticated connection.
 */
function buildConnectionRolesFromUserRole(userRole) {
  if (userRole === "admin") {
    return ["admin"];
  }
  return ["customer"];
}

/**
 * Removes expired tickets from the in-memory store.
 *
 * @returns {void}
 * @sideEffects Deletes stale ticket entries.
 */
function purgeExpiredConnectionTickets() {
  const now = Date.now();
  for (const [ticketValue, ticketRecord] of connectionTicketsByValue.entries()) {
    if (ticketRecord.expiresAt <= now) {
      connectionTicketsByValue.delete(ticketValue);
    }
  }
}

/**
 * @param {number | undefined} ttlMs - Requested ticket lifetime in milliseconds.
 * @returns {number} ttlMs when it is a positive finite number, else CONNECTION_TICKET_TTL_MS.
 */
function resolveTicketLifetime(ttlMs) {
  return Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : CONNECTION_TICKET_TTL_MS;
}

/**
 * Issues a one-time connection ticket for an authenticated user.
 *
 * @param {{ userId: string, roles: string[], tokenIssuedAt?: number, ttlMs?: number }} ticketInput - User identity,
 *   gateway roles, the Bearer token's issued-at when known, and an optional lifetime. A missing,
 *   non-finite, or non-positive ttlMs falls back to CONNECTION_TICKET_TTL_MS.
 * @returns {string} Opaque ticket value for WebSocket upgrade.
 * @sideEffects Stores the ticket until consumed or expired.
 */
function issueConnectionTicket({ userId, roles, tokenIssuedAt, ttlMs }) {
  purgeExpiredConnectionTickets();

  const ticketValue = `connection-${generateIdentifier("ticket")}-${randomBytes(16).toString("hex")}`;
  /** @type {{ userId: string, roles: string[], expiresAt: number, tokenIssuedAt?: number }} */
  const ticketRecord = {
    userId,
    roles,
    expiresAt: Date.now() + resolveTicketLifetime(ttlMs),
  };
  if (Number.isFinite(tokenIssuedAt)) {
    ticketRecord.tokenIssuedAt = tokenIssuedAt;
  }
  connectionTicketsByValue.set(ticketValue, ticketRecord);

  return ticketValue;
}

/**
 * Validates and consumes a connection ticket, returning the gateway credential.
 *
 * @param {string | null | undefined} ticketValue - Ticket from the WebSocket upgrade URL.
 * @returns {{ userId: string, roles: string[], tokenIssuedAt?: number } | null} Credential object, or null when invalid. tokenIssuedAt is present only when the ticket was stamped with a finite issued-at.
 * @sideEffects Deletes the ticket on successful consumption.
 */
function consumeConnectionTicket(ticketValue) {
  if (!ticketValue || typeof ticketValue !== "string") {
    return null;
  }

  purgeExpiredConnectionTickets();

  const ticketRecord = connectionTicketsByValue.get(ticketValue);
  if (!ticketRecord) {
    return null;
  }

  connectionTicketsByValue.delete(ticketValue);

  if (ticketRecord.expiresAt <= Date.now()) {
    return null;
  }

  /** @type {{ userId: string, roles: string[], tokenIssuedAt?: number }} */
  const credential = {
    userId: ticketRecord.userId,
    roles: ticketRecord.roles,
  };
  if (Number.isFinite(ticketRecord.tokenIssuedAt)) {
    credential.tokenIssuedAt = ticketRecord.tokenIssuedAt;
  }
  return credential;
}

/**
 * Issues a connection ticket for the user behind a Bearer token.
 *
 * @param {{ jsonStore: { readJsonFile: Function, readJsonFileWithDefault: Function }, authorization: string | undefined, requireAdmin?: boolean, ttlMs?: number }} ticketRequest
 *   - Store, raw Authorization value, whether only admins may get a ticket, and an optional lifetime.
 * @returns {Promise<{ ok: true, result: { ticket: string, user: object } } | { ok: false, code: string }>}
 *   The ticket and its user, or UNAUTHORIZED_CODE (missing, malformed, or revoked token),
 *   USER_NOT_FOUND_CODE, or ADMIN_REQUIRED_CODE.
 * @sideEffects Stores the issued ticket until consumed or expired.
 */
async function issueTicketForUser({ jsonStore, authorization, requireAdmin = false, ttlMs }) {
  const sessionRevocations = await jsonStore.readJsonFileWithDefault("sessionRevocations.json", []);
  const userId = resolveAuthenticatedUserId(authorization, sessionRevocations);
  if (!userId) {
    return { ok: false, code: UNAUTHORIZED_CODE };
  }

  const user = await findUserById(jsonStore, userId);
  if (!user) {
    return { ok: false, code: USER_NOT_FOUND_CODE };
  }
  if (requireAdmin && !isAdminUser(user)) {
    return { ok: false, code: ADMIN_REQUIRED_CODE };
  }

  const ticket = issueConnectionTicket({
    userId: user.id,
    roles: buildConnectionRolesFromUserRole(user.role),
    tokenIssuedAt: extractTokenIssuedAt(authorization),
    ttlMs,
  });
  return { ok: true, result: { ticket, user } };
}

module.exports = {
  CONNECTION_TICKET_TTL_MS,
  buildConnectionRolesFromUserRole,
  issueConnectionTicket,
  issueTicketForUser,
  consumeConnectionTicket,
};
