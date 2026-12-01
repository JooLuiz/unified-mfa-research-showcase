/**
 * Verifies the catalog read use cases.
 * Role: Calls each catalog function with an in-memory store and checks the returned records and codes.
 * Not in this file: HTTP status mapping (src/routes/catalogRoutes.test.js).
 * Key dependencies: node:test; src/domain/catalog.js; test/invokeRouter.js.
 * See also: src/domain/catalog.js.
 */

const assert = require("node:assert/strict");
const test = require("node:test");
const {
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
} = require("./catalog");
const { createMemoryJsonStore } = require("../../test/invokeRouter");

const products = [
  { id: "p-01", name: "Desk Lamp", price: 30, stock: 4, categoryId: "c-light" },
  { id: "p-02", name: "Armchair", price: 120, stock: 2, categoryId: "c-seat" },
  { id: "p-03", name: "Bookshelf", price: 80, stock: 1, categoryId: "c-storage" },
];

function createStore() {
  return createMemoryJsonStore({
    "products.json": products,
    "carts.json": [{ userId: "u-1", items: [{ productId: "p-01", quantity: 1 }] }],
    "categories.json": [{ id: "c-light", name: "Lighting" }],
    "showcases.json": [{ id: "s-01", productIds: ["p-01"] }],
    "banners.json": [{ id: "b-01", title: "Sale" }],
  });
}

async function listNames(jsonStore, query) {
  const outcome = await listProducts({ jsonStore, query });
  return outcome.result.items.map((product) => product.name);
}

test("listProducts returns every product with its live availability", async () => {
  const outcome = await listProducts({ jsonStore: createStore() });

  assert.equal(outcome.ok, true);
  assert.equal(outcome.result.total, 3);
  assert.equal(outcome.result.items.find((product) => product.id === "p-01").available, 3);
});

test("listProducts filters by search, price, ids, and category", async () => {
  const jsonStore = createStore();

  assert.deepEqual(await listNames(jsonStore, { search: "lamp" }), ["Desk Lamp"]);
  assert.deepEqual(await listNames(jsonStore, { search: "P-02" }), ["Armchair"]);
  assert.deepEqual(await listNames(jsonStore, { minPrice: "50", maxPrice: "100" }), ["Bookshelf"]);
  assert.deepEqual(await listNames(jsonStore, { ids: "p-01, p-03", minPrice: "x" }), [
    "Desk Lamp",
    "Bookshelf",
  ]);
  assert.deepEqual(await listNames(jsonStore, { categoryIds: "c-seat" }), ["Armchair"]);
});

test("listProducts sorts by price or name and keeps stored order for an unknown sort", async () => {
  const jsonStore = createStore();

  assert.deepEqual(await listNames(jsonStore, { sortBy: "price-asc" }), [
    "Desk Lamp",
    "Bookshelf",
    "Armchair",
  ]);
  assert.deepEqual(await listNames(jsonStore, { sortBy: "price-desc" }), [
    "Armchair",
    "Bookshelf",
    "Desk Lamp",
  ]);
  assert.deepEqual(await listNames(jsonStore, { sortBy: "name-asc" }), [
    "Armchair",
    "Bookshelf",
    "Desk Lamp",
  ]);
  assert.deepEqual(await listNames(jsonStore, { sortBy: "other" }), [
    "Desk Lamp",
    "Armchair",
    "Bookshelf",
  ]);
});

test("product reads fail with products-unavailable when the products file cannot be read", async () => {
  const jsonStore = createMemoryJsonStore({});
  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    assert.deepEqual(await listProducts({ jsonStore }), {
      ok: false,
      code: PRODUCTS_UNAVAILABLE_CODE,
    });
    assert.deepEqual(await getProduct({ jsonStore, productId: "p-01" }), {
      ok: false,
      code: PRODUCTS_UNAVAILABLE_CODE,
    });
  } finally {
    console.error = originalConsoleError;
  }
});

test("getProduct returns one product or product-not-found", async () => {
  const jsonStore = createStore();

  const found = await getProduct({ jsonStore, productId: "p-02" });
  assert.equal(found.result.name, "Armchair");
  assert.equal(found.result.available, 2);
  assert.deepEqual(await getProduct({ jsonStore, productId: "missing" }), {
    ok: false,
    code: PRODUCT_NOT_FOUND_CODE,
  });
});

test("categories, showcases, and banners list their stored records", async () => {
  const jsonStore = createStore();

  assert.deepEqual(await listCategories({ jsonStore }), {
    ok: true,
    result: [{ id: "c-light", name: "Lighting" }],
  });
  assert.deepEqual(await listShowcases({ jsonStore }), {
    ok: true,
    result: [{ id: "s-01", productIds: ["p-01"] }],
  });
  assert.deepEqual(await listBanners({ jsonStore }), {
    ok: true,
    result: [{ id: "b-01", title: "Sale" }],
  });
});

test("getShowcase and getBanner return one record or a not-found code", async () => {
  const jsonStore = createStore();

  assert.deepEqual(await getShowcase({ jsonStore, showcaseId: "s-01" }), {
    ok: true,
    result: { id: "s-01", productIds: ["p-01"] },
  });
  assert.deepEqual(await getShowcase({ jsonStore, showcaseId: "s-99" }), {
    ok: false,
    code: SHOWCASE_NOT_FOUND_CODE,
  });
  assert.deepEqual(await getBanner({ jsonStore, bannerId: "b-01" }), {
    ok: true,
    result: { id: "b-01", title: "Sale" },
  });
  assert.deepEqual(await getBanner({ jsonStore, bannerId: "b-99" }), {
    ok: false,
    code: BANNER_NOT_FOUND_CODE,
  });
});
