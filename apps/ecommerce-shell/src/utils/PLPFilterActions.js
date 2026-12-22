/**
 * Keeps ecommerce PLP filters in shell state and in the /products URL.
 * Role: Writes the filters to the /products query string, publishes catalog.filters-changed on
 *   write, and restores filters from the URL (a reload or a cross-shell redirect).
 * Not in this file: Product list UI, mesh configuration, or route rendering.
 * Key dependencies: src/events/eventBus.js; window.location and history.replaceState.
 * See also: MESH_IMPLEMENTATIONS/storage-coordination.md; apps/social-media-shell/src/main.js (builds the products URL).
 */

import { publishPlpFiltersChanged } from "../events/eventBus";

const PRODUCT_LIST_PATH = "/products";
const PROMOTIONAL_FILTER_QUERY_KEYS = [
  "searchQuery",
  "minPrice",
  "maxPrice",
  "categoryIds",
];

/**
 * Writes PLP filters into the query string while the page is on /products.
 * Other routes keep their URL; the filters stay in shell state until /products renders again.
 *
 * @param {{ searchQuery?: string, minPrice?: string, maxPrice?: string, categoryIds?: string[] }} filters - Current filters.
 * @returns {void}
 * @sideEffects Calls history.replaceState on /products. Keeps other query params.
 */
function writePlpFiltersToLocation(filters) {
  if (window.location.pathname !== PRODUCT_LIST_PATH) {
    return;
  }
  const queryParams = new URLSearchParams(window.location.search);
  PROMOTIONAL_FILTER_QUERY_KEYS.forEach((queryKey) => queryParams.delete(queryKey));
  const categoryIds = Array.isArray(filters?.categoryIds) ? filters.categoryIds : [];
  const values = {
    searchQuery: String(filters?.searchQuery || "").trim(),
    minPrice: String(filters?.minPrice || "").trim(),
    maxPrice: String(filters?.maxPrice || "").trim(),
    categoryIds: categoryIds.join(","),
  };
  PROMOTIONAL_FILTER_QUERY_KEYS.forEach((queryKey) => {
    if (values[queryKey]) {
      queryParams.set(queryKey, values[queryKey]);
    }
  });
  const queryString = queryParams.toString();
  const nextUrl = `${PRODUCT_LIST_PATH}${queryString ? `?${queryString}` : ""}${window.location.hash}`;
  if (nextUrl !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    window.history.replaceState(window.history.state, "", nextUrl);
  }
}

/**
 * Writes PLP filters to the /products URL and publishes a local mesh snapshot.
 *
 * @param {{ plpFilters: object }} appState - Shell state holding PLP filters.
 * @returns {void}
 * @sideEffects May replace the history entry, and publishes catalog.filters-changed.
 */
function storePLPFilters(appState) {
  writePlpFiltersToLocation(appState.plpFilters);
  publishPlpFiltersChanged(appState.plpFilters);
}

/**
 * Normalizes incoming PLP filter values into the shell's canonical shape.
 *
 * @param {object} nextFilters - Candidate filter values from UI or promotions.
 * @returns {{ searchQuery: string, minPrice: string, maxPrice: string, categoryIds: string[] }} Normalized filters.
 */
function normalizePlpFilters(nextFilters) {
  const categoryIds = Array.isArray(nextFilters.categoryIds)
    ? nextFilters.categoryIds.filter(
        (categoryId) => typeof categoryId === "string",
      )
    : [];

  return {
    searchQuery: String(nextFilters.searchQuery || ""),
    minPrice: String(nextFilters.minPrice || ""),
    maxPrice: String(nextFilters.maxPrice || ""),
    categoryIds,
  };
}

/**
 * Reads promotional filters from a product-list search string.
 *
 * @param {string} search - Location search, with or without a leading "?".
 * @returns {{ searchQuery: string, minPrice: string, maxPrice: string, categoryIds: string[] } | null} Normalized filters when any promotional param is non-empty, otherwise null.
 */
function readPlpFiltersFromSearch(search) {
  const queryString = search.startsWith("?") ? search.slice(1) : String(search || "");
  const queryParams = new URLSearchParams(queryString);
  const hasPromotionalFilter = PROMOTIONAL_FILTER_QUERY_KEYS.some((queryKey) => {
    const queryValue = queryParams.get(queryKey);
    return queryValue != null && queryValue.trim() !== "";
  });
  if (!hasPromotionalFilter) {
    return null;
  }

  const categoryIds = String(queryParams.get("categoryIds") || "")
    .split(",")
    .map((categoryId) => categoryId.trim())
    .filter(Boolean);

  return normalizePlpFilters({
    searchQuery: queryParams.get("searchQuery") || "",
    minPrice: queryParams.get("minPrice") || "",
    maxPrice: queryParams.get("maxPrice") || "",
    categoryIds,
  });
}

/**
 * Replaces shell PLP filters when the page URL carries promotional query params.
 *
 * @param {object} appState - Shell state holding plpFilters.
 * @param {string} [search] - Location search to read. Defaults to the current page search.
 * @returns {boolean} True when the URL replaced the shell filters.
 * @sideEffects Publishes catalog.filters-changed when the URL contains promotional filters.
 */
function applyPlpFiltersFromLocation(appState, search = window.location.search) {
  const filtersFromSearch = readPlpFiltersFromSearch(search);
  if (!filtersFromSearch) {
    return false;
  }
  appState.plpFilters = filtersFromSearch;
  storePLPFilters(appState);
  return true;
}

export {
  storePLPFilters,
  writePlpFiltersToLocation,
  normalizePlpFilters,
  applyPlpFiltersFromLocation,
};
