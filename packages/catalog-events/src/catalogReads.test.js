/**
 * Verifies catalog reads on an injected transport.
 * Role: Locks each read's topic, event, and payload, and that the transport outcome reaches the caller.
 * Not in this file: How a transport carries the request.
 * Key dependencies: node:test; src/catalogReads.js; test/support/createRecordingTransport.js.
 * See also: src/catalogReads.js.
 */

import assert from "node:assert/strict";
import test from "node:test";
import {
  requestBanner,
  requestBanners,
  requestCategories,
  requestProduct,
  requestProducts,
  requestShowcase,
  requestShowcases,
} from "./catalogReads.js";
import { createRecordingTransport } from "../../../test/support/createRecordingTransport.js";

test("each catalog read sends its request and resolves the transport outcome", async () => {
  const transport = createRecordingTransport({
    requestRoutes: {
      "catalog:product-get": (payload) => ({ ok: true, product: { id: payload.productId } }),
      "catalog:banner-get": { ok: false, code: "not-found" },
    },
  });

  assert.deepEqual(await requestProduct(transport, "p-01"), { ok: true, product: { id: "p-01" } });
  assert.deepEqual(await requestBanner(transport, "b-99"), { ok: false, code: "not-found" });
  await requestProducts(transport, "search=lamp");
  await requestProducts(transport);
  await requestCategories(transport);
  await requestShowcases(transport);
  await requestShowcase(transport, "s-01");
  await requestBanners(transport);

  assert.deepEqual(transport.published, [
    { topic: "catalog", event: "product-get", payload: { productId: "p-01" } },
    { topic: "catalog", event: "banner-get", payload: { bannerId: "b-99" } },
    { topic: "catalog", event: "products-list", payload: { query: "search=lamp" } },
    { topic: "catalog", event: "products-list", payload: { query: "" } },
    { topic: "catalog", event: "categories-list", payload: {} },
    { topic: "catalog", event: "showcases-list", payload: {} },
    { topic: "catalog", event: "showcase-get", payload: { showcaseId: "s-01" } },
    { topic: "catalog", event: "banners-list", payload: {} },
  ]);
});
