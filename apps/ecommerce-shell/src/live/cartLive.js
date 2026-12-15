/**
 * Live cart for the ecommerce shell.
 * Role: Keeps the cart in step with the user's other tabs and devices: follows cart.changed on
 *   the private `cart` SSE channel while logged in (reloading the saved cart after a reconnect,
 *   since events sent while offline are lost), applies carts shared by other tabs of this
 *   browser, and follows logins and logouts made in another tab (storage event).
 * Not in this file: Applying a cart (src/utils/cartSync.js) or local cart changes (src/utils/cartChanges.js).
 * Key dependencies: Mock data service GET /api/events?channels=cart&token=... and GET /api/cart.
 * See also: src/main.js (starts it and calls syncCartLive on auth changes).
 */

import {
  MOCK_API_BASE_URL,
  AUTH_TOKEN_STORAGE_KEY,
  AUTH_USER_STORAGE_KEY,
} from "../utils/constants";
import { readStoredAuth } from "../utils/authActions";
import { loadInitialCart } from "../utils/cartChanges";
import { fetchSavedCart } from "../commands/cartCommands";
import {
  TAB_ID,
  readCartOwnerId,
  rememberCartVersion,
  applyRemoteCart,
  onSharedCart,
} from "../utils/cartSync";

let eventSource = null;
let connectedToken = null;
let connectedOwnerId;
let started = false;

function closeEvents() {
  eventSource?.close();
  eventSource = null;
  connectedToken = null;
}

function openEvents(appState) {
  const ownerId = readCartOwnerId(appState);
  let lostConnection = false;
  connectedToken = appState.authToken;
  eventSource = new EventSource(
    `${MOCK_API_BASE_URL}/events?channels=cart&token=${encodeURIComponent(appState.authToken)}`,
  );
  eventSource.addEventListener("open", async () => {
    if (!lostConnection) {
      return;
    }
    lostConnection = false;
    const savedCart = await fetchSavedCart(appState);
    if (savedCart) {
      void applyRemoteCart(appState, savedCart, ownerId);
    }
  });
  eventSource.addEventListener("error", () => {
    lostConnection = true;
  });
  eventSource.addEventListener("cart.changed", (event) => {
    const cart = JSON.parse(event.data);
    if (cart.sourceTabId !== TAB_ID) {
      void applyRemoteCart(appState, cart, ownerId);
    }
  });
}

/**
 * Opens, keeps or closes the cart connection to match the current session. A new identity
 * also forgets the cart version this tab held.
 *
 * @param {object} appState - Shell state.
 */
function syncCartLive(appState) {
  const ownerId = readCartOwnerId(appState);
  if (ownerId !== connectedOwnerId) {
    connectedOwnerId = ownerId;
    rememberCartVersion(null);
  }
  if (connectedToken === appState.authToken) {
    return;
  }
  closeEvents();
  if (appState.authToken) {
    openEvents(appState);
  }
}

/**
 * Starts listening to other tabs of this browser (shared carts and logout). Runs once.
 *
 * @param {object} appState - Shell state.
 */
function startCartLive(appState) {
  if (started) {
    return;
  }
  started = true;
  onSharedCart(({ ownerId, cart }) => void applyRemoteCart(appState, cart, ownerId));
  window.addEventListener("storage", (event) => {
    const loggedOutElsewhere =
      event.key === AUTH_TOKEN_STORAGE_KEY && event.newValue === null && appState.authToken;
    if (loggedOutElsewhere) {
      window.dispatchEvent(new CustomEvent("auth:logout-request"));
      return;
    }
    // persistAuth writes the user after the token, so the user key marks a finished login.
    const loggedInElsewhere =
      event.key === AUTH_USER_STORAGE_KEY && event.newValue !== null && !appState.authToken;
    if (loggedInElsewhere) {
      void adoptSessionFromOtherTab(appState);
    }
  });
}

/**
 * Takes the session another tab just stored and loads that user's saved cart, which already
 * holds this browser's visitor cart (the other tab merged it and claimed its reservations).
 *
 * @param {object} appState - Shell state of a visitor tab.
 * @returns {Promise<void>}
 */
async function adoptSessionFromOtherTab(appState) {
  readStoredAuth(appState);
  if (!appState.authToken) {
    return;
  }
  window.dispatchEvent(new CustomEvent("auth:changed"));
  if (await loadInitialCart(appState)) {
    window.dispatchEvent(new CustomEvent("global:renderApp"));
  }
}

export { startCartLive, syncCartLive };
