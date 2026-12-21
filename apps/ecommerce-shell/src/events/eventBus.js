/**
 * Publishes and subscribes to ecommerce shell, cart, and header events.
 * Role: Carries shared shell, catalog, checkout, and account contracts on the shell's in-memory page bus
 *   (remotes reach it through the `transport` mount prop) and exposes the shell's publish and subscribe helpers.
 * Not in this file: Route rendering, cart item mutation, auth storage, or notification toasts.
 * Key dependencies: @shared/shell-events; @shared/catalog-events; @shared/checkout-events;
 *   @shared/account-events; @shared/server-events page bus and page contracts.
 * See also: src/main.js; src/utils/cartActions.js; src/utils/mountActions.js.
 */

import { createAccountEvents } from "@shared/account-events";
import {
  CART_CHANGED_EVENT,
  CART_ITEM_ADD_REQUESTED_EVENT,
  CART_TOPIC,
  createCatalogEvents,
} from "@shared/catalog-events";
import { createCheckoutEvents } from "@shared/checkout-events";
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
import { getOrCreateGuestStockSessionId } from "@shared/stock-events";
import { MOCK_API_BASE_URL } from "../utils/constants";
import { createEcommerceEndpoints } from "./eventEndpoints";

const HOST_NAVIGATE_EVENT = "host:navigate";
const HOST_LOGOUT_EVENT = "host:logout";

const LOCAL_CONTRACTS = new Set([
  `${AUTH_TOPIC}.${AUTH_SESSION_CHANGED_EVENT}`,
  `${AUTH_TOPIC}.${AUTH_LOGOUT_REQUESTED_EVENT}`,
  `${NAVIGATION_TOPIC}.${RENDER_REQUESTED_EVENT}`,
  `${CART_TOPIC}.${CART_ITEM_ADD_REQUESTED_EVENT}`,
  `${CART_TOPIC}.${CART_CHANGED_EVENT}`,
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
 * Builds the ecommerce event interface.
 *
 * @param {{ getAuthToken: () => string }} transportInput - Bearer token reader.
 * @returns {import("@shared/server-events").ServerEventTransport} In-memory page bus plus HTTP adapter.
 */
function createShellTransport({ getAuthToken }) {
  const serverEvents = createServerEvents({
    getApiBaseUrl: () => MOCK_API_BASE_URL,
    getAuthToken,
    getStockSessionId: () => getOrCreateGuestStockSessionId(),
    endpoints: createEcommerceEndpoints(),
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
 * Replaces the shell event interface used by later stock calls.
 *
 * @param {import("@shared/server-events").ServerEventTransport} nextTransport - Transport read from the shellTransport binding on the next call.
 * @returns {void}
 * @sideEffects Assigns the shellTransport binding. Helpers and the notification adapter created at startup keep the transport they already captured; they share its page bus.
 */
function installShellTransport(nextTransport) {
  shellTransport = nextTransport;
}

const shellEvents = createShellEvents(shellTransport);
const catalogEvents = createCatalogEvents(shellTransport);

/**
 * Subscribes to add-to-cart requests and keeps the `{ detail }` listener shape.
 *
 * @param {(event: { detail: object }) => void} listener - Callback that receives the event detail.
 * @returns {() => void} Removes the subscription.
 * @sideEffects Subscribes on the page bus through the catalog package.
 */
function subscribeToCartItemAddRequests(listener) {
  return catalogEvents.subscribeToCartItemAddRequests((payload) => {
    listener({ detail: payload });
  });
}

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

const {
  publishRenderRequested,
  subscribeToRenderRequests,
  publishAuthSessionChanged,
  subscribeToAuthSessionChanges,
  publishLogoutRequested,
  subscribeToLogoutRequests,
} = shellEvents;

const {
  publishCartItemAddRequested,
  publishCartChanged,
  subscribeToCartChanges,
  ensureCatalogIntentListeners,
  resetCatalogIntentListeners,
} = catalogEvents;

const { ensureCheckoutIntentListeners, resetCheckoutIntentListeners } =
  createCheckoutEvents(shellTransport);
const { ensureAccountIntentListeners, resetAccountIntentListeners } =
  createAccountEvents(shellTransport);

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
  ensureAccountIntentListeners,
  ensureCatalogIntentListeners,
  ensureCheckoutIntentListeners,
  installShellTransport,
  publishAuthSessionChanged,
  publishCartChanged,
  publishCartItemAddRequested,
  publishLogoutRequested,
  publishRenderRequested,
  resetAccountIntentListeners,
  resetCatalogIntentListeners,
  resetCheckoutIntentListeners,
  shellTransport,
  createShellTransport,
  subscribeToAuthSessionChanges,
  subscribeToCartChanges,
  subscribeToCartItemAddRequests,
  subscribeToHeaderEvents,
  subscribeToLogoutRequests,
  subscribeToRenderRequests,
};
