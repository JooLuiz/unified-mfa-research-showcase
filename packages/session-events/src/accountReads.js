/**
 * Sign-in and current-user reads on an injected transport.
 * Role: Requests a login and the signed-in user and resolves the transport outcome
 *   ({ ok, session: { token, user } }, { ok, user }, or { ok: false, code }).
 * Not in this file: Which channel carries the request (@shared/server-events), token storage, or
 *   the session revocation stream (src/sessionEventsClient.js).
 * Key dependencies: A transport with request().
 * See also: packages/server-events/src/accountEndpoints.js.
 */

/**
 * @param {{ request: Function }} transport
 * @param {{ username: string, password: string }} credentials
 * @returns {Promise<{ ok: true, session: { token: string, user: object } } | { ok: false, code: string }>} code is "invalid-credentials" for a wrong username or password.
 */
function requestLogin(transport, { username, password }) {
  return transport.request({ topic: "auth", event: "login", payload: { username, password } });
}

/**
 * @param {{ request: Function }} transport - Transport that sends the signed-in token.
 * @returns {Promise<{ ok: true, user: object } | { ok: false, code: string }>} code is "unauthorized" for a missing or revoked token.
 */
function requestCurrentUser(transport) {
  return transport.request({ topic: "account", event: "me", payload: {} });
}

export { requestCurrentUser, requestLogin };
