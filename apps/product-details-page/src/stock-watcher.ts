/**
 * Live stock for the product details page.
 * Role: Loads a product's free units (GET /stock) and follows stock.changed on the public
 * `stock` SSE channel, sharing one EventSource across every watcher in this app.
 * Not in this file: Rendering or quantity limits (src/product-details.component.ts).
 * Key dependencies: Mock data service GET /api/stock and GET /api/events?channels=stock.
 */

type StockListener = (available: number) => void;

const listenersByProduct = new Map<string, Set<StockListener>>();
const availableByProduct = new Map<string, number>();
let eventSource: EventSource | null = null;
let connectionGeneration = 0;

function notifyListeners(productId: string): void {
  const available = availableByProduct.get(productId);
  if (available === undefined) {
    return;
  }
  listenersByProduct.get(productId)?.forEach((listener) => listener(available));
}

function openEvents(apiBaseUrl: string): void {
  if (eventSource) {
    return;
  }
  eventSource = new EventSource(`${apiBaseUrl}/events?channels=stock`);
  eventSource.addEventListener("stock.changed", (event) => {
    const { productId, available } = JSON.parse((event as MessageEvent).data);
    availableByProduct.set(productId, available);
    notifyListeners(productId);
  });
}

async function loadAvailable(apiBaseUrl: string, productId: string): Promise<void> {
  const generation = connectionGeneration;
  try {
    const response = await fetch(`${apiBaseUrl}/stock?productIds=${encodeURIComponent(productId)}`);
    if (!response.ok) {
      return;
    }
    const { items } = (await response.json()) as { items: { productId: string; available: number }[] };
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
    void loadAvailable(apiBaseUrl, productId);
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      listenersByProduct.delete(productId);
    }
    if (eventSource && listenersByProduct.size === 0) {
      eventSource.close();
      eventSource = null;
      availableByProduct.clear();
      connectionGeneration += 1;
    }
  };
}
