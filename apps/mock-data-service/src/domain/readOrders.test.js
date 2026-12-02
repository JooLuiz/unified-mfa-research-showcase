/**
 * Verifies the order read use cases.
 * Role: Calls listOrdersForUser and getOrderForUser with an in-memory store and checks ownership,
 *   admin access, and failure codes.
 * Not in this file: HTTP status mapping (src/routes/orderRoutes.test.js).
 * Key dependencies: node:test; src/domain/readOrders.js; test/invokeRouter.js.
 * See also: src/domain/readOrders.js.
 */

const assert = require("node:assert/strict");
const test = require("node:test");
const { getOrderForUser, listOrdersForUser } = require("./readOrders");
const {
  FORBIDDEN_CODE,
  ORDER_NOT_FOUND_CODE,
  USER_NOT_FOUND_CODE,
} = require("./useCaseCodes");
const { createMemoryJsonStore } = require("../../test/invokeRouter");

function createStore() {
  return createMemoryJsonStore({
    "users.json": [
      { id: "u-1", username: "ada", role: "customer" },
      { id: "u-2", username: "bob", role: "customer" },
      { id: "u-admin", username: "root", role: "admin" },
    ],
    "orders.json": [
      { id: "o-1", userId: "u-1" },
      { id: "o-2", userId: "u-2" },
      { id: "o-3", userId: "u-1" },
    ],
  });
}

test("listOrdersForUser returns only the caller's orders", async () => {
  const outcome = await listOrdersForUser({ jsonStore: createStore(), userId: "u-1" });

  assert.equal(outcome.result.total, 2);
  assert.deepEqual(outcome.result.items.map((order) => order.id), ["o-1", "o-3"]);
});

test("listOrdersForUser returns an empty list when no orders file exists", async () => {
  const outcome = await listOrdersForUser({
    jsonStore: createMemoryJsonStore({}),
    userId: "u-1",
  });

  assert.deepEqual(outcome, { ok: true, result: { total: 0, items: [] } });
});

test("getOrderForUser returns an order the caller owns", async () => {
  const outcome = await getOrderForUser({ jsonStore: createStore(), userId: "u-1", orderId: "o-1" });

  assert.deepEqual(outcome, { ok: true, result: { id: "o-1", userId: "u-1" } });
});

test("getOrderForUser lets an admin read any order", async () => {
  const outcome = await getOrderForUser({
    jsonStore: createStore(),
    userId: "u-admin",
    orderId: "o-2",
  });

  assert.equal(outcome.result.id, "o-2");
});

test("getOrderForUser rejects another user's order", async () => {
  assert.deepEqual(
    await getOrderForUser({ jsonStore: createStore(), userId: "u-1", orderId: "o-2" }),
    { ok: false, code: FORBIDDEN_CODE },
  );
});

test("getOrderForUser rejects an unknown order", async () => {
  assert.deepEqual(
    await getOrderForUser({ jsonStore: createStore(), userId: "u-1", orderId: "missing" }),
    { ok: false, code: ORDER_NOT_FOUND_CODE },
  );
});

test("getOrderForUser rejects an unknown caller", async () => {
  assert.deepEqual(
    await getOrderForUser({ jsonStore: createStore(), userId: "u-gone", orderId: "o-1" }),
    { ok: false, code: USER_NOT_FOUND_CODE },
  );
});
