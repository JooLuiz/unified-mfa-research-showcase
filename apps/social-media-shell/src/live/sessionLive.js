/**
 * Live session watcher for the shell.
 * Role: Keeps one SSE stream on the private `session` channel while logged in and turns a
 *   `session.revoked` frame (or a refused reconnect) into `auth:session-revoked`, which ends the
 *   session with a "Session ended" toast.
 * Not in this file: The sign-out-everywhere request (src/commands/sessionCommands.js) or the
 *   logout itself (`auth:logout-request` in src/main.js).
 * Key dependencies: Mock data service GET /api/events?channels=session&token=... and GET /api/users/me.
 */

import { MOCK_API_BASE_URL } from "../utils/constants";
import { notify } from "../notifications/notificationBus";

const SESSION_REVOKED_EVENT = "auth:session-revoked";

let eventSource = null;
let connectedToken = null;
let started = false;

function dispatchSessionRevoked() {
  window.dispatchEvent(new CustomEvent(SESSION_REVOKED_EVENT));
}

/**
 * Closes the session stream. Used on logout and before this tab signs out everywhere.
 */
function stopSessionLive() {
  eventSource?.close();
  eventSource = null;
  connectedToken = null;
}

/**
 * Asks the API whether the token's session was revoked (e.g. by a sign out everywhere).
 * A normal logout does not revoke the token, so this tells the two apart.
 *
 * @param {string} token - Token to check.
 * @returns {Promise<boolean>} True only on 401 { code: "session_revoked" }; false otherwise or on a network error.
 */
async function isSessionRevoked(token) {
  try {
    const response = await fetch(`${MOCK_API_BASE_URL}/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = response.status === 401 ? await response.json().catch(() => null) : null;
    return body?.code === "session_revoked";
  } catch (error) {
    console.warn("isSessionRevoked - error", error);
    return false;
  }
}

function openEvents(token) {
  connectedToken = token;
  const source = new EventSource(
    `${MOCK_API_BASE_URL}/events?channels=session&token=${encodeURIComponent(token)}`,
  );
  eventSource = source;
  source.addEventListener("session.revoked", () => {
    stopSessionLive();
    dispatchSessionRevoked();
  });
  source.addEventListener("error", () => {
    // CLOSED means the server refused the reconnect (e.g. 401); CONNECTING is a normal retry.
    if (source === eventSource && source.readyState === EventSource.CLOSED) {
      stopSessionLive();
      void isSessionRevoked(token).then((revoked) => revoked && dispatchSessionRevoked());
    }
  });
}

/**
 * Opens, keeps or closes the session stream to match the current token.
 *
 * @param {{ authToken: string | null }} appState - Shell state.
 */
function syncSessionLive(appState) {
  if (connectedToken === appState.authToken && (eventSource || !appState.authToken)) {
    return;
  }
  stopSessionLive();
  if (appState.authToken) {
    openEvents(appState.authToken);
  }
}

/**
 * Registers the `auth:session-revoked` handler once: toast, then the shell's normal logout.
 *
 * @param {{ authToken: string | null }} appState - Shell state.
 */
function startSessionLive(appState) {
  if (started) {
    return;
  }
  started = true;
  window.addEventListener(SESSION_REVOKED_EVENT, () => {
    if (!appState.authToken) {
      return;
    }
    stopSessionLive();
    notify({
      type: "info",
      title: "Session ended",
      message: "You were signed out on all devices. Please log in again.",
    });
    window.dispatchEvent(new CustomEvent("auth:logout-request"));
  });
}

export { startSessionLive, syncSessionLive, stopSessionLive, isSessionRevoked };
