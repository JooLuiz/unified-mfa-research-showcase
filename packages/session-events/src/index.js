/**
 * Public barrel for @shared/session-events.
 * Role: Exports the mesh-backed live session controls, revocation listener subscription, and
 *   sign-out commands, and the session-ended subscription.
 * Not in this file: Client internals or shell-specific listeners.
 * Key dependencies: None.
 * See also: src/sessionEventsClient.js, src/sessionRevocationCommands.js.
 */

export {
  SESSION_TOPIC,
  SESSION_REVOKED_EVENT,
} from "./sessionEventsContracts.js";
export {
  startSessionStream as startSessionLiveEvents,
  stopSessionStream as stopSessionLiveEvents,
  subscribeToSessionRevoked,
  subscribeToSessionEnded,
} from "./sessionEventsClient.js";
export { announceLogout, requestSignOutEverywhere } from "./sessionRevocationCommands.js";
export { requestCurrentUser, requestLogin } from "./accountReads.js";
