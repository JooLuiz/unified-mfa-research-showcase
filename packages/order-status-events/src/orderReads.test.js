/**
 * Verifies order reads on an injected transport.
 * Role: Locks each read's topic, event, and payload, and that the transport outcome reaches the caller.
 * Not in this file: How a transport carries the request.
 * Key dependencies: node:test; src/orderReads.js; test/support/createRecordingTransport.js.
 * See also: src/orderReads.js.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { requestOrder, requestOrders } from "./orderReads.js";
import { createRecordingTransport } from "../../../test/support/createRecordingTransport.js";

test("order reads send their request and resolve the transport outcome", async () => {
  const transport = createRecordingTransport({
    requestRoutes: {
      "orders:list": { ok: true, orders: { items: [] } },
      "orders:get": { ok: false, code: "forbidden" },
    },
  });

  assert.deepEqual(await requestOrders(transport), { ok: true, orders: { items: [] } });
  assert.deepEqual(await requestOrder(transport, "ord-1"), { ok: false, code: "forbidden" });
  assert.deepEqual(transport.published, [
    { topic: "orders", event: "list", payload: {} },
    { topic: "orders", event: "get", payload: { orderId: "ord-1" } },
  ]);
});
