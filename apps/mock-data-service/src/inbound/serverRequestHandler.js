/**
 * Answers browser request commands over the gateway.
 * Role: Subscribes once per request row, checks the connection's audience and revocation, runs the
 *   domain use case, and replies to the sending tab only.
 * Not in this file: Which requests exist or how each result is shaped (src/inbound/serverRequestTable.js).
 * Key dependencies: @event-mesh/core/gateway; src/domain/sessionRevocation.js.
 * See also: packages/server-events/src/openEventConnection.js (routes each reply by requestId).
 *   Mesh-only. On main the browser sends these as HTTP requests to src/routes/.
 *   A ticketed connection keeps its credential after "sign out everywhere", so user rows re-check
 *   revocation on every request, as the HTTP routes re-check the token.
 */

const { getRevokedAtForUser, isTokenRevoked } = require("../domain/sessionRevocation");
const { USER_AUDIENCE } = require("./gatewayPermissions");
const { SERVER_REQUESTS, SERVER_REQUEST_TOPIC } = require("./serverRequestTable");

const FORBIDDEN_DOMAIN_CODES = new Set(["forbidden", "admin-required", "notification-forbidden"]);

/**
 * Maps a domain failure code to the code the HTTP reader produced for the same failure.
 *
 * @param {"resource" | "write" | "login"} failure
 * @param {string | undefined} code
 * @returns {string}
 */
function toReplyCode(failure, code) {
  if (code === "unauthorized") {
    return "unauthorized";
  }
  if (failure === "login") {
    return code === "invalid-credentials" ? code : "request-failed";
  }
  if (failure === "resource") {
    if (FORBIDDEN_DOMAIN_CODES.has(code)) {
      return "forbidden";
    }
    if (typeof code === "string" && code.endsWith("not-found")) {
      return "not-found";
    }
  }
  return "request-failed";
}

/**
 * @param {object} jsonStore
 * @param {{ userId: string, tokenIssuedAt?: number }} credential
 * @returns {Promise<boolean>}
 */
async function isCredentialRevoked(jsonStore, credential) {
  const sessionRevocations = await jsonStore.readJsonFileWithDefault("sessionRevocations.json", []);
  return isTokenRevoked(credential.tokenIssuedAt, getRevokedAtForUser(sessionRevocations, credential.userId));
}

/**
 * @returns {Promise<{ ok: true, result: object } | { ok: false, code: string }>}
 */
async function runRequest(jsonStore, streams, entry, incomingMessage) {
  const credential = incomingMessage.credential;
  const ticketedUserId = credential?.kind === "guest" ? null : credential?.userId || null;
  const isRevoked = ticketedUserId ? await isCredentialRevoked(jsonStore, credential) : false;
  const userId = isRevoked ? null : ticketedUserId;
  if (entry.audience === USER_AUDIENCE && !userId) {
    return { ok: false, code: "unauthorized" };
  }
  return entry.run({
    jsonStore,
    credential: isRevoked ? null : credential,
    userId,
    payload: incomingMessage.payload || {},
    streams,
  });
}

/**
 * Registers one gateway subscription per request row.
 *
 * @param {object} jsonStore - JSON file store.
 * @param {{ admin: object, communityPosts: object, notificationInbox: object, session: object }} streams
 *   - Publishers the write use cases notify.
 * @returns {Promise<void>}
 * @sideEffects Subscribes to the gateway and replies to each request's sender.
 */
async function registerServerRequestHandler(jsonStore, streams) {
  const gatewayModule = await import("@event-mesh/core/gateway");
  const gateway = gatewayModule.default;

  Object.entries(SERVER_REQUESTS).forEach(([requestKey, entry]) => {
    gateway.subscribe(SERVER_REQUEST_TOPIC, requestKey, async (incomingMessage) => {
      const requestId = typeof incomingMessage.payload?.requestId === "string"
        ? incomingMessage.payload.requestId
        : null;
      let outcome;
      try {
        outcome = await runRequest(jsonStore, streams, entry, incomingMessage);
      } catch (error) {
        console.error(`server-request ${requestKey} - error`);
        console.error(error);
        outcome = { ok: false, code: "request-failed" };
      }
      gateway.reply(incomingMessage, {
        topic: SERVER_REQUEST_TOPIC,
        event: `${requestKey}:${outcome.ok ? "accepted" : "rejected"}`,
        payload: outcome.ok
          ? { requestId, ...entry.toReply(outcome.result) }
          : { requestId, code: toReplyCode(entry.failure, outcome.code) },
      });
    });
  });
}

module.exports = { registerServerRequestHandler };
