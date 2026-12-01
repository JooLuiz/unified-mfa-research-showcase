/**
 * Verifies product-list loading states a shopper can see in the hook result.
 * Role: Locks provided data, no transport, filtered reads, failed loads, a failed category load, and late replies.
 * Not in this file: Filter controls or the product grid.
 * Key dependencies: node:test; src/hooks/useProductListData.js; test/support/installDomDocument.js; test/support/loadAppModule.js;
 *   test/support/createRecordingTransport.js.
 * See also: src/hooks/useProductListData.js; src/productListApi.js.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import "../../../../test/support/installBrowserGlobals.js";
import { installDomDocument } from "../../../../test/support/installDomDocument.js";
import { loadAppModule } from "../../../../test/support/loadAppModule.js";
import { createRecordingTransport } from "../../../../test/support/createRecordingTransport.js";

const { useProductListData } = await loadAppModule(
  new URL("./useProductListData.js", import.meta.url).href,
);

const LIGHTING_CATEGORY_IDS = ["lighting"];

/** Builds filters whose category list stays the same array across renders. */
function createFilters(searchQuery) {
  return {
    searchQuery,
    minPrice: "10",
    maxPrice: "40",
    categoryIds: LIGHTING_CATEGORY_IDS,
  };
}

/** Builds a recording transport that answers categories and products reads. */
function createListTransport({ categories, products }) {
  return createRecordingTransport({
    requestRoutes: {
      "catalog:categories-list": categories,
      "catalog:products-list": products,
    },
  });
}

/** Lists the products queries a transport received. */
function productQueries(transport) {
  return transport.published
    .filter((message) => message.event === "products-list")
    .map((message) => message.payload.query);
}

/** Mounts the hook and keeps its latest return value. */
async function mountProductList(input) {
  const { root } = installDomDocument();
  const reactRoot = createRoot(root);
  let latest = null;

  function ProductListProbe() {
    latest = useProductListData(input);
    return null;
  }

  await act(async () => {
    reactRoot.render(createElement(ProductListProbe));
  });

  return {
    read() {
      return latest;
    },
    async unmount() {
      await act(async () => {
        reactRoot.unmount();
      });
    },
  };
}

/** Silences console.warn while a failure-path test runs. */
async function withQuietWarnings(run) {
  const originalWarn = console.warn;
  console.warn = () => {};
  try {
    await run();
  } finally {
    console.warn = originalWarn;
  }
}

test("provided products and categories are returned without a request", async () => {
  const transport = createRecordingTransport();
  const mounted = await mountProductList({
    transport,
    providedProducts: [{ id: "given-product" }],
    providedCategories: [{ id: "given-category" }],
    activeFilters: createFilters(""),
    activeSort: "",
  });

  try {
    assert.deepEqual(transport.published, []);
    assert.equal(mounted.read().hasProvidedProducts, true);
    assert.equal(mounted.read().availableCategories[0].id, "given-category");
    assert.equal(mounted.read().fetchedProducts[0].id, "given-product");
    assert.equal(mounted.read().productsLoadError, null);
  } finally {
    await mounted.unmount();
  }
});

test("no transport and no base URL leaves both lists empty", async () => {
  const mounted = await mountProductList({
    apiBaseUrl: "",
    activeFilters: createFilters(""),
    activeSort: "",
  });

  try {
    assert.deepEqual(mounted.read().availableCategories, []);
    assert.deepEqual(mounted.read().fetchedProducts, []);
    assert.equal(mounted.read().isFetchingProducts, false);
  } finally {
    await mounted.unmount();
  }
});

test("filtered product reads follow the search, price, category, and sort", async () => {
  const transport = createListTransport({
    categories: { ok: true, categories: [{ id: "lighting" }] },
    products: { ok: true, products: { total: 1, items: [{ id: "lamp-01" }] } },
  });

  const { root } = installDomDocument();
  const reactRoot = createRoot(root);
  let latest = null;

  function ProductListProbe({ searchQuery }) {
    latest = useProductListData({
      transport,
      activeFilters: createFilters(searchQuery),
      activeSort: "price",
    });
    return null;
  }

  try {
    await act(async () => {
      reactRoot.render(createElement(ProductListProbe, { searchQuery: "lamp" }));
    });
    const [firstQuery] = productQueries(transport);
    assert.match(firstQuery, /search=lamp/);
    assert.match(firstQuery, /minPrice=10/);
    assert.match(firstQuery, /maxPrice=40/);
    assert.match(firstQuery, /categoryIds=lighting/);
    assert.match(firstQuery, /sortBy=price/);
    assert.equal(latest.availableCategories[0].id, "lighting");
    assert.equal(latest.fetchedProducts[0].id, "lamp-01");
    assert.equal(latest.isFetchingProducts, false);

    await act(async () => {
      reactRoot.render(createElement(ProductListProbe, { searchQuery: "mug" }));
    });
    const queries = productQueries(transport);
    assert.equal(queries.length, 2);
    assert.match(queries[1], /search=mug/);
  } finally {
    await act(async () => {
      reactRoot.unmount();
    });
  }
});

test("a non-array category list and a products reply without items become empty lists", async () => {
  const transport = createListTransport({
    categories: { ok: true, categories: { id: "not-a-list" } },
    products: { ok: true, products: { total: 0 } },
  });
  const mounted = await mountProductList({
    transport,
    activeFilters: createFilters(""),
    activeSort: "",
  });

  try {
    assert.deepEqual(mounted.read().availableCategories, []);
    assert.deepEqual(mounted.read().fetchedProducts, []);
    assert.equal(mounted.read().productsLoadError, null);
  } finally {
    await mounted.unmount();
  }
});

test("a failed products read sets the load error and empties the list", async () => {
  await withQuietWarnings(async () => {
    const transport = createListTransport({
      categories: { ok: true, categories: [] },
      products: { ok: false, code: "request-failed" },
    });
    const failed = await mountProductList({
      transport,
      activeFilters: createFilters("lamp"),
      activeSort: "price",
    });

    try {
      assert.deepEqual(failed.read().fetchedProducts, []);
      assert.deepEqual(failed.read().productsLoadError, { ok: false, code: "request-failed" });
      assert.equal(failed.read().isFetchingProducts, false);
    } finally {
      await failed.unmount();
    }
  });
});

test("unmounting before the products reply arrives drops the late payload", async () => {
  let resolveProducts = () => {};
  const transport = {
    request(message) {
      if (message.event === "categories-list") {
        return Promise.resolve({ ok: true, categories: [] });
      }
      return new Promise((resolve) => {
        resolveProducts = () => resolve({ ok: true, products: { items: [{ id: "late-product" }] } });
      });
    },
  };

  const mounted = await mountProductList({
    transport,
    activeFilters: createFilters("lamp"),
    activeSort: "",
  });

  await mounted.unmount();
  await act(async () => {
    resolveProducts();
    await Promise.resolve();
  });
  assert.deepEqual(mounted.read().fetchedProducts, []);
});

test("a failed categories read leaves categories empty and products still load", async () => {
  await withQuietWarnings(async () => {
    const transport = createListTransport({
      categories: { ok: false, code: "request-failed" },
      products: { ok: true, products: { items: [{ id: "lamp-01" }] } },
    });
    const mounted = await mountProductList({
      transport,
      activeFilters: createFilters(""),
      activeSort: "",
    });

    try {
      assert.deepEqual(mounted.read().availableCategories, []);
      assert.equal(mounted.read().fetchedProducts[0].id, "lamp-01");
      assert.equal(mounted.read().productsLoadError, null);
    } finally {
      await mounted.unmount();
    }
  });
});
