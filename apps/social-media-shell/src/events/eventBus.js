/**
 * Publishes and subscribes to social shell events.
 * Role: Wraps the Event Mesh client and exposes the shell transport.
 * Not in this file: Route rendering or the shell command map (src/events/eventEndpoints.js).
 * Key dependencies: @event-mesh/core/mesh; @shared/server-events; @shared/shell-events; @shared/catalog-events; @shared/account-events; @shared/community-events.
 * See also: src/main.js; src/events/eventEndpoints.js.
 */

import mesh from "@event-mesh/core/mesh";
import { configureMesh } from "@event-mesh/core/mesh";
import { createAccountEvents } from "@shared/account-events";
import { createCatalogEvents } from "@shared/catalog-events";
import { createCommunityEvents } from "@shared/community-events";
import {
  closeServerConnection,
  composeShellEvents,
  createConnectionTickets,
  createServerEvents,
} from "@shared/server-events";
import { createShellEvents } from "@shared/shell-events";
import { MOCK_API_BASE_URL } from "../utils/constants";
import { createSocialEndpoints } from "./eventEndpoints";

const HOST_NAVIGATE_EVENT = "host:navigate";
const HOST_LOGOUT_EVENT = "host:logout";

/**
 * Configures the shell's Event Mesh connection.
 *
 * @param {object} meshOptions - Options forwarded to configureMesh.
 * @returns {void}
 * @sideEffects Configures the shared mesh client. Call this before the first publish or subscribe.
 */
function configureShellMesh(meshOptions) {
  configureMesh(meshOptions);
}

/**
 * Closes the shell's Event Mesh connection.
 *
 * @returns {void}
 * @sideEffects Closes the shared mesh client and drops its subscriptions.
 */
function closeShellMesh() {
  closeServerConnection(mesh);
}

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

let sendTicketRequest = async () => ({ ok: false, code: "request-failed" });

/** Tickets for this tab's signed-in gateway connection. Ticket requests skip the session wait. */
const connectionTickets = createConnectionTickets({
  requestTicket: (message) => sendTicketRequest(message),
});

/**
 * Builds the social event interface.
 *
 * @param {{ getAuthToken: () => string }} transportInput - Bearer token reader.
 * @returns {import("@shared/server-events").ServerEventTransport} Gateway adapter over the mesh client.
 */
function createShellTransport({ getAuthToken }) {
  const serverEvents = createServerEvents({
    client: mesh,
    getApiBaseUrl: () => MOCK_API_BASE_URL,
    getAuthToken,
    endpoints: createSocialEndpoints(),
  });
  const composedEvents = composeShellEvents({ serverEvents });
  sendTicketRequest = composedEvents.request;
  // Mesh-only 401 backstop. When a request replies "unauthorized", the live session/revoked push
  // may have missed this tab (socket down), so request a local logout. main has no backstop: its
  // revoke stream is the only path. Requests wait while a stored session opens, so a signed-in
  // read never goes out on the guest connection, and any reply carrying a connection ticket
  // (login) is kept for the ticketed connection.
  async function requestWithLogoutBackstop(message) {
    await connectionTickets.whenSessionSettled();
    const outcome = await composedEvents.request(message);
    connectionTickets.remember(outcome);
    if (outcome && outcome.ok === false && outcome.code === "unauthorized") {
      publishLogoutRequested();
    }
    return outcome;
  }
  return { ...composedEvents, request: requestWithLogoutBackstop };
}

let shellTransport = createShellTransport({
  getAuthToken: () => readAuthToken() || "",
});

/**
 * Replaces the shell event interface used by later calls.
 *
 * @param {{ publish: Function, subscribe: Function, request: Function, whenConnected: Function }} nextTransport - Transport read from the shellTransport binding on the next call.
 * @returns {void}
 * @sideEffects Assigns the shellTransport binding.
 */
function installShellTransport(nextTransport) {
  shellTransport = nextTransport;
}

const shellEvents = createShellEvents(shellTransport);
const catalogEvents = createCatalogEvents(shellTransport);
const accountEvents = createAccountEvents(shellTransport);
const communityEvents = createCommunityEvents(shellTransport);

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
  publishPostLoginRedirectChanged,
  subscribeToLogoutRequests,
  ensureShellEventListeners,
  resetShellEventListeners,
} = shellEvents;

const { ensureCatalogIntentListeners, resetCatalogIntentListeners } = catalogEvents;
const { ensureAccountIntentListeners, resetAccountIntentListeners } = accountEvents;
const { ensureCommunityIntentListeners, resetCommunityIntentListeners } = communityEvents;

const GATEWAY_OPTIONS = { gatewayUrl: "ws://localhost", gatewayPort: 3004 };

/**
 * Returns the session connection steps used by the shell's auth session lifecycle.
 * A guest session opens the gateway WebSocket without a ticket (login and stored-session tickets
 * are requested over it); a signed-in session opens it with the ticket connectionTickets holds.
 * Disconnecting closes the mesh client and drops its subscriptions.
 *
 * @returns {{ connectGuest: () => void, connectAuthenticated: () => void, disconnect: () => void }}
 *   Session channel for createAuthSessionLifecycle.
 */
function createShellSessionChannel() {
  return {
    connectGuest() {
      configureShellMesh({ ...GATEWAY_OPTIONS, enableWebSocket: true });
    },
    connectAuthenticated() {
      configureShellMesh({
        ...GATEWAY_OPTIONS,
        enableWebSocket: true,
        getConnectionTicket: connectionTickets.takeForConnection,
      });
    },
    disconnect() {
      connectionTickets.markDisconnected();
      closeShellMesh();
    },
  };
}

/**
 * Registers this tab for one post's later like counts.
 *
 * @param {string | undefined} postId - Post that just arrived and is not rendered on every page.
 * @returns {void}
 * @sideEffects Publishes community-likes/watching once the mesh is connected. A transport without
 *   publish or whenConnected is ignored.
 */
function watchPostLikes(postId) {
  if (typeof postId !== "string" || postId.trim() === "") {
    return;
  }
  const transport = shellTransport;
  if (typeof transport.publish !== "function" || typeof transport.whenConnected !== "function") {
    return;
  }
  transport
    .whenConnected({ timeoutMs: 5000 })
    .then(() => {
      transport.publish({
        topic: "community-likes",
        event: "watching",
        payload: { postId },
        scope: "distributed",
      });
    })
    .catch(() => {
      // This tab keeps the like count from the created post until the next announce.
    });
}

export {
  connectionTickets,
  createShellSessionChannel,
  bindShellTransport,
  closeShellMesh,
  configureShellMesh,
  createShellTransport,
  ensureAccountIntentListeners,
  ensureCatalogIntentListeners,
  ensureCommunityIntentListeners,
  ensureShellEventListeners,
  installShellTransport,
  publishAuthSessionChanged,
  publishLogoutRequested,
  publishPostLoginRedirectChanged,
  publishRenderRequested,
  resetAccountIntentListeners,
  resetCatalogIntentListeners,
  resetCommunityIntentListeners,
  resetShellEventListeners,
  shellTransport,
  subscribeToAuthSessionChanges,
  subscribeToHeaderEvents,
  subscribeToLogoutRequests,
  subscribeToRenderRequests,
  watchPostLikes,
};
