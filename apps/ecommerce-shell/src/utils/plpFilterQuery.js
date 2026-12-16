/**
 * Converts PLP filters to and from a URL query string.
 * Role: Pure parse/build for ?searchQuery=&minPrice=&maxPrice=&categoryIds=a,b. No imports, so
 *   Node tests can load it directly.
 * Not in this file: Applying filters to shell state or the URL (src/utils/plpUrlFilters.js).
 * See also: social-media-shell src/pages/postsPage.js (sends banner links in this format).
 */

const PLP_FILTER_KEYS = ["searchQuery", "minPrice", "maxPrice", "categoryIds"];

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
 * Builds the URL search string for PLP filters, keeping only values that are set.
 *
 * @param {object} filters - PLP filters.
 * @returns {string} "" when no filter is set, otherwise "?key=value&…".
 */
function buildPlpFilterQuery(filters) {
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
  const query = queryParams.toString();
  return query ? `?${query}` : "";
}

export { parsePlpFilterQuery, buildPlpFilterQuery };
