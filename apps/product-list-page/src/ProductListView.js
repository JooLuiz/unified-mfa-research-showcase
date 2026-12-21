/**
 * Root view for the product list page.
 * Role: Composes data, filter, and grid hooks with the sidebar, toolbar, tags, and grid components;
 *       also registers the product card element and pushes props into card slots.
 * Not in this file: Filter logic (src/hooks/), presentational markup (src/components/), or mounting (src/product-list.js).
 * Key dependencies: product_card/ProductCardElement remote (dynamically imported).
 * See also: src/product-list.js.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createCatalogEvents } from "@shared/catalog-events";
import { useResponsiveGrid } from "./hooks/useResponsiveGrid";
import { useProductListFilters } from "./hooks/useProductListFilters";
import { useProductListData } from "./hooks/useProductListData";
import { buildActiveFilterTags } from "./productListFilters";
import { ProductFilters } from "./components/ProductFilters";
import { ProductListToolbar } from "./components/ProductListToolbar";
import { ActiveFilterTags } from "./components/ActiveFilterTags";
import { ProductGrid } from "./components/ProductGrid";


/**
 * Renders the product list page.
 *
 * @param {object} props - Component props.
 * @param {Array} [props.products] - Host-provided products; disables fetching when set.
 * @param {Array} [props.categories] - Host-provided categories; disables fetching when set.
 * @param {string} [props.apiBaseUrl] - Mock API base URL.
 * @param {{ request: Function, publish: Function }} [props.transport] - Shell transport for catalog reads and
 *   filter intents; also handed to each product card.
 * @param {object} [props.initialFilters] - Initial filter values from the host.
 * @param {string} [props.initialSort] - Initial sort key from the host.
 * @returns {JSX.Element} Product list page.
 */
function ProductListView({
  products,
  categories,
  apiBaseUrl,
  transport,
  initialFilters,
  initialSort,
}) {
  const cardSlotsRef = useRef([]);
  const catalogEvents = useMemo(() => (transport ? createCatalogEvents(transport) : null), [transport]);
  const [isCardElementReady, setIsCardElementReady] = useState(false);

  const { visibleCount, resetVisibleCount, loadMore } = useResponsiveGrid();

  const {
    activeFilters,
    activeSort,
    draftFilters,
    isMobileFiltersOpen,
    updateSearchQuery,
    handleFilterInputChange,
    adjustFilterValue,
    toggleCategorySelection,
    applyFilters,
    clearFilters,
    removeActiveFilter,
    handleSortChange,
    toggleMobileFilters,
  } = useProductListFilters({
    initialFilters,
    initialSort,
    publishFiltersApply: (nextFilters) => catalogEvents?.publishFiltersApplyRequested(nextFilters),
    onFiltersApplied: resetVisibleCount,
  });

  const {
    availableCategories,
    fetchedProducts,
    isFetchingProducts,
    productsLoadError,
    hasProvidedProducts,
  } = useProductListData({
    apiBaseUrl,
    transport,
    providedProducts: products,
    providedCategories: categories,
    activeFilters,
    activeSort,
  });

  useEffect(() => {
    let isActive = true;
    import("product_card/ProductCardElement")
      .then((productCardElementModule) => {
        productCardElementModule.registerProductCardElement();
        if (isActive) {
          setIsCardElementReady(true);
        }
      })
      .catch((importError) => {
        console.warn("ProductListView - product card element importError");
        console.warn(importError);
      });

    return () => {
      isActive = false;
    };
  }, []);

  const visibleProducts = useMemo(
    () => fetchedProducts.slice(0, visibleCount),
    [fetchedProducts, visibleCount],
  );

  const totalProducts = fetchedProducts.length;
  const canLoadMore = visibleCount < totalProducts;
  const activeFilterTags = buildActiveFilterTags(activeFilters, availableCategories);

  useEffect(() => {
    if (!isCardElementReady) {
      return;
    }

    visibleProducts.forEach((product, index) => {
      const cardElement = cardSlotsRef.current[index];
      if (!cardElement) {
        return;
      }

      cardElement.props = hasProvidedProducts
        ? { product, transport }
        : { productId: product.id, apiBaseUrl, transport };
    });
  }, [
    isCardElementReady,
    visibleProducts,
    hasProvidedProducts,
    apiBaseUrl,
    transport,
  ]);

  return (
    <section className="product-list-shell">
      <ProductFilters
        draftFilters={draftFilters}
        availableCategories={availableCategories}
        isMobileFiltersOpen={isMobileFiltersOpen}
        onToggleMobile={toggleMobileFilters}
        onSearchChange={updateSearchQuery}
        onFilterInputChange={handleFilterInputChange}
        onAdjustFilter={adjustFilterValue}
        onToggleCategory={toggleCategorySelection}
        onClear={clearFilters}
        onApply={applyFilters}
      />
      <div className="product-list-main">
        <ProductListToolbar
          totalProducts={totalProducts}
          activeSort={activeSort}
          onSortChange={handleSortChange}
        />
        <ActiveFilterTags
          tags={activeFilterTags}
          onRemove={removeActiveFilter}
        />
        <ProductGrid
          visibleProducts={visibleProducts}
          cardSlotsRef={cardSlotsRef}
          isFetchingProducts={isFetchingProducts}
          productsLoadError={productsLoadError}
          canLoadMore={canLoadMore}
          onLoadMore={loadMore}
        />
      </div>
    </section>
  );
}

export { ProductListView };
