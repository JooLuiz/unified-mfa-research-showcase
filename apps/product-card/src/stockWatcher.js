/**
 * Live stock for product cards.
 * Role: Shares one EventSource on the public `stock` channel and one GET /stock per product
 * across every card on the page, and tells subscribers the free units of their product.
 * Not in this file: Rendering or quantity limits (src/useProductStock.js).
 * Key dependencies: Mock data service GET /api/stock and GET /api/events?channels=stock.
 * See also: src/product-card-component.js.
 */

const DEFAULT_API_BASE_URL = "http://localhost:4000/api";

const listenersByProduct = new Map();
const availableByProduct = new Map();
let eventSource = null;
let connectionGeneration = 0;

function notifyListeners(productId) {
  const available = availableByProduct.get(productId);
  for (const listener of listenersByProduct.get(productId) || []) {
    listener(available);
  }
}

function openEvents(apiBaseUrl) {
  if (eventSource) {
    return;
  }
  eventSource = new EventSource(`${apiBaseUrl}/events?channels=stock`);
  eventSource.addEventListener("stock.changed", (event) => {
    const { productId, available } = JSON.parse(event.data);
    availableByProduct.set(productId, available);
    notifyListeners(productId);
  });
}

function closeEventsWhenIdle() {
  if (eventSource && listenersByProduct.size === 0) {
    eventSource.close();
    eventSource = null;
    availableByProduct.clear();
    connectionGeneration += 1;
  }
}

async function loadAvailable(apiBaseUrl, productId) {
  const generation = connectionGeneration;
  try {
    const response = await fetch(`${apiBaseUrl}/stock?productIds=${encodeURIComponent(productId)}`);
    if (!response.ok) {
      return;
    }
    const { items } = await response.json();
    const match = items.find((item) => item.productId === productId);
    const isStale = generation !== connectionGeneration || !listenersByProduct.has(productId);
    if (match && !isStale && !availableByProduct.has(productId)) {
      availableByProduct.set(productId, match.available);
      notifyListeners(productId);
    }
  } catch (error) {
    console.warn("loadAvailable - error", error);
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
    void loadAvailable(baseUrl, productId);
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
