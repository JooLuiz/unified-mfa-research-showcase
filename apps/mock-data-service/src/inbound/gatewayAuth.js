/**
 * Factory helpers for event-mesh gateway connection and message authorization.
 * Role: Validates mesh tickets at WebSocket upgrade and restricts client publish topics.
 * Not in this file: Ticket issuance, export job handling, or the permission rows
 *   (src/inbound/gatewayPermissions.js).
 * Key dependencies: src/domain/connectionTickets.js consumeConnectionTicket callback.
 * See also: src/server.js.
 *   Mesh-only. On main there is no gateway; src/routes/adminRoutes.js, cartRoutes.js, and
 *   orderStatusRoutes.js consume connection tickets for their SSE streams.
 */

const { credentialReachesAudience, findPublishAudience } = require("./gatewayPermissions");
const { SERVER_REQUESTS, SERVER_REQUEST_TOPIC } = require("./serverRequestTable");

const GUEST_CREDENTIAL = Object.freeze({
  kind: "guest",
  roles: ["guest"],
});

/**
 * Builds the gateway authenticateConnection callback for connection ticket validation.
 *
 * @param {(ticketValue: string) => { userId: string, roles: string[] } | null} consumeConnectionTicket - Ticket consumer from connectionTickets domain.
 * @returns {import("@event-mesh/core/gateway").AuthenticateConnection} Connection authentication callback.
 */
function createAuthenticateConnection(consumeConnectionTicket) {
  return async ({ url }) => {
    const ticketValue = url.searchParams.get("ticket");
    if (!ticketValue) {
      return GUEST_CREDENTIAL;
    }

    return consumeConnectionTicket(ticketValue);
  };
}

/**
 * Builds the gateway authorizeMessage callback for client-originated publishes.
 *
 * @returns {import("@event-mesh/core/gateway").AuthorizeMessage} Message authorization callback.
 */
function createAuthorizeMessage() {
  return ({ credential, message }) => {
    // Every connection may send a request command; the request handler checks the audience and
    // replies with a code, so a refused request settles at once instead of timing out.
    if (message.topic === SERVER_REQUEST_TOPIC) {
      return Object.hasOwn(SERVER_REQUESTS, message.event);
    }
    const audience = findPublishAudience(message.topic, message.event);
    return audience !== null && credentialReachesAudience(credential, audience);
  };
}

module.exports = {
  createAuthenticateConnection,
  createAuthorizeMessage,
};
