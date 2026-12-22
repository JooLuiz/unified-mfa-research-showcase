/**
 * Shared contracts and event names for the session stream.
 * Role: Centralizes topic and event names across shells.
 * Not in this file: Paths (packages/server-events/src/eventEndpoints.js), the live connection, or
 *   shell state. Both live behind the injected transport.
 * Key dependencies: None.
 * See also: src/createSessionSession.js, src/sessionRevocationCommands.js.
 */

const SESSION_TOPIC = "session";
const SESSION_WATCHING_EVENT = "watching";
const SESSION_REVOKED_EVENT = "revoked";
const SESSION_REVOKED_EVENT_NAME = "session.revoked";
const SESSION_LOGGED_OUT_EVENT = "logged-out";
const SESSION_ENDED_EVENT = "ended";

export {
  SESSION_TOPIC,
  SESSION_WATCHING_EVENT,
  SESSION_REVOKED_EVENT,
  SESSION_REVOKED_EVENT_NAME,
  SESSION_LOGGED_OUT_EVENT,
  SESSION_ENDED_EVENT,
};
