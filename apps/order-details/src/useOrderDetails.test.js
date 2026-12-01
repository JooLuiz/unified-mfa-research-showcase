/**
 * Verifies the order-details composable state a shopper's page renders from.
 * Role: Locks order-id parsing, the provided-order shortcut, status updates for the shown order only,
 *   ignoring a reply after unmount, and the order read through the host transport.
 * Not in this file: Rendering (src/OrderDetailsView.js) or status writes.
 * Key dependencies: node:test; vue; src/useOrderDetails.js; @shared/order-status-events;
 *   test/support/createRecordingTransport.js.
 * See also: src/useOrderDetails.js; src/order-details-utils.test.js.
 */

import assert from "node:assert/strict";
import test from "node:test";
import {
  startCustomerOrderStatusStream,
  stopCustomerOrderStatusStream,
} from "@shared/order-status-events";
import { createRecordingTransport } from "../../../test/support/createRecordingTransport.js";
import "../../../test/support/installBrowserGlobals.js";
import { installDomDocument } from "../../../test/support/installDomDocument.js";
import { loadAppModule } from "../../../test/support/loadAppModule.js";
import { mountVueComposable } from "../../../test/support/mountVueComponent.js";

installDomDocument();
const { nextTick } = await import("vue");
const { useOrderDetails } = await loadAppModule(
  new URL("./useOrderDetails.js", import.meta.url).href,
);

/**
 * Mounts a probe component that runs the composable.
 *
 * @param {object} props - Composable props.
 * @returns {{ read: () => object, state: object, unmount: () => void }} Latest composable result, reactive props, and unmount.
 */
function mountOrderDetails(props) {
  return mountVueComposable(useOrderDetails, props);
}

/** Lets pending request promises settle and Vue flush. */
async function flushRequests() {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await nextTick();
}

/**
 * Runs one test on a page path, then restores the path.
 *
 * @param {string} pathname - Page path.
 * @param {() => Promise<void>} run - Test body.
 * @returns {Promise<void>}
 */
async function withPath(pathname, run) {
  window.location.pathname = pathname;
  try {
    await run();
  } finally {
    window.location.pathname = "/";
  }
}

for (const pathname of ["/orders/order-01", "/order-details/a/b"]) {
  test(`the path ${pathname} reports a missing order id and sends no request`, async () => {
    const transport = createRecordingTransport();
    await withPath(pathname, async () => {
      const mounted = mountOrderDetails({ transport });
      try {
        await flushRequests();
        assert.equal(mounted.read().isMissingOrderId.value, true);
        assert.equal(mounted.read().orderData.value, null);
        assert.deepEqual(transport.published, []);
      } finally {
        mounted.unmount();
      }
    });
  });
}

test("a provided order is shown without a request", async () => {
  const transport = createRecordingTransport();
  const order = { id: "order-01", status: "placed" };
  await withPath("/order-details/order-01", async () => {
    const mounted = mountOrderDetails({ transport, order });
    try {
      await flushRequests();
      assert.deepEqual(mounted.read().orderData.value, order);
      assert.equal(mounted.read().isMissingOrderId.value, false);
      assert.deepEqual(transport.published, []);
    } finally {
      mounted.unmount();
    }
  });
});

test("a status change for another order leaves the shown order unchanged", async () => {
  const transport = createRecordingTransport();
  await withPath("/", async () => {
    startCustomerOrderStatusStream(transport);
    const mounted = mountOrderDetails({ order: { id: "order-01", status: "placed" } });
    try {
      transport.deliver("orders", "status-changed", { orderId: "order-99", status: "shipped" });
      assert.equal(mounted.read().orderData.value.status, "placed");

      transport.deliver("orders", "status-changed", { orderId: "order-01", status: "shipped" });
      assert.equal(mounted.read().orderData.value.status, "shipped");
    } finally {
      mounted.unmount();
      stopCustomerOrderStatusStream();
    }
  });
});

test("an order reply that arrives after unmount changes nothing", async () => {
  let resolveOrder = () => {};
  const transport = {
    request() {
      return new Promise((resolve) => {
        resolveOrder = resolve;
      });
    },
  };
  await withPath("/order-details/order-01", async () => {
    const mounted = mountOrderDetails({ transport });
    await flushRequests();
    assert.equal(mounted.read().isLoading.value, true);

    mounted.unmount();
    resolveOrder({ ok: true, order: { id: "order-01", status: "placed" } });
    await flushRequests();
    assert.equal(mounted.read().orderData.value, null);
  });
});

test("the order in the path is read through the host transport", async () => {
  const transport = createRecordingTransport({
    requestReply: { ok: true, order: { id: "order-01", status: "placed" } },
  });
  await withPath("/order-details/order-01", async () => {
    const mounted = mountOrderDetails({ transport });
    try {
      await flushRequests();
      assert.deepEqual(transport.published, [
        { topic: "orders", event: "get", payload: { orderId: "order-01" } },
      ]);
      assert.equal(mounted.read().orderData.value.id, "order-01");
      assert.equal(mounted.read().isLoading.value, false);
    } finally {
      mounted.unmount();
    }
  });
});
