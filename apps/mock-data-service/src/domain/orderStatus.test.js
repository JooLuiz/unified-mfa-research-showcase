const test = require("node:test");
const assert = require("node:assert/strict");
const {
  FORBIDDEN_TRANSITION,
  INVALID_TRANSITION,
  normalizeOrderItems,
  readOrderStatus,
  resolveTransition,
} = require("./orderStatus");

test("orders without a status count as placed", () => {
  assert.equal(readOrderStatus({}), "placed");
  assert.equal(readOrderStatus({ status: "shipped" }), "shipped");
});

test("customer may only request cancellation of a placed order", () => {
  assert.deepEqual(resolveTransition({}, "cancellation-requested", "customer"), {
    ok: true,
    restock: false,
  });
  assert.equal(resolveTransition({}, "shipped", "customer").code, FORBIDDEN_TRANSITION);
  assert.equal(
    resolveTransition({ status: "shipped" }, "cancellation-requested", "customer").code,
    INVALID_TRANSITION,
  );
});

test("admin transitions follow the lifecycle and cancelling restocks", () => {
  assert.deepEqual(resolveTransition({}, "cancelled", "admin"), { ok: true, restock: true });
  assert.equal(resolveTransition({ status: "shipped" }, "delivered", "admin").ok, true);
  assert.deepEqual(
    resolveTransition({ status: "cancellation-requested" }, "cancelled", "admin"),
    { ok: true, restock: true },
  );
  assert.deepEqual(
    resolveTransition({ status: "cancellation-requested" }, "placed", "admin"),
    { ok: true, restock: false },
  );
  assert.equal(resolveTransition({ status: "delivered" }, "cancelled", "admin").code, INVALID_TRANSITION);
  assert.equal(resolveTransition({}, "bogus", "admin").code, INVALID_TRANSITION);
});

test("normalizeOrderItems rejects bad quantities and merges repeated products", () => {
  assert.equal(normalizeOrderItems([{ productId: "p-03", quantity: -50 }]), null);
  assert.equal(normalizeOrderItems([{ productId: "p-03", quantity: "abc" }]), null);
  assert.equal(normalizeOrderItems([{ productId: "p-03", quantity: 1.5 }]), null);
  assert.equal(normalizeOrderItems([{ quantity: 1 }]), null);
  assert.equal(normalizeOrderItems([]), null);
  assert.deepEqual(
    normalizeOrderItems([
      { productId: "p-03", quantity: 2 },
      { productId: "p-01", quantity: 1 },
      { productId: "p-03", quantity: 2 },
    ]),
    [
      { productId: "p-03", quantity: 4 },
      { productId: "p-01", quantity: 1 },
    ],
  );
});

test("built-in object names are not statuses", () => {
  assert.equal(resolveTransition({}, "constructor", "admin").code, INVALID_TRANSITION);
  assert.equal(resolveTransition({}, "toString", "customer").code, INVALID_TRANSITION);
  assert.equal(resolveTransition({}, 42, "admin").code, INVALID_TRANSITION);
  assert.equal(readOrderStatus({ status: "toString" }), "placed");
});
