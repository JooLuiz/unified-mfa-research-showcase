/**
 * Verifies how product-list filters from the page URL are normalized.
 * Role: Locks the filter values the product list reads back from a product-list URL.
 * Not in this file: Product list rendering, filter change delivery, or where the shell keeps the last filters
 *   between reloads (each branch keeps them differently; e2e IR-CATALOG-05 covers the outcome).
 * Key dependencies: node:test; src/utils/PLPFilterActions.js; test/support/installBrowserGlobals.js.
 * See also: src/utils/PLPFilterActions.js.
 */

import assert from "node:assert/strict";
import test from "node:test";
import "../../../../test/support/installBrowserGlobals.js";
import { loadAppModule } from "../../../../test/support/loadAppModule.js";

const { applyPlpFiltersFromLocation, normalizePlpFilters } = await loadAppModule(
  new URL("./PLPFilterActions.js", import.meta.url).href,
);

const defaultFilters = { searchQuery: "", minPrice: "", maxPrice: "", categoryIds: [] };

test("URL filters without a search or categories read back as empty values", () => {
  const appState = { plpFilters: { ...defaultFilters, searchQuery: "old" } };

  assert.equal(applyPlpFiltersFromLocation(appState, "?minPrice=5"), true);

  assert.deepEqual(appState.plpFilters, { ...defaultFilters, minPrice: "5" });
});

test("URL categories read back as a list of ids", () => {
  const appState = { plpFilters: defaultFilters };

  applyPlpFiltersFromLocation(appState, "?searchQuery=mug&maxPrice=20&categoryIds=c-01");

  assert.deepEqual(appState.plpFilters, { ...defaultFilters, searchQuery: "mug", maxPrice: "20", categoryIds: ["c-01"] });
});

test("normalizing filters with no categories or search gives empty values", () => {
  assert.deepEqual(normalizePlpFilters({}), defaultFilters);
  assert.deepEqual(normalizePlpFilters({ searchQuery: 3, categoryIds: "c-01" }), { ...defaultFilters, searchQuery: "3" });
});

test("a URL without promotional filters keeps the current filters", () => {
  const appState = { plpFilters: { ...defaultFilters, searchQuery: "keep" } };

  assert.equal(applyPlpFiltersFromLocation(appState, "?searchQuery=%20&page=2"), false);
  assert.equal(applyPlpFiltersFromLocation(appState, ""), false);
  assert.equal(appState.plpFilters.searchQuery, "keep");
});
