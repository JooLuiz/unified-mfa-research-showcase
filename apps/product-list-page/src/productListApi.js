/**
 * Catalog reads for the product list page.
 * Role: Turns the active filters and sort into a products read, reads the categories, and builds the
 *   page's own transport when the host passes none.
 * Not in this file: Query-string shape (src/productListFilters.js), request state
 *   (src/hooks/useProductListData.js), or which channel carries the read (@shared/server-events).
 * Key dependencies: @shared/catalog-events; @shared/server-events createServerEvents.
 * See also: src/hooks/useProductListData.js.
 */

import { requestCategories, requestProducts } from "@shared/catalog-events";
import { createServerEvents } from "@shared/server-events";
import { buildProductsQueryString } from "./productListFilters";

/**
 * Builds the page's own transport for a standalone mount.
 *
 * @param {string} apiBaseUrl - Mock API base URL.
 * @returns {{ request: Function }} Transport for catalog reads.
 */
function createProductListTransport(apiBaseUrl) {
  return createServerEvents({ getApiBaseUrl: () => apiBaseUrl });
}

/**
 * Reads all product categories.
 *
 * @param {{ request: Function }} transport - Catalog read transport.
 * @returns {Promise<{ ok: true, categories: Array } | { ok: false, code: string }>}
 */
function loadCategories(transport) {
  return requestCategories(transport);
}

/**
 * Reads products matching the given filters and sort.
 *
 * @param {{ request: Function }} transport - Catalog read transport.
 * @param {object} filters - Normalized filters.
 * @param {string} sortBy - Active sort key, or "" for none.
 * @returns {Promise<{ ok: true, products: { total: number, items: Array } } | { ok: false, code: string }>}
 */
function loadFilteredProducts(transport, filters, sortBy) {
  return requestProducts(transport, buildProductsQueryString(filters, sortBy));
}

export { createProductListTransport, loadCategories, loadFilteredProducts };
