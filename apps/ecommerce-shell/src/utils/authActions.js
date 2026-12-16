import {
  AUTH_TOKEN_STORAGE_KEY,
  AUTH_USER_STORAGE_KEY,
  POST_LOGIN_REDIRECT_STORAGE_KEY,
  MOCK_API_BASE_URL,
} from "./constants";

const PROTECTED_ROUTE_PATHS = ["/checkout", "/account", "/notifications"];
const ORDER_DETAILS_ROUTE_PREFIX = "/order-details/";

function isOrderDetailsRoute(pathName) {
  if (!pathName.startsWith(ORDER_DETAILS_ROUTE_PREFIX)) {
    return false;
  }
  const orderIdSegment = pathName.slice(ORDER_DETAILS_ROUTE_PREFIX.length);
  return Boolean(orderIdSegment) && !orderIdSegment.includes("/");
}

function readStoredAuth(appState) {
  try {
    const storedToken = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    const storedUserRaw = localStorage.getItem(AUTH_USER_STORAGE_KEY);

    if (!storedToken || !storedUserRaw) {
      appState.authToken = null;
      appState.currentUser = null;
      return;
    }

    const parsedUser = JSON.parse(storedUserRaw);
    appState.authToken = storedToken;
    appState.currentUser = parsedUser;
  } catch (error) {
    console.warn("Unable to parse stored auth", error);
    appState.authToken = null;
    appState.currentUser = null;
  }
}

function persistAuth(appState) {
  if (appState.authToken && appState.currentUser) {
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, appState.authToken);
    localStorage.setItem(
      AUTH_USER_STORAGE_KEY,
      JSON.stringify(appState.currentUser),
    );
    return;
  }

  localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  localStorage.removeItem(AUTH_USER_STORAGE_KEY);
}

function setAuthSession(appState, sessionPayload) {
  appState.authToken = sessionPayload.token || null;
  appState.currentUser = sessionPayload.user || null;
  persistAuth(appState);
  window.dispatchEvent(new CustomEvent("auth:changed"));
}

function clearAuthSession(appState) {
  appState.authToken = null;
  appState.currentUser = null;
  persistAuth(appState);
  localStorage.removeItem(POST_LOGIN_REDIRECT_STORAGE_KEY);
  window.dispatchEvent(new CustomEvent("auth:changed"));
}

function isAuthenticated(appState) {
  return Boolean(appState.authToken && appState.currentUser);
}

function isProtectedRoute(pathName) {
  return PROTECTED_ROUTE_PATHS.includes(pathName) || isOrderDetailsRoute(pathName);
}

function rememberPostLoginRedirect(redirectPath) {
  if (!redirectPath) {
    return;
  }
  localStorage.setItem(POST_LOGIN_REDIRECT_STORAGE_KEY, redirectPath);
}

function consumePostLoginRedirect() {
  const redirectPath = localStorage.getItem(POST_LOGIN_REDIRECT_STORAGE_KEY);
  if (redirectPath) {
    localStorage.removeItem(POST_LOGIN_REDIRECT_STORAGE_KEY);
  }
  return redirectPath;
}

async function refreshCurrentUserFromApi(appState) {
  if (!appState.authToken) {
    return;
  }
  try {
    const response = await fetch(`${MOCK_API_BASE_URL}/users/me`, {
      headers: {
        Authorization: `Bearer ${appState.authToken}`,
      },
    });

    if (!response.ok) {
      const body = response.status === 401 ? await response.json().catch(() => null) : null;
      if (body?.code === "session_revoked") {
        window.dispatchEvent(new CustomEvent("auth:session-revoked"));
        return;
      }
      clearAuthSession(appState);
      return;
    }

    const refreshedUser = await response.json();
    appState.currentUser = refreshedUser;
    persistAuth(appState);
    window.dispatchEvent(new CustomEvent("auth:changed"));
  } catch (error) {
    console.warn("refreshCurrentUserFromApi - error");
    console.warn(error);
  }
}

/**
 * Replaces the cached user and persists it, without announcing an auth change.
 * Used by the account page after GET /users/me, where an auth:changed event would re-render the page.
 *
 * @param {object} appState - Shell state holding the auth session.
 * @param {object} user - Fresh user record.
 * @returns {void}
 */
function replaceCurrentUser(appState, user) {
  appState.currentUser = user;
  persistAuth(appState);
}

export {
  replaceCurrentUser,
  PROTECTED_ROUTE_PATHS,
  readStoredAuth,
  setAuthSession,
  clearAuthSession,
  isAuthenticated,
  isProtectedRoute,
  rememberPostLoginRedirect,
  consumePostLoginRedirect,
  refreshCurrentUserFromApi,
};
