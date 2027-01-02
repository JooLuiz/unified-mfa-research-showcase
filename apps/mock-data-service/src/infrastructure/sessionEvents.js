/**
 * Pushes session revocation notices to open gateway connections.
 * Role: Broadcasts session/revoked after sign-out-everywhere, and replies with that same
 *   event to a client that announces session/watching after its token is already revoked.
 *   Also relays a plain logout: session/logged-out from one tab becomes session/ended for every
 *   other connection that announced the same token (same user and token issued-at), so the
 *   other tabs that share that browser's auth record sign out too.
 * Not in this file: The revocation write (src/domain/sessionRevocation.js) or the client
 *   announce (packages/session-events/src/createSessionSession.js).
 * Key dependencies: @event-mesh/core/gateway; sessionRevocations.json via jsonStore.
 * See also: src/routes/sessionRoutes.js.
 *   On main this concern is served over Server-Sent Events; this branch publishes through the
 *   gateway. The live sign-out stays an untargeted broadcast. A reconnect assigns a new client
 *   id, so the catch-up reply is addressed to sourceClientId from the watching announce.
 */

const { getRevokedAtForUser, isTokenRevoked } = require("../domain/sessionRevocation");

const SESSION_TOPIC = "session";
const SESSION_REVOKED_EVENT = "revoked";
const SESSION_WATCHING_EVENT = "watching";
const SESSION_LOGGED_OUT_EVENT = "logged-out";
const SESSION_ENDED_EVENT = "ended";

/**
 * Builds the key that groups connections holding the same token.
 *
 * @param {{ userId?: string, tokenIssuedAt?: number } | undefined} credential - Connection credential.
 * @returns {string | null} `userId:tokenIssuedAt`, or null for a guest connection.
 */
function toTokenKey(credential) {
  if (!credential?.userId) {
    return null;
  }
  const issuedAt = Number.isFinite(credential.tokenIssuedAt) ? credential.tokenIssuedAt : "";
  return `${credential.userId}:${issuedAt}`;
}

/**
 * Creates the session-revocation publisher used after a sign-out-everywhere write.
 *
 * @returns {{ registerWithGateway: (jsonStore: { readJsonFileWithDefault: (fileName: string, defaultValue: unknown) => Promise<unknown> }) => Promise<void>, broadcastSessionRevoked: (userId: string) => void, forgetClient: (clientId: string) => void }} Gateway-backed publisher.
 */
function createSessionEventStream() {
  /** @type {{ publish: (input: object) => void, subscribe: (topic: string, event: string, callback: (message: object) => void) => void } | null} */
  let gateway = null;
  /** @type {Map<string, Set<string>>} */
  const clientIdsByTokenKey = new Map();
  /** @type {Map<string, string>} */
  const tokenKeyByClientId = new Map();

  /**
   * Drops a gateway client from the token group it announced.
   *
   * @param {string} clientId - Gateway client id from onClientDisconnect.
   * @returns {void}
   * @sideEffects Removes the id from both indexes.
   */
  function forgetClient(clientId) {
    const tokenKey = tokenKeyByClientId.get(clientId);
    if (!tokenKey) {
      return;
    }
    tokenKeyByClientId.delete(clientId);
    const clientIds = clientIdsByTokenKey.get(tokenKey);
    clientIds?.delete(clientId);
    if (clientIds && clientIds.size === 0) {
      clientIdsByTokenKey.delete(tokenKey);
    }
  }

  /**
   * Records the token group of a client that announced session/watching.
   *
   * @param {{ credential?: { userId?: string, tokenIssuedAt?: number }, sourceClientId?: string }} incomingMessage - Watching announce.
   * @returns {void}
   * @sideEffects Moves the client to its new group when it announces a different token.
   */
  function rememberClient(incomingMessage) {
    const tokenKey = toTokenKey(incomingMessage.credential);
    const clientId = incomingMessage.sourceClientId;
    if (!tokenKey || !clientId) {
      return;
    }
    forgetClient(clientId);
    const clientIds = clientIdsByTokenKey.get(tokenKey) || new Set();
    clientIds.add(clientId);
    clientIdsByTokenKey.set(tokenKey, clientIds);
    tokenKeyByClientId.set(clientId, tokenKey);
  }

  /**
   * Sends session/ended to every other connection holding the logged-out token.
   *
   * @param {{ credential?: { userId?: string, tokenIssuedAt?: number }, sourceClientId?: string }} incomingMessage - session/logged-out message.
   * @returns {void}
   * @sideEffects One targeted gateway.publish per other client in the group.
   */
  function endSessionForToken(incomingMessage) {
    const tokenKey = toTokenKey(incomingMessage.credential);
    const clientIds = tokenKey ? clientIdsByTokenKey.get(tokenKey) : null;
    if (!gateway || !clientIds) {
      return;
    }
    for (const clientId of clientIds) {
      if (clientId === incomingMessage.sourceClientId) {
        continue;
      }
      gateway.publish({
        topic: SESSION_TOPIC,
        event: SESSION_ENDED_EVENT,
        payload: { userId: incomingMessage.credential.userId },
        targetClientId: clientId,
      });
    }
  }

  /**
   * Resolves the gateway singleton and subscribes to session/watching and session/logged-out.
   *
   * @param {{ readJsonFileWithDefault: (fileName: string, defaultValue: unknown) => Promise<unknown> }} jsonStore - JSON file store bound to the data directory.
   * @returns {Promise<void>}
   * @sideEffects Caches @event-mesh/core/gateway and registers both subscribers. Call after gateway.start().
   */
  async function registerWithGateway(jsonStore) {
    const gatewayModule = await import("@event-mesh/core/gateway");
    gateway = gatewayModule.default;

    gateway.subscribe(SESSION_TOPIC, SESSION_WATCHING_EVENT, (incomingMessage) => {
      rememberClient(incomingMessage);
      void replyIfConnectionRevoked(jsonStore, incomingMessage);
    });
    gateway.subscribe(SESSION_TOPIC, SESSION_LOGGED_OUT_EVENT, (incomingMessage) => {
      endSessionForToken(incomingMessage);
    });
  }

  /**
   * Publishes session/revoked to the announcing client when that connection's token is revoked.
   *
   * @param {{ readJsonFileWithDefault: (fileName: string, defaultValue: unknown) => Promise<unknown> }} jsonStore - Store that reads sessionRevocations.json.
   * @param {{ credential?: { userId?: string, tokenIssuedAt?: number }, sourceClientId?: string }} incomingMessage - session/watching message from the gateway.
   * @returns {Promise<void>}
   * @sideEffects Sends one targeted gateway.publish when isTokenRevoked is true. Does nothing otherwise.
   */
  async function replyIfConnectionRevoked(jsonStore, incomingMessage) {
    const userId = incomingMessage.credential?.userId;
    const clientId = incomingMessage.sourceClientId;
    const tokenIssuedAt = incomingMessage.credential?.tokenIssuedAt;
    if (!gateway || !userId || !clientId || !Number.isFinite(tokenIssuedAt)) {
      return;
    }

    const sessionRevocations = await jsonStore.readJsonFileWithDefault("sessionRevocations.json", []);
    const revokedAt = getRevokedAtForUser(sessionRevocations, userId);
    if (!isTokenRevoked(tokenIssuedAt, revokedAt)) {
      return;
    }

    gateway.publish({
      topic: SESSION_TOPIC,
      event: SESSION_REVOKED_EVENT,
      payload: { userId },
      targetClientId: clientId,
    });
  }

  /**
   * Publishes session/revoked to every open gateway socket.
   *
   * @param {string} userId - User whose sessions were just revoked.
   * @returns {void}
   * @sideEffects Sends one gateway.publish with no targetClientId.
   */
  function broadcastSessionRevoked(userId) {
    if (!gateway || !userId) {
      return;
    }

    gateway.publish({
      topic: SESSION_TOPIC,
      event: SESSION_REVOKED_EVENT,
      payload: { userId },
    });
  }

  return { registerWithGateway, broadcastSessionRevoked, forgetClient };
}

module.exports = { createSessionEventStream };
