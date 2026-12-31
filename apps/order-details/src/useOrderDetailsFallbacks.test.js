/**
 * Verifies order-details composable fallbacks: unreadable paths, no transport, failed and replaced
 *   loads, the admin actor, and status actions.
 * Role: Locks the order state a page renders from when inputs are missing or a read fails.
 * Not in this file: The happy-path load and customer status updates (see useOrderDetails.test.js), or how a
 *   rejected status change reaches the user (each branch routes it differently; e2e IR-ADMIN-07 covers it).
 * Key dependencies: node:test; vue; src/useOrderDetails.js; @shared/order-status-events;
 *   test/support/createRecordingTransport.js; test/support/mountVueComponent.js.
 * See also: src/useOrderDetails.js.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { startAdminOrderStatusStream, stopAdminOrderStatusStream } from "@shared/order-status-events";
import { createRecordingTransport } from "../../../test/support/createRecordingTransport.js";
import "../../../test/support/installBrowserGlobals.js";
import { loadAppModule } from "../../../test/support/loadAppModule.js";
import { mountVueComposable } from "../../../test/support/mountVueComponent.js";

const { nextTick } = await import("vue");
const { useOrderDetails } = await loadAppModule(new URL("./useOrderDetails.js", import.meta.url).href);

/** Lets pending request promises settle and Vue flush. */
async function flushRequests() {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await nextTick();
}

/**
 * Runs one test on a page path with console.warn silenced, then restores both.
 *
 * @param {string} pathname - Page path.
 * @param {() => Promise<void>} run - Test body.
 * @returns {Promise<void>}
 */
async function withPage(pathname, run) {
  const originalWarn = console.warn;
  console.warn = () => {};
  window.location.pathname = pathname;
  try {
    await run();
  } finally {
    window.location.pathname = "/";
    console.warn = originalWarn;
  }
}

for (const pathname of ["", "/order-details/%E0%A4%A"]) {
  test(`the unreadable path "${pathname}" reports a missing order id`, async () => {
    await withPage(pathname, async () => {
      const mounted = mountVueComposable(useOrderDetails, { transport: createRecordingTransport() });
      try {
        await flushRequests();
        assert.equal(mounted.read().isMissingOrderId.value, true);
        assert.equal(mounted.read().orderData.value, null);
      } finally {
        mounted.unmount();
      }
    });
  });
}

test("no transport and no provided order leaves the order empty", async () => {
  await withPage("/order-details/order-01", async () => {
    const mounted = mountVueComposable(useOrderDetails, {});
    try {
      await flushRequests();
      assert.equal(mounted.read().orderData.value, null);
      assert.equal(mounted.read().isMissingOrderId.value, false);
      assert.equal(mounted.read().actor, "customer");
    } finally {
      mounted.unmount();
    }
  });
});

test("a rejected order read keeps its code and leaves the order empty", async () => {
  const transport = createRecordingTransport({ requestReply: { ok: false, code: "forbidden" } });
  await withPage("/order-details/order-01", async () => {
    const mounted = mountVueComposable(useOrderDetails, { transport });
    try {
      await flushRequests();
      assert.equal(mounted.read().loadError.value.code, "forbidden");
      assert.equal(mounted.read().orderData.value, null);
      assert.equal(mounted.read().isLoading.value, false);
    } finally {
      mounted.unmount();
    }
  });
});

test("a new transport ignores the pending load and shows the new reply", async () => {
  const pendingTransport = { request: () => new Promise(() => {}) };
  const nextTransport = createRecordingTransport({
    requestReply: { ok: true, order: { id: "order-01", status: "shipped" } },
  });
  await withPage("/order-details/order-01", async () => {
    const mounted = mountVueComposable(useOrderDetails, { transport: pendingTransport });
    try {
      await flushRequests();
      mounted.state.transport = nextTransport;
      await nextTick();
      await flushRequests();
      assert.equal(mounted.read().orderData.value.status, "shipped");
      assert.equal(mounted.read().isLoading.value, false);
    } finally {
      mounted.unmount();
    }
  });
});

test("an admin view hears admin status changes for the shown order", async () => {
  const transport = createRecordingTransport();
  await withPage("/", async () => {
    startAdminOrderStatusStream(transport);
    const mounted = mountVueComposable(useOrderDetails, {
      actor: "admin",
      order: { id: "order-01", status: "placed" },
    });
    try {
      assert.equal(mounted.read().actor, "admin");
      transport.deliver("orders", "status-changed", { orderId: "order-01", status: "shipped" });
      assert.equal(mounted.read().orderData.value.status, "shipped");
    } finally {
      mounted.unmount();
      stopAdminOrderStatusStream();
    }
  });
});

test("a status action needs a transport, applies an accepted change, and keeps the order after a rejection", async () => {
  const order = { id: "order-01", status: "placed" };
  const transport = createRecordingTransport({
    requestReplies: [
      { ok: true, order: { ...order, status: "cancellation-requested" } },
      { ok: false, code: "order-status-transition-invalid" },
      { ok: false, code: "order-status-transition-invalid" },
    ],
  });
  await withPage("/", async () => {
    const detached = mountVueComposable(useOrderDetails, { order });
    const shopper = mountVueComposable(useOrderDetails, {
      order,
      transport,
    });
    const quietShopper = mountVueComposable(useOrderDetails, { order, transport });
    try {
      await detached.read().applyStatusAction("cancellation-requested");
      assert.equal(detached.read().orderData.value.status, "placed");

      await shopper.read().applyStatusAction("cancellation-requested");
      assert.equal(shopper.read().orderData.value.status, "cancellation-requested");

      await shopper.read().applyStatusAction("cancellation-requested");
      assert.equal(shopper.read().orderData.value.status, "cancellation-requested");

      await quietShopper.read().applyStatusAction("cancellation-requested");
      assert.equal(quietShopper.read().orderData.value.status, "placed");
    } finally {
      detached.unmount();
      shopper.unmount();
      quietShopper.unmount();
    }
  });
});
