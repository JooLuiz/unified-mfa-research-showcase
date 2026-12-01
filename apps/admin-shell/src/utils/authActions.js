import { publishAuthSessionChanged, shellTransport } from "../events/eventBus";
import {
  readStoredAuthRecord,
  storePostLoginRedirect,
  takePostLoginRedirect,
  writeStoredAuthRecord,
} from "../notifications/sessionState";
import {
  requestCurrentUser,
  startSessionStream,
  stopSessionStream,
} from "@shared/session-events";

function readStoredAuth(appState) {
  const storedAuth = readStoredAuthRecord();
  appState.authToken = storedAuth?.token || null;
  appState.currentUser = storedAuth?.user || null;
  if (appState.authToken) {
    startSessionStream(shellTransport);
  }
}

function persistAuth(appState) {
  writeStoredAuthRecord(appState.authToken, appState.currentUser);
}

function setAuthSession(appState, sessionPayload) {
  appState.authToken = sessionPayload.token || null;
  appState.currentUser = sessionPayload.user || null;
  persistAuth(appState);
  if (appState.authToken) {
    startSessionStream(shellTransport);
  } else {
    stopSessionStream();
  }
  publishAuthSessionChanged();
}

function clearAuthSession(appState) {
  appState.authToken = null;
  appState.currentUser = null;
  stopSessionStream();
  persistAuth(appState);
  publishAuthSessionChanged();
}

function isAuthenticated(appState) {
  return Boolean(appState.authToken && appState.currentUser);
}

function isAdminAuthenticated(appState) {
  return isAuthenticated(appState) && appState.currentUser?.role === "admin";
}

function isAdminRoute(pathName) {
  return pathName !== "/login";
}

function rememberPostLoginRedirect(redirectPath) {
  storePostLoginRedirect(redirectPath);
}

function consumePostLoginRedirect() {
  return takePostLoginRedirect();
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

export {
  readStoredAuth,
  setAuthSession,
  clearAuthSession,
  isAuthenticated,
  isAdminAuthenticated,
  isAdminRoute,
  rememberPostLoginRedirect,
  consumePostLoginRedirect,
  refreshCurrentUserFromApi,
};
