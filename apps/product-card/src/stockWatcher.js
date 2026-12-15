/**
 * Live stock for product cards.
 * Role: Shares one EventSource on the public `stock` channel and one GET /stock per product
 * across every card on the page, and tells subscribers the free units of their product.
 * After a reconnect it drops the cache and loads every watched product again (events sent while
 * offline are lost, and a server restart re-holds reservations without publishing). A failed
 * reload is retried with backoff, and a connection that closed for good is reopened.
 * Not in this file: Rendering or quantity limits (src/useProductStock.js).
 * Key dependencies: Mock data service GET /api/stock and GET /api/events?channels=stock.
 * See also: src/product-card-component.js.
 */

const DEFAULT_API_BASE_URL = "http://localhost:4000/api";

const listenersByProduct = new Map();
const availableByProduct = new Map();
let eventSource = null;
let connectionGeneration = 0;
let reopenTimer = null;
let reopenAttempt = 0;

const MAX_RETRY_DELAY_MS = 30000;

function notifyListeners(productId) {
  const available = availableByProduct.get(productId);
  for (const listener of listenersByProduct.get(productId) || []) {
    listener(available);
  }
}

function retryDelay(attempt) {
  return Math.min(1000 * 2 ** attempt, MAX_RETRY_DELAY_MS);
}

/**
 * Loads every watched product again, retrying with backoff while the connection that asked
 * for it is still the current one and something is watched.
 */
async function reloadWatched(apiBaseUrl, generation, attempt) {
  const loaded = await loadAvailable(apiBaseUrl, [...listenersByProduct.keys()]);
  if (loaded || generation !== connectionGeneration || listenersByProduct.size === 0) {
    return;
  }
  setTimeout(() => {
    if (generation === connectionGeneration) {
      void reloadWatched(apiBaseUrl, generation, attempt + 1);
    }
  }, retryDelay(attempt));
}

function scheduleReopen(apiBaseUrl) {
  if (reopenTimer) {
    clearTimeout(reopenTimer);
  }
  reopenTimer = setTimeout(() => {
    reopenTimer = null;
    if (listenersByProduct.size > 0) {
      openEvents(apiBaseUrl, true);
    }
  }, retryDelay(reopenAttempt));
  reopenAttempt += 1;
}

function openEvents(apiBaseUrl, reloadOnOpen = false) {
  if (eventSource) {
    return;
  }
  // A watcher that arrives while a reopen is pending opens now, and still reloads everything.
  const reopening = reopenTimer !== null;
  if (reopenTimer) {
    clearTimeout(reopenTimer);
    reopenTimer = null;
  }
  let lostConnection = reloadOnOpen || reopening;
  const source = new EventSource(`${apiBaseUrl}/events?channels=stock`);
  eventSource = source;
  source.addEventListener("open", () => {
    reopenAttempt = 0;
    if (lostConnection) {
      lostConnection = false;
      void reloadWatched(apiBaseUrl, connectionGeneration, 0);
    }
  });
  source.addEventListener("error", () => {
    lostConnection = true;
    connectionGeneration += 1;
    availableByProduct.clear();
    if (source.readyState === EventSource.CLOSED && eventSource === source) {
      eventSource = null;
      scheduleReopen(apiBaseUrl);
    }
  });
  source.addEventListener("stock.changed", (event) => {
    const { productId, available } = JSON.parse(event.data);
    availableByProduct.set(productId, available);
    notifyListeners(productId);
  });
}

function closeEventsWhenIdle() {
  if (listenersByProduct.size === 0 && reopenTimer) {
    clearTimeout(reopenTimer);
    reopenTimer = null;
  }
  if (eventSource && listenersByProduct.size === 0) {
    eventSource.close();
    eventSource = null;
    availableByProduct.clear();
    connectionGeneration += 1;
  }
}

/** Loads products' free units; false when the request failed (true when loaded or stale). */
async function loadAvailable(apiBaseUrl, productIds) {
  if (productIds.length === 0) {
    return true;
  }
  const generation = connectionGeneration;
  try {
    const query = encodeURIComponent(productIds.join(","));
    const response = await fetch(`${apiBaseUrl}/stock?productIds=${query}`);
    if (!response.ok) {
      return false;
    }
    if (generation !== connectionGeneration) {
      return true;
    }
    const { items } = await response.json();
    for (const { productId, available } of items) {
      if (listenersByProduct.has(productId) && !availableByProduct.has(productId)) {
        availableByProduct.set(productId, available);
        notifyListeners(productId);
      }
    }
    return true;
  } catch (error) {
    console.warn("loadAvailable - error", error);
    return false;
  }
}

/**
 * Calls the listener with the product's free units now (when known) and on every change.
 *
 * @param {string} productId - Product to watch.
 * @param {(available: number) => void} listener - Receives the free units.
 * @param {string} [apiBaseUrl] - Mock data service base URL.
 * @returns {() => void} Stops watching.
 */
function watchProductStock(productId, listener, apiBaseUrl = DEFAULT_API_BASE_URL) {
  const baseUrl = apiBaseUrl || DEFAULT_API_BASE_URL;
  openEvents(baseUrl);
  const listeners = listenersByProduct.get(productId) || new Set();
  listeners.add(listener);
  listenersByProduct.set(productId, listeners);

  if (availableByProduct.has(productId)) {
    listener(availableByProduct.get(productId));
  } else {
    void loadAvailable(baseUrl, [productId]);
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      listenersByProduct.delete(productId);
    }
    closeEventsWhenIdle();
  };
}

export { watchProductStock };
