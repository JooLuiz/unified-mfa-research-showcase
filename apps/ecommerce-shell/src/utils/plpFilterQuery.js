/**
 * Converts PLP filters to and from a URL query string.
 * Role: Pure parse/build for ?searchQuery=&minPrice=&maxPrice=&categoryIds=a,b&sortBy=. No imports, so
 *   Node tests can load it directly.
 * Not in this file: Applying filters to shell state or the URL (src/utils/plpUrlFilters.js).
 * See also: social-media-shell src/pages/postsPage.js (sends banner links in this format).
 */

const PLP_FILTER_KEYS = ["searchQuery", "minPrice", "maxPrice", "categoryIds"];
const PLP_SORT_KEYS = ["price-asc", "price-desc", "name-asc"];

/**
 * Returns the sort key when it is one the PLP supports, otherwise "".
 *
 * @param {unknown} value - Candidate sort key.
 * @returns {string} A supported sort key or "".
 */
function normalizePlpSort(value) {
  return PLP_SORT_KEYS.includes(value) ? value : "";
}

/**
 * Parses the PLP sort from a URL search string.
 *
 * @param {string} search - The URL search string, e.g. "?sortBy=price-asc".
 * @returns {string|null} The supported sort key ("" when unsupported), or null without sortBy.
 */
function parsePlpSortQuery(search) {
  const queryParams = new URLSearchParams(search);
  if (!queryParams.has("sortBy")) {
    return null;
  }
  return normalizePlpSort(queryParams.get("sortBy"));
}

/**
 * Parses PLP filters from a URL search string.
 *
 * @param {string} search - The URL search string, e.g. "?searchQuery=desk".
 * @returns {{searchQuery: string, minPrice: string, maxPrice: string, categoryIds: string[]}|null}
 *   Raw filters, or null when the string has no filter key.
 */
function parsePlpFilterQuery(search) {
  const queryParams = new URLSearchParams(search);
  if (!PLP_FILTER_KEYS.some((key) => queryParams.has(key))) {
    return null;
  }
  const categoryIds = (queryParams.get("categoryIds") || "")
    .split(",")
    .map((categoryId) => categoryId.trim())
    .filter(Boolean);
  return {
    searchQuery: queryParams.get("searchQuery") || "",
    minPrice: queryParams.get("minPrice") || "",
    maxPrice: queryParams.get("maxPrice") || "",
    categoryIds,
  };
}

/**
 * Builds the URL search string for PLP filters and sort, keeping only values that are set.
 *
 * @param {object} filters - PLP filters.
 * @param {string} [sortBy] - PLP sort key; unsupported keys are dropped.
 * @returns {string} "" when nothing is set, otherwise "?key=value&…".
 */
function buildPlpFilterQuery(filters, sortBy = "") {
  const queryParams = new URLSearchParams();
  ["searchQuery", "minPrice", "maxPrice"].forEach((key) => {
    const value = String(filters?.[key] ?? "").trim();
    if (value) {
      queryParams.set(key, value);
    }
  });
  const categoryIds = Array.isArray(filters?.categoryIds)
    ? filters.categoryIds.filter(Boolean)
    : [];
  if (categoryIds.length > 0) {
    queryParams.set("categoryIds", categoryIds.join(","));
  }
  const normalizedSort = normalizePlpSort(sortBy);
  if (normalizedSort) {
    queryParams.set("sortBy", normalizedSort);
  }
  const query = queryParams.toString();
  return query ? `?${query}` : "";
}

export { parsePlpFilterQuery, parsePlpSortQuery, buildPlpFilterQuery, normalizePlpSort };
