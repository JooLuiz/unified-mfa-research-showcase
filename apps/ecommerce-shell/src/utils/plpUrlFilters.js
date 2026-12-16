/**
 * Keeps the /products URL in step with the PLP filters and sort.
 * Role: Applies filters and sort found in the URL (banner links from other shells, pasted links) and
 *   writes the active ones back to the URL, so the link can be shared and a reload keeps them.
 * Not in this file: Query string format (src/utils/plpFilterQuery.js) or filter storage
 *   (src/utils/PLPFilterActions.js).
 * See also: src/pages/catalogPages.js.
 */

import {
  parsePlpFilterQuery,
  parsePlpSortQuery,
  buildPlpFilterQuery,
} from "./plpFilterQuery";
import { storePLPFilters, storePLPSort, normalizePlpFilters } from "./PLPFilterActions";

/**
 * Applies the filters and sort in the current URL, if any, to shell state. A URL with any
 * filter or sort key defines the whole list: missing keys reset to empty.
 *
 * @param {object} appState - Shell state holding plpFilters and plpSortBy.
 * @returns {void}
 * @sideEffects Persists PLP filters and sort to localStorage.
 */
function readPlpFiltersFromUrl(appState) {
  const urlFilters = parsePlpFilterQuery(window.location.search);
  const urlSort = parsePlpSortQuery(window.location.search);
  if (!urlFilters && urlSort === null) {
    return;
  }
  appState.plpFilters = normalizePlpFilters(urlFilters || {});
  appState.plpSortBy = urlSort || "";
  storePLPFilters(appState);
  storePLPSort(appState);
}

/**
 * Writes the filters and sort to the current URL's query string without adding a history entry.
 *
 * @param {object} filters - PLP filters.
 * @param {string} [sortBy] - PLP sort key.
 * @returns {void}
 * @sideEffects Replaces the current history entry when the URL changes.
 */
function writePlpFiltersToUrl(filters, sortBy = "") {
  const nextQuery = buildPlpFilterQuery(filters, sortBy);
  if (nextQuery === window.location.search) {
    return;
  }
  window.history.replaceState(
    window.history.state,
    "",
    `${window.location.pathname}${nextQuery}`,
  );
}

export { readPlpFiltersFromUrl, writePlpFiltersToUrl };
