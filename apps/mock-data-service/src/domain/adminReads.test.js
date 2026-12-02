/**
 * Verifies the admin read use cases.
 * Role: Calls the admin order and post reads with an in-memory store and checks the admin check,
 *   embedded users, ordering, and failure codes.
 * Not in this file: HTTP status mapping (src/routes/adminRoutes.test.js).
 * Key dependencies: node:test; src/domain/adminReads.js; test/invokeRouter.js.
 * See also: src/domain/adminReads.js.
 */

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  getOrderForAdmin,
  listAllOrdersForAdmin,
  listAllPostsForAdmin,
} = require("./adminReads");
const {
  ADMIN_REQUIRED_CODE,
  ORDER_NOT_FOUND_CODE,
  USER_NOT_FOUND_CODE,
} = require("./useCaseCodes");
const { createMemoryJsonStore } = require("../../test/invokeRouter");

function createStore() {
  return createMemoryJsonStore({
    "users.json": [
      { id: "u-admin", username: "root", role: "admin", password: "secret" },
      { id: "u-1", username: "ada", role: "customer", password: "secret" },
    ],
    "orders.json": [
      { id: "o-old", userId: "u-1", placedAt: "2026-01-01T00:00:00.000Z" },
      { id: "o-new", userId: "u-gone", placedAt: "2026-02-01T00:00:00.000Z" },
    ],
    "posts.json": [
      { id: "p-old", authorId: "u-1", createdAt: "2026-01-01T00:00:00.000Z" },
      { id: "p-new", authorId: "u-admin", createdAt: "2026-02-01T00:00:00.000Z" },
    ],
    "postLikes.json": [{ postId: "p-old", userId: "u-admin" }],
  });
}

test("listAllOrdersForAdmin lists every order newest first with its public customer", async () => {
  const outcome = await listAllOrdersForAdmin({ jsonStore: createStore(), userId: "u-admin" });

  assert.equal(outcome.result.total, 2);
  assert.deepEqual(outcome.result.items.map((order) => order.id), ["o-new", "o-old"]);
  assert.equal(outcome.result.items[0].customer, null);
  assert.equal(outcome.result.items[1].customer.username, "ada");
  assert.equal(outcome.result.items[1].customer.password, undefined);
});

test("getOrderForAdmin reads any order with its customer", async () => {
  const outcome = await getOrderForAdmin({
    jsonStore: createStore(),
    userId: "u-admin",
    orderId: "o-old",
  });

  assert.equal(outcome.result.id, "o-old");
  assert.equal(outcome.result.customer.username, "ada");
});

test("getOrderForAdmin rejects an unknown order", async () => {
  assert.deepEqual(
    await getOrderForAdmin({ jsonStore: createStore(), userId: "u-admin", orderId: "missing" }),
    { ok: false, code: ORDER_NOT_FOUND_CODE },
  );
});

test("listAllPostsForAdmin lists every post newest first with authors and like counts", async () => {
  const outcome = await listAllPostsForAdmin({ jsonStore: createStore(), userId: "u-admin" });

  assert.deepEqual(outcome.result.items.map((post) => post.id), ["p-new", "p-old"]);
  assert.equal(outcome.result.items[1].author.username, "ada");
  assert.equal(outcome.result.items[1].likes, 1);
});

test("admin reads reject a customer and an unknown caller", async () => {
  assert.deepEqual(await listAllOrdersForAdmin({ jsonStore: createStore(), userId: "u-1" }), {
    ok: false,
    code: ADMIN_REQUIRED_CODE,
  });
  assert.deepEqual(await listAllPostsForAdmin({ jsonStore: createStore(), userId: "u-gone" }), {
    ok: false,
    code: USER_NOT_FOUND_CODE,
  });
});
