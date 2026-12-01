/**
 * Verifies the product list reads send the active filters and return the transport outcome.
 * Role: Locks loadCategories and loadFilteredProducts outcomes and the products query they send.
 * Not in this file: The product grid or how the transport carries the read.
 * Key dependencies: node:test; src/productListApi.js; test/support/createRecordingTransport.js.
 * See also: src/productListApi.js.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { loadAppModule } from "../../../test/support/loadAppModule.js";
import { createRecordingTransport } from "../../../test/support/createRecordingTransport.js";

const { loadCategories, loadFilteredProducts } = await loadAppModule(
  new URL("./productListApi.js", import.meta.url).href,
);

test("product list reads return the outcome and send the filters as a products query", async () => {
  const transport = createRecordingTransport({
    requestRoutes: {
      "catalog:categories-list": { ok: true, categories: [{ id: "cat-lighting" }] },
      "catalog:products-list": { ok: true, products: { total: 1, items: [{ id: "p-01" }] } },
    },
  });

  const categories = await loadCategories(transport);
  const filters = { searchQuery: "lamp", minPrice: "", maxPrice: "", categoryIds: [] };
  const products = await loadFilteredProducts(transport, filters, "price");
  await loadFilteredProducts(
    transport,
    { searchQuery: "", minPrice: "", maxPrice: "", categoryIds: [] },
    "",
  );

  assert.equal(categories.categories[0].id, "cat-lighting");
  assert.equal(products.products.items[0].id, "p-01");
  assert.match(transport.published[1].payload.query, /search=lamp/);
  assert.match(transport.published[1].payload.query, /sortBy=price/);
  assert.equal(transport.published[2].payload.query, "");
});

test("a rejected read reaches the caller as a failed outcome", async () => {
  const transport = createRecordingTransport({ requestReply: { ok: false, code: "request-failed" } });

  assert.deepEqual(await loadCategories(transport), { ok: false, code: "request-failed" });
  assert.deepEqual(
    await loadFilteredProducts(transport, { searchQuery: "", minPrice: "", maxPrice: "", categoryIds: [] }, ""),
    { ok: false, code: "request-failed" },
  );
});

