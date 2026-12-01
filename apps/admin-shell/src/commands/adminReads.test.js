/**
 * Verifies the admin table reads on an injected transport.
 * Role: Locks each read's topic, event, and payload, and that the transport outcome reaches the caller.
 * Not in this file: How the admin shell transport carries the request.
 * Key dependencies: node:test; src/commands/adminReads.js; test/support/loadAppModule.js;
 *   test/support/createRecordingTransport.js.
 * See also: src/commands/adminReads.js.
 */

import assert from "node:assert/strict";
import test from "node:test";
import "../../../../test/support/installBrowserGlobals.js";
import { loadAppModule } from "../../../../test/support/loadAppModule.js";
import { createRecordingTransport } from "../../../../test/support/createRecordingTransport.js";

const { requestAdminOrders, requestAdminPosts } = await loadAppModule(
  new URL("./adminReads.js", import.meta.url).href,
);

test("admin table reads send their request and resolve the transport outcome", async () => {
  const transport = createRecordingTransport({
    requestRoutes: {
      "admin-orders:list": { ok: true, orders: { total: 1, items: [{ id: "ord-1" }] } },
      "admin-posts:list": { ok: false, code: "forbidden" },
    },
  });

  assert.deepEqual(await requestAdminOrders(transport), {
    ok: true,
    orders: { total: 1, items: [{ id: "ord-1" }] },
  });
  assert.deepEqual(await requestAdminPosts(transport), { ok: false, code: "forbidden" });
  assert.deepEqual(transport.published, [
    { topic: "admin-orders", event: "list", payload: {} },
    { topic: "admin-posts", event: "list", payload: {} },
  ]);
});
