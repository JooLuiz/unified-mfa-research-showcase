/**
 * Live stock for the product details page.
 * Role: Loads a product's free units (GET /stock) and follows stock.changed on the public
 * `stock` SSE channel, sharing one EventSource across every watcher in this app.
 * After a reconnect it drops the cache and loads every watched product again (events sent while
 * offline are lost, and a server restart re-holds reservations without publishing). A failed
 * reload is retried with backoff, and a connection that closed for good is reopened.
 * Not in this file: Rendering or quantity limits (src/product-details.component.ts).
 * Key dependencies: Mock data service GET /api/stock and GET /api/events?channels=stock.
 */

type StockListener = (available: number) => void;

const listenersByProduct = new Map<string, Set<StockListener>>();
const availableByProduct = new Map<string, number>();
let eventSource: EventSource | null = null;
let connectionGeneration = 0;
let reopenTimer: ReturnType<typeof setTimeout> | null = null;
let reopenAttempt = 0;

const MAX_RETRY_DELAY_MS = 30000;

function notifyListeners(productId: string): void {
  const available = availableByProduct.get(productId);
  if (available === undefined) {
    return;
  }
  listenersByProduct.get(productId)?.forEach((listener) => listener(available));
}

function retryDelay(attempt: number): number {
  return Math.min(1000 * 2 ** attempt, MAX_RETRY_DELAY_MS);
}

/**
 * Loads every watched product again, retrying with backoff while the connection that asked
 * for it is still the current one and something is watched.
 */
async function reloadWatched(apiBaseUrl: string, generation: number, attempt: number): Promise<void> {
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

function scheduleReopen(apiBaseUrl: string): void {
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

function openEvents(apiBaseUrl: string, reloadOnOpen = false): void {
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
    const { productId, available } = JSON.parse((event as MessageEvent).data);
    availableByProduct.set(productId, available);
    notifyListeners(productId);
  });
}

/** Loads products' free units; false when the request failed (true when loaded or stale). */
async function loadAvailable(apiBaseUrl: string, productIds: string[]): Promise<boolean> {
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
    const { items } = (await response.json()) as { items: { productId: string; available: number }[] };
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
 * @returns A function that stops watching.
 */
export function watchProductStock(
  productId: string,
  listener: StockListener,
  apiBaseUrl: string,
): () => void {
  openEvents(apiBaseUrl);
  const listeners = listenersByProduct.get(productId) ?? new Set<StockListener>();
  listeners.add(listener);
  listenersByProduct.set(productId, listeners);

  const known = availableByProduct.get(productId);
  if (known !== undefined) {
    listener(known);
  } else {
    void loadAvailable(apiBaseUrl, [productId]);
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      listenersByProduct.delete(productId);
    }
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
  };
}
