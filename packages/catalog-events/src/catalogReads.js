/**
 * Catalog reads on an injected transport.
 * Role: Requests products, categories, showcases, and banners and resolves the transport outcome
 *   ({ ok, products | product | categories | showcases | showcase | banners | banner } or { ok: false, code }).
 * Not in this file: Which channel carries the request (@shared/server-events) or catalog intents
 *   (src/createCatalogEvents.js).
 * Key dependencies: A transport with request().
 * See also: packages/server-events/src/catalogEndpoints.js.
 */

const CATALOG_READ_TOPIC = "catalog";

/**
 * @param {{ request: Function }} transport
 * @param {string} event
 * @param {object} [payload]
 * @returns {Promise<{ ok: boolean, code?: string }>}
 */
function requestCatalog(transport, event, payload = {}) {
  return transport.request({ topic: CATALOG_READ_TOPIC, event, payload });
}

/**
 * @param {{ request: Function }} transport
 * @param {string} [query] - Products query string without the leading "?".
 * @returns {Promise<{ ok: true, products: { total: number, items: object[] } } | { ok: false, code: string }>}
 */
function requestProducts(transport, query = "") {
  return requestCatalog(transport, "products-list", { query });
}

/**
 * @param {{ request: Function }} transport
 * @param {string} productId
 * @returns {Promise<{ ok: true, product: object } | { ok: false, code: string }>}
 */
function requestProduct(transport, productId) {
  return requestCatalog(transport, "product-get", { productId });
}

/**
 * @param {{ request: Function }} transport
 * @returns {Promise<{ ok: true, categories: object[] } | { ok: false, code: string }>}
 */
function requestCategories(transport) {
  return requestCatalog(transport, "categories-list");
}

/**
 * @param {{ request: Function }} transport
 * @returns {Promise<{ ok: true, showcases: object[] } | { ok: false, code: string }>}
 */
function requestShowcases(transport) {
  return requestCatalog(transport, "showcases-list");
}

/**
 * @param {{ request: Function }} transport
 * @param {string} showcaseId
 * @returns {Promise<{ ok: true, showcase: object } | { ok: false, code: string }>}
 */
function requestShowcase(transport, showcaseId) {
  return requestCatalog(transport, "showcase-get", { showcaseId });
}

/**
 * @param {{ request: Function }} transport
 * @returns {Promise<{ ok: true, banners: object[] } | { ok: false, code: string }>}
 */
function requestBanners(transport) {
  return requestCatalog(transport, "banners-list");
}

/**
 * @param {{ request: Function }} transport
 * @param {string} bannerId
 * @returns {Promise<{ ok: true, banner: object } | { ok: false, code: string }>}
 */
function requestBanner(transport, bannerId) {
  return requestCatalog(transport, "banner-get", { bannerId });
}

export {
  requestBanner,
  requestBanners,
  requestCategories,
  requestProduct,
  requestProducts,
  requestShowcase,
  requestShowcases,
};
