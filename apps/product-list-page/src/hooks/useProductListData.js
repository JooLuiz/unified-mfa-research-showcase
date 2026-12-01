/**
 * Data loading for the product list page.
 * Role: Owns category and product reads, ignoring replies that arrive after a change or unmount,
 *   and honoring host-provided data.
 * Not in this file: Filter state (src/hooks/useProductListFilters.js) or rendering.
 * Key dependencies: src/productListApi.js.
 * See also: src/ProductListView.js.
 */

import { useEffect, useMemo, useState } from "react";
import {
  createProductListTransport,
  loadCategories,
  loadFilteredProducts,
} from "../productListApi";

/**
 * Loads categories and products, skipping reads when the host provides the data.
 *
 * @param {object} options - Hook options.
 * @param {string} options.apiBaseUrl - Mock API base URL for the page's own transport.
 * @param {{ request: Function } | undefined} [options.transport] - Host transport; used instead of the page's own.
 * @param {Array | undefined} options.providedProducts - Host-provided products; disables product fetching when an array.
 * @param {Array | undefined} options.providedCategories - Host-provided categories; disables category fetching when an array.
 * @param {object} options.activeFilters - Normalized active filters driving the product query.
 * @param {string} options.activeSort - Active sort key driving the product query.
 * @returns {{ availableCategories: Array, fetchedProducts: Array, isFetchingProducts: boolean, productsLoadError: { code: string } | null, hasProvidedProducts: boolean }} Loaded data and request state.
 * @sideEffects Sends catalog reads on mount and dependency change.
 */
function useProductListData({
  apiBaseUrl,
  transport,
  providedProducts,
  providedCategories,
  activeFilters,
  activeSort,
}) {
  const hasProvidedProducts = Array.isArray(providedProducts);
  const hasProvidedCategories = Array.isArray(providedCategories);

  const [availableCategories, setAvailableCategories] = useState(
    hasProvidedCategories ? providedCategories : [],
  );
  const [fetchedProducts, setFetchedProducts] = useState(
    hasProvidedProducts ? providedProducts : [],
  );
  const [isFetchingProducts, setIsFetchingProducts] = useState(false);
  const [productsLoadError, setProductsLoadError] = useState(null);
  const readTransport = useMemo(() => {
    if (transport) {
      return transport;
    }
    return apiBaseUrl ? createProductListTransport(apiBaseUrl) : null;
  }, [transport, apiBaseUrl]);

  useEffect(() => {
    if (hasProvidedCategories) {
      setAvailableCategories(providedCategories);
      return undefined;
    }

    if (!readTransport) {
      return undefined;
    }
    let isActive = true;
    loadCategories(readTransport).then((outcome) => {
      if (!isActive) {
        return;
      }
      if (!outcome.ok) {
        console.warn("useProductListData - categories error");
        console.warn(outcome);
        return;
      }
      setAvailableCategories(Array.isArray(outcome.categories) ? outcome.categories : []);
    });

    return () => {
      isActive = false;
    };
  }, [readTransport, providedCategories, hasProvidedCategories]);

  useEffect(() => {
    if (hasProvidedProducts) {
      setFetchedProducts(providedProducts);
      setIsFetchingProducts(false);
      setProductsLoadError(null);
      return undefined;
    }

    if (!readTransport) {
      return undefined;
    }
    let isActive = true;
    setIsFetchingProducts(true);
    setProductsLoadError(null);

    loadFilteredProducts(readTransport, activeFilters, activeSort).then((outcome) => {
      if (!isActive) {
        return;
      }
      if (outcome.ok) {
        const items = outcome.products?.items;
        setFetchedProducts(Array.isArray(items) ? items : []);
      } else {
        console.warn("useProductListData - products error");
        console.warn(outcome);
        setProductsLoadError(outcome);
        setFetchedProducts([]);
      }
      setIsFetchingProducts(false);
    });

    return () => {
      isActive = false;
    };
  }, [
    readTransport,
    providedProducts,
    hasProvidedProducts,
    activeFilters.searchQuery,
    activeFilters.minPrice,
    activeFilters.maxPrice,
    activeFilters.categoryIds,
    activeSort,
  ]);

  return {
    availableCategories,
    fetchedProducts,
    isFetchingProducts,
    productsLoadError,
    hasProvidedProducts,
  };
}

export { useProductListData };
