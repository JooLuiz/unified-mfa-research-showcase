/**
 * Verifies the in-memory page bus that minimal/main uses as the local half of the shell transport.
 * Role: Locks delivery by topic and event, unsubscribe, dropped distributed messages, bus isolation,
 *   and subscriber error isolation.
 * Not in this file: Which contracts a shell routes to the bus (apps/*-shell/src/events/eventBus.test.js).
 * Key dependencies: node:test; src/createPageEvents.js.
 * See also: src/createPageEvents.js.
 * Note: Exists only on minimal/main, where createPageEvents is an in-memory bus.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { createPageEvents, isPageContract } from "./createPageEvents.js";

test("a message reaches only the subscribers of its topic and event", () => {
  const bus = createPageEvents();
  const received = [];
  bus.subscribe("catalog", "product-opened", (message) => received.push(["opened", message.payload]));
  bus.subscribe("catalog", "filters-applied", (message) => received.push(["filters", message.payload]));

  bus.publish({ topic: "catalog", event: "product-opened", payload: { productId: "mug" } });

  assert.deepEqual(received, [["opened", { productId: "mug" }]]);
});

test("unsubscribe stops delivery to that subscriber only", () => {
  const bus = createPageEvents();
  const received = [];
  const unsubscribe = bus.subscribe("cart", "changed", () => received.push("first"));
  bus.subscribe("cart", "changed", () => received.push("second"));

  unsubscribe();
  bus.publish({ topic: "cart", event: "changed" });

  assert.deepEqual(received, ["second"]);
});

test("a distributed message is dropped", () => {
  const bus = createPageEvents();
  const received = [];
  bus.subscribe("cart", "changed", () => received.push("delivered"));

  bus.publish({ topic: "cart", event: "changed", scope: "distributed" });

  assert.deepEqual(received, []);
});

test("two buses do not share subscribers", async () => {
  const firstBus = createPageEvents();
  const secondBus = createPageEvents();
  const received = [];
  firstBus.subscribe("auth", "session-changed", () => received.push("first"));

  secondBus.publish({ topic: "auth", event: "session-changed" });

  assert.deepEqual(received, []);
  await firstBus.whenConnected();
});

test("a throwing subscriber does not stop the others", () => {
  const bus = createPageEvents();
  const received = [];
  const originalWarn = console.warn;
  const warnings = [];
  console.warn = (...args) => warnings.push(args);
  try {
    bus.subscribe("community", "post-liked", () => {
      throw new Error("boom");
    });
    bus.subscribe("community", "post-liked", (message) => received.push(message.payload));

    bus.publish({ topic: "community", event: "post-liked", payload: { postId: "p1" } });
  } finally {
    console.warn = originalWarn;
  }

  assert.deepEqual(received, [{ postId: "p1" }]);
  assert.equal(warnings.length, 1);
});

test("page contracts are catalog, community, checkout, cart line, and account save intents", () => {
  assert.equal(isPageContract("catalog", "anything"), true);
  assert.equal(isPageContract("cart", "item-add-requested"), true);
  assert.equal(isPageContract("cart", "changed"), false);
  assert.equal(isPageContract("account", "profile-save-requested"), true);
  assert.equal(isPageContract("account", "update"), false);
});
