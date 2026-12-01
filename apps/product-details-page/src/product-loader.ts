/**
 * Product loading for the product details page.
 * Role: Owns the product read, URL product-id parsing, and stale/dedup bookkeeping.
 * Not in this file: Component state or rendering (src/product-details.component.ts), or which
 *   channel carries the read (@shared/server-events).
 * Key dependencies: @shared/catalog-events requestProduct; @shared/server-events createServerEvents.
 * See also: src/product-details.component.ts.
 */

import { requestProduct } from "@shared/catalog-events";
import { createServerEvents } from "@shared/server-events";
import type { Product } from "./product-details.types";

/**
 * Reads the product id from the current URL query string.
 *
 * @returns The product id, or null when missing or blank.
 */
export function readProductIdFromQueryParams(): string | null {
  const queryParameters = new URLSearchParams(window.location.search);
  const rawValue = queryParameters.get("productId");
  const normalizedValue = typeof rawValue === "string" ? rawValue.trim() : "";
  return normalizedValue ? normalizedValue : null;
}

/**
 * Reads a product by id.
 *
 * @param apiBaseUrl - Mock API base URL.
 * @param productId - Product identifier.
 * @returns The product.
 * @throws {Error} When the read is rejected. error.code holds the outcome code.
 */
export async function loadProductById(apiBaseUrl: string, productId: string): Promise<Product> {
  const transport = createServerEvents({ getApiBaseUrl: () => apiBaseUrl });
  const outcome = await requestProduct<Product>(transport, productId);
  if (!outcome.ok) {
    throw Object.assign(new Error(`loadProductById - request failed: ${outcome.code}`), {
      code: outcome.code,
    });
  }
  return outcome.product;
}

/**
 * Tracks the in-flight product request so the component can dedup loads and ignore stale replies.
 */
export class ProductRequestTracker {
  private activeAbortController?: AbortController;
  private lastLoadedProductId?: string;
  private lastLoadedApiBaseUrl?: string;

  /**
   * Reports whether the given product was already loaded from the given API.
   */
  hasLoaded(productId: string, apiBaseUrl: string): boolean {
    return (
      this.lastLoadedProductId === productId &&
      this.lastLoadedApiBaseUrl === apiBaseUrl
    );
  }

  /**
   * Marks a new load, aborting any previous request.
   *
   * @returns The abort controller for the new request.
   */
  begin(productId: string, apiBaseUrl: string): AbortController {
    this.abort();
    this.lastLoadedProductId = productId;
    this.lastLoadedApiBaseUrl = apiBaseUrl;
    const abortController = new AbortController();
    this.activeAbortController = abortController;
    return abortController;
  }

  /**
   * Clears the dedup markers without aborting the in-flight request.
   */
  reset(): void {
    this.lastLoadedProductId = undefined;
    this.lastLoadedApiBaseUrl = undefined;
  }

  /**
   * Aborts the in-flight request, if any.
   */
  abort(): void {
    if (this.activeAbortController) {
      this.activeAbortController.abort();
      this.activeAbortController = undefined;
    }
  }
}
