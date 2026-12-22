import {
  connectionTickets,
  publishAuthSessionChanged,
  publishPostLoginRedirectChanged,
  shellTransport,
} from "../events/eventBus";
import {
  requestCurrentUser,
  startSessionLiveEvents,
  stopSessionLiveEvents,
} from "@shared/session-events";
import {
  readStoredAuthRecord,
  storePostLoginRedirect,
  takePostLoginRedirect,
  writeStoredAuthRecord,
} from "../notifications/sessionState";

const PROTECTED_ROUTE_PATHS = ["/checkout", "/account"];
const ORDER_DETAILS_ROUTE_PREFIX = "/order-details/";

function isOrderDetailsRoute(pathName) {
  if (!pathName.startsWith(ORDER_DETAILS_ROUTE_PREFIX)) {
    return false;
  }
  const orderIdSegment = pathName.slice(ORDER_DETAILS_ROUTE_PREFIX.length);
  return Boolean(orderIdSegment) && !orderIdSegment.includes("/");
}

// The session revocation watch starts from the lifecycle's startLiveEvents once the ticketed
// connection is open. Starting it here would use the mesh client before the lifecycle configures
// it, and a stored session now opens from a guest connection first.
function readStoredAuth(appState) {
  const storedAuth = readStoredAuthRecord();
  appState.authToken = storedAuth?.token || null;
  appState.currentUser = storedAuth?.user || null;
}

function persistAuth(appState) {
  writeStoredAuthRecord(appState.authToken, appState.currentUser);
}

function setAuthSession(appState, sessionPayload) {
  appState.authToken = sessionPayload.token || null;
  appState.currentUser = sessionPayload.user || null;
  persistAuth(appState);
  if (appState.authToken) {
    startSessionLiveEvents(shellTransport);
  } else {
    stopSessionLiveEvents();
  }
  publishAuthSessionChanged();
}

function clearAuthSession(appState) {
  appState.authToken = null;
  appState.currentUser = null;
  persistAuth(appState);
  publishAuthSessionChanged();
}

function isAuthenticated(appState) {
  return Boolean(appState.authToken && appState.currentUser);
}

function isProtectedRoute(pathName) {
  return PROTECTED_ROUTE_PATHS.includes(pathName) || isOrderDetailsRoute(pathName);
}

/**
 * Remembers where to navigate after a successful login.
 *
 * @param {string} redirectPath - Relative path including optional query string.
 * @returns {void}
 * @sideEffects Stores the path in memory immediately; defers navigation.post-login-redirect-changed publish.
 */
function rememberPostLoginRedirect(redirectPath) {
  if (!redirectPath) {
    return;
  }
  storePostLoginRedirect(redirectPath);
  queueMicrotask(() => {
    publishPostLoginRedirectChanged(redirectPath);
  });
}

/**
 * Reads and clears the remembered post-login redirect path.
 *
 * @returns {string | null | undefined} Cached redirect path when present.
 * @sideEffects Clears the in-memory path immediately; defers navigation.post-login-redirect-changed publish with null.
 */
function consumePostLoginRedirect() {
  const redirectPath = takePostLoginRedirect();
  queueMicrotask(() => {
    publishPostLoginRedirectChanged(null);
  });
  return redirectPath;
}

async function refreshCurrentUserFromApi(appState) {
  if (!appState.authToken) {
    return;
  }
  const outcome = await requestCurrentUser(shellTransport);
  if (outcome.ok) {
    appState.currentUser = outcome.user;
    persistAuth(appState);
    publishAuthSessionChanged();
    return;
  }
  if (outcome.code === "network-error") {
    console.warn("refreshCurrentUserFromApi - error");
    console.warn(outcome);
    return;
  }
  clearAuthSession(appState);
}

/**
 * Session lifecycle hooks that tie the signed-in state to a ticketed gateway connection.
 * A tab counts as signed in for the lifecycle only when it holds a token and can open (or has
 * open) a ticketed connection. A stored token without a ticket boots as a guest and exchanges the
 * token for a ticket over that guest connection, then syncs into the signed-in connection.
 *
 * @param {{ authToken: string | null }} appState - Shell state holding the stored token.
 * @param {() => { sync: () => void }} getAuthSession - Reads the lifecycle once it exists.
 * @returns {{ isAuthenticated: () => boolean, openStoredSession: () => boolean }}
 *   openStoredSession returns true when it started opening a stored session.
 * @sideEffects Registers the ticket-missing fallback: a reconnect without a ticket reopens the session.
 */
function createTicketedSessionHooks(appState, getAuthSession) {
  connectionTickets.onTicketMissing(() => getAuthSession().sync());
  return {
    isAuthenticated: () => Boolean(appState.authToken) && connectionTickets.canOpenTicketedConnection(),
    openStoredSession() {
      if (!appState.authToken) {
        return false;
      }
      connectionTickets
        .openStoredSession(appState.authToken, (outcome) => {
          if (outcome.ok) {
            getAuthSession().sync();
            return;
          }
          if (outcome.code === "network-error" || outcome.code === "timeout") {
            console.warn("openStoredSession - error");
            console.warn(outcome);
            return;
          }
          clearAuthSession(appState);
        })
        .catch((error) => {
          console.warn("openStoredSession - error");
          console.warn(error);
        });
      return true;
    },
  };
}

export {
  PROTECTED_ROUTE_PATHS,
  readStoredAuth,
  setAuthSession,
  clearAuthSession,
  isAuthenticated,
  isOrderDetailsRoute,
  isProtectedRoute,
  rememberPostLoginRedirect,
  consumePostLoginRedirect,
  refreshCurrentUserFromApi,
  createTicketedSessionHooks,
};
