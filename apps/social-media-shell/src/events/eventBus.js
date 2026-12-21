/**
 * Publishes and subscribes to social shell and header events.
 * Role: Carries shared shell contracts and remote catalog, community, and account intents on the
 *   shell's in-memory page bus (remotes reach it through the `transport` mount prop), and exposes the
 *   shell's publish and subscribe helpers.
 * Not in this file: Route rendering, auth storage, or notification toasts.
 * Key dependencies: @shared/shell-events; @shared/catalog-events; @shared/community-events;
 *   @shared/account-events;
 *   @shared/server-events page bus and page contracts.
 * See also: src/main.js; src/utils/mountActions.js.
 */

import { createAccountEvents } from "@shared/account-events";
import { createCatalogEvents } from "@shared/catalog-events";
import { createCommunityEvents } from "@shared/community-events";
import { NOTIFICATION_RAISED_EVENT, NOTIFICATION_TOPIC } from "@shared/notifications";
import {
  composeShellEvents,
  createPageEvents,
  createServerEvents,
  isPageContract,
} from "@shared/server-events";
import {
  AUTH_LOGOUT_REQUESTED_EVENT,
  AUTH_SESSION_CHANGED_EVENT,
  AUTH_TOPIC,
  NAVIGATION_TOPIC,
  RENDER_REQUESTED_EVENT,
  createShellEvents,
} from "@shared/shell-events";
import { MOCK_API_BASE_URL } from "../utils/constants";
import { createSocialEndpoints } from "./eventEndpoints";

const HOST_NAVIGATE_EVENT = "host:navigate";
const HOST_LOGOUT_EVENT = "host:logout";

const LOCAL_CONTRACTS = new Set([
  `${AUTH_TOPIC}.${AUTH_SESSION_CHANGED_EVENT}`,
  `${AUTH_TOPIC}.${AUTH_LOGOUT_REQUESTED_EVENT}`,
  `${NAVIGATION_TOPIC}.${RENDER_REQUESTED_EVENT}`,
  `${NOTIFICATION_TOPIC}.${NOTIFICATION_RAISED_EVENT}`,
]);

/**
 * Tells whether a contract travels on the shell's in-memory page bus.
 *
 * @param {string} topic - Contract topic.
 * @param {string} event - Contract event.
 * @returns {boolean} True for a shell signal or a remote intent; false for a server-only contract.
 */
function isLocalContract(topic, event) {
  return LOCAL_CONTRACTS.has(`${topic}.${event}`) || isPageContract(topic, event);
}

// One bus per shell, shared by every transport createShellTransport builds, so helpers created at
// startup still hear remotes after installShellTransport swaps the binding.
const pageBus = createPageEvents();

let readAuthToken = () => "";

/**
 * Points the shell adapter at the live session token.
 *
 * @param {() => string | null | undefined} readToken - Reads the current bearer token.
 * @returns {void}
 */
function bindShellTransport(readToken) {
  readAuthToken = readToken;
}

/**
 * Builds the social event interface.
 *
 * @param {{ getAuthToken: () => string }} transportInput - Bearer token reader.
 * @returns {{ publish: Function, subscribe: Function, request: Function, whenConnected: Function }} In-memory page bus plus HTTP adapter.
 */
function createShellTransport({ getAuthToken }) {
  const serverEvents = createServerEvents({
    getApiBaseUrl: () => MOCK_API_BASE_URL,
    getAuthToken,
    endpoints: createSocialEndpoints(),
  });
  return composeShellEvents({
    browserTransport: pageBus,
    serverEvents,
    isWindowContract: isLocalContract,
  });
}

let shellTransport = createShellTransport({
  getAuthToken: () => readAuthToken() || "",
});

/**
 * Replaces the shell event interface used by later server reads and commands.
 *
 * @param {import("@shared/server-events").ServerEventTransport} nextTransport - Transport read from the shellTransport binding on the next call.
 * @returns {void}
 * @sideEffects Assigns the shellTransport binding. Helpers created at startup keep the transport they already captured; they share its page bus.
 */
function installShellTransport(nextTransport) {
  shellTransport = nextTransport;
}

const {
  publishRenderRequested,
  subscribeToRenderRequests,
  publishAuthSessionChanged,
  subscribeToAuthSessionChanges,
  publishLogoutRequested,
  subscribeToLogoutRequests,
} = createShellEvents(shellTransport);

const { ensureCatalogIntentListeners, resetCatalogIntentListeners } =
  createCatalogEvents(shellTransport);
const { ensureCommunityIntentListeners, resetCommunityIntentListeners } =
  createCommunityEvents(shellTransport);
const { ensureAccountIntentListeners, resetAccountIntentListeners } =
  createAccountEvents(shellTransport);

/**
 * Listens for header navigation and logout events on a mounted header element.
 *
 * @param {EventTarget} headerElement - Header custom element.
 * @param {{ onNavigate: (event: Event) => void, onLogout: () => void }} handlers - Header outcomes.
 * @returns {() => void} Removes both header listeners.
 * @sideEffects Registers element event listeners.
 */
function subscribeToHeaderEvents(headerElement, handlers) {
  const handleNavigate = (event) => {
    handlers.onNavigate(event);
  };
  const handleLogout = () => {
    handlers.onLogout();
  };

  headerElement.addEventListener(HOST_NAVIGATE_EVENT, handleNavigate);
  headerElement.addEventListener(HOST_LOGOUT_EVENT, handleLogout);

  return function unsubscribeFromHeaderEvents() {
    headerElement.removeEventListener(HOST_NAVIGATE_EVENT, handleNavigate);
    headerElement.removeEventListener(HOST_LOGOUT_EVENT, handleLogout);
  };
}

/**
 * Returns the session connection steps used by the shell's auth session lifecycle.
 * The page bus and server requests need no connection, so each step does nothing here.
 *
 * @param {{ getConnectionTicket?: () => Promise<string> }} [_options] - Ticket source, unused here.
 * @returns {{ connectGuest: () => void, connectAuthenticated: () => void, disconnect: () => void }}
 *   Session channel for createAuthSessionLifecycle.
 */
function createShellSessionChannel(_options = {}) {
  return {
    connectGuest() {},
    connectAuthenticated() {},
    disconnect() {},
  };
}

export {
  createShellSessionChannel,
  bindShellTransport,
  createShellTransport,
  ensureAccountIntentListeners,
  installShellTransport,
  ensureCatalogIntentListeners,
  ensureCommunityIntentListeners,
  publishAuthSessionChanged,
  publishLogoutRequested,
  publishRenderRequested,
  resetAccountIntentListeners,
  resetCatalogIntentListeners,
  resetCommunityIntentListeners,
  shellTransport,
  subscribeToAuthSessionChanges,
  subscribeToHeaderEvents,
  subscribeToLogoutRequests,
  subscribeToRenderRequests,
};
