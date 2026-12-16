/**
 * Keeps the /products URL in step with the PLP filters.
 * Role: Applies filters found in the URL (banner links from other shells, pasted links) and writes
 *   the active filters back to the URL, so the link can be shared and a reload keeps them.
 * Not in this file: Query string format (src/utils/plpFilterQuery.js) or filter storage
 *   (src/utils/PLPFilterActions.js).
 * See also: src/pages/catalogPages.js.
 */

import { parsePlpFilterQuery, buildPlpFilterQuery } from "./plpFilterQuery";
import { storePLPFilters, normalizePlpFilters } from "./PLPFilterActions";

/**
 * Applies the filters in the current URL, if any, to shell state.
 *
 * @param {object} appState - Shell state holding plpFilters.
 * @returns {void}
 * @sideEffects Persists PLP filters to localStorage.
 */
function readPlpFiltersFromUrl(appState) {
  const urlFilters = parsePlpFilterQuery(window.location.search);
  if (!urlFilters) {
    return;
  }
  appState.plpFilters = normalizePlpFilters(urlFilters);
  storePLPFilters(appState);
}

/**
 * Writes the filters to the current URL's query string without adding a history entry.
 *
 * @param {object} filters - PLP filters.
 * @returns {void}
 * @sideEffects Replaces the current history entry when the URL changes.
 */
function writePlpFiltersToUrl(filters) {
  const nextQuery = buildPlpFilterQuery(filters);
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
