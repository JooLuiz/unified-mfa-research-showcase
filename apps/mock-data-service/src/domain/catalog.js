/**
 * Catalog read use cases: products, categories, showcases, and banners.
 * Role: Filters, sorts, and looks up catalog records so every caller (HTTP route or gateway
 *   handler) returns the same data and failure codes.
 * Not in this file: How a caller receives the outcome (HTTP status or gateway reply).
 * Key dependencies: products.json, categories.json, showcases.json, banners.json via the JSON store;
 *   src/domain/stock.js for the live `available` count.
 * See also: src/routes/catalogRoutes.js.
 */

const { getProductsWithAvailability } = require("./stock");

const PRODUCTS_UNAVAILABLE_CODE = "products-unavailable";
const PRODUCT_NOT_FOUND_CODE = "product-not-found";
const SHOWCASE_NOT_FOUND_CODE = "showcase-not-found";
const BANNER_NOT_FOUND_CODE = "banner-not-found";

const PRODUCT_SORTERS = {
  "price-asc": (first, second) => first.price - second.price,
  "price-desc": (first, second) => second.price - first.price,
  "name-asc": (first, second) => first.name.localeCompare(second.name),
};

/**
 * @param {unknown} value - Raw query value.
 * @param {number} fallbackValue - Used when the value is not a finite number.
 * @returns {number}
 */
function parseNumericFilter(value, fallbackValue) {
  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) ? parsedValue : fallbackValue;
}

/**
 * @param {unknown} value - Comma-separated ids.
 * @returns {string[]}
 */
function parseIdList(value) {
  return (value || "")
    .toString()
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

/**
 * Lists products that match the query, with live availability.
 *
 * @param {{ jsonStore: object, query?: { search?: unknown, minPrice?: unknown, maxPrice?: unknown, sortBy?: unknown, ids?: unknown, categoryIds?: unknown } }} listInput - Store and raw filters.
 * @returns {Promise<{ ok: true, result: { total: number, items: object[] } } | { ok: false, code: string }>}
 */
async function listProducts({ jsonStore, query = {} }) {
  const availabilityResult = await getProductsWithAvailability(jsonStore);
  if (!availabilityResult.ok) {
    return { ok: false, code: PRODUCTS_UNAVAILABLE_CODE };
  }
  const searchQuery = (query.search || "").toString().toLowerCase().trim();
  const minPrice = parseNumericFilter(query.minPrice, Number.NEGATIVE_INFINITY);
  const maxPrice = parseNumericFilter(query.maxPrice, Number.POSITIVE_INFINITY);
  const requestedIds = parseIdList(query.ids);
  const requestedCategoryIds = parseIdList(query.categoryIds);

  const items = availabilityResult.products.filter((product) => {
    const isInsidePriceRange = product.price >= minPrice && product.price <= maxPrice;
    const matchesSearch =
      !searchQuery ||
      product.name.toLowerCase().includes(searchQuery) ||
      String(product.id || "").toLowerCase().includes(searchQuery);
    const matchesIds = requestedIds.length === 0 || requestedIds.includes(product.id);
    const matchesCategory =
      requestedCategoryIds.length === 0 || requestedCategoryIds.includes(product.categoryId);
    return isInsidePriceRange && matchesSearch && matchesIds && matchesCategory;
  });

  const sorter = PRODUCT_SORTERS[(query.sortBy || "").toString()];
  if (sorter) {
    items.sort(sorter);
  }
  return { ok: true, result: { total: items.length, items } };
}

/**
 * @param {{ jsonStore: object, productId: string }} getInput - Store and product id.
 * @returns {Promise<{ ok: true, result: object } | { ok: false, code: string }>}
 */
async function getProduct({ jsonStore, productId }) {
  const availabilityResult = await getProductsWithAvailability(jsonStore);
  if (!availabilityResult.ok) {
    return { ok: false, code: PRODUCTS_UNAVAILABLE_CODE };
  }
  const product = availabilityResult.products.find((entry) => entry.id === productId);
  return product ? { ok: true, result: product } : { ok: false, code: PRODUCT_NOT_FOUND_CODE };
}

/**
 * @param {{ jsonStore: object }} listInput - Store.
 * @returns {Promise<{ ok: true, result: object[] }>}
 */
async function listCategories({ jsonStore }) {
  return { ok: true, result: await jsonStore.readJsonFile("categories.json") };
}

/**
 * @param {{ jsonStore: object }} listInput - Store.
 * @returns {Promise<{ ok: true, result: object[] }>}
 */
async function listShowcases({ jsonStore }) {
  return { ok: true, result: await jsonStore.readJsonFile("showcases.json") };
}

/**
 * @param {{ jsonStore: object, showcaseId: string }} getInput - Store and showcase id.
 * @returns {Promise<{ ok: true, result: object } | { ok: false, code: string }>}
 */
async function getShowcase({ jsonStore, showcaseId }) {
  const showcases = await jsonStore.readJsonFile("showcases.json");
  const showcase = showcases.find((entry) => entry.id === showcaseId);
  return showcase ? { ok: true, result: showcase } : { ok: false, code: SHOWCASE_NOT_FOUND_CODE };
}

/**
 * @param {{ jsonStore: object }} listInput - Store.
 * @returns {Promise<{ ok: true, result: object[] }>}
 */
async function listBanners({ jsonStore }) {
  return { ok: true, result: await jsonStore.readJsonFile("banners.json") };
}

/**
 * @param {{ jsonStore: object, bannerId: string }} getInput - Store and banner id.
 * @returns {Promise<{ ok: true, result: object } | { ok: false, code: string }>}
 */
async function getBanner({ jsonStore, bannerId }) {
  const banners = await jsonStore.readJsonFile("banners.json");
  const banner = banners.find((entry) => entry.id === bannerId);
  return banner ? { ok: true, result: banner } : { ok: false, code: BANNER_NOT_FOUND_CODE };
}

module.exports = {
  BANNER_NOT_FOUND_CODE,
  PRODUCTS_UNAVAILABLE_CODE,
  PRODUCT_NOT_FOUND_CODE,
  SHOWCASE_NOT_FOUND_CODE,
  getBanner,
  getProduct,
  getShowcase,
  listBanners,
  listCategories,
  listProducts,
  listShowcases,
};
