/**
 * Tests the live events published by the post, order and cart routes.
 * Role: Runs each router on an ephemeral port with an in-memory JSON store and a recording hub.
 * Not in this file: Hub delivery rules (src/infrastructure/eventHub.test.js).
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { createPostRouter } = require("./postRoutes");
const { createOrderRouter } = require("./orderRoutes");
const { createCartRouter, normalizeSourceTabId } = require("./cartRoutes");
const { PUBLIC_CHANNELS } = require("./eventRoutes");
const { createStockLedger } = require("../domain/stockLedger");

const USERS = [
  { id: "u-01", username: "ana", fullName: "Ana", role: "customer" },
  { id: "u-09", username: "admin", fullName: "Admin", role: "admin" },
];
const AUTH = { Authorization: "Bearer mock-token.u-01.1700000000000" };

function createMemoryStore(initialFiles = {}) {
  const files = { "users.json": USERS, ...structuredClone(initialFiles) };
  return {
    files,
    async readJsonFile(name) {
      if (!(name in files)) {
        throw new Error(`Missing ${name}`);
      }
      return structuredClone(files[name]);
    },
    async readJsonFileWithDefault(name, defaultValue) {
      return name in files ? structuredClone(files[name]) : defaultValue;
    },
    async writeJsonFile(name, data) {
      files[name] = structuredClone(data);
    },
  };
}

function createRecordingHub() {
  const published = [];
  return { published, publish: (message) => published.push(message) };
}

async function withRouter(router, run) {
  const app = express();
  app.use(express.json());
  app.use("/api", router);
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    await run(`http://127.0.0.1:${server.address().port}/api`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function jsonRequest(method, body) {
  return { method, headers: { ...AUTH, "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

test("the posts channel is public", () => {
  assert.ok(PUBLIC_CHANNELS.has("posts"));
});

test("POST /posts publishes post.created on the posts channel", async () => {
  const jsonStore = createMemoryStore({ "posts.json": [] });
  const eventHub = createRecordingHub();
  await withRouter(createPostRouter(jsonStore, { eventHub }), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/posts`, jsonRequest("POST", { content: "Hello" }));
    assert.equal(response.status, 201);
    const created = await response.json();

    assert.equal(eventHub.published.length, 1);
    const [message] = eventHub.published;
    assert.equal(message.channel, "posts");
    assert.equal(message.event, "post.created");
    assert.equal(message.userId, undefined);
    assert.equal(message.data.id, created.id);
    assert.equal(message.data.author.id, "u-01");
    assert.equal(message.data.likedByCurrentUser, false);
  });
});

test("POST /orders publishes order.created to admins and an empty cart to the owner", async () => {
  const jsonStore = createMemoryStore({
    "orders.json": [],
    "carts.json": { "u-01": { items: [{ productId: "p-01", quantity: 1 }], appliedCoupon: null } },
  });
  const eventHub = createRecordingHub();
  const stockLedger = createStockLedger({ "p-01": 5 });
  stockLedger.setReservation("u-01", "p-01", 1);
  const notificationPublisher = { notifySafely: async () => {}, readAdminIds: async () => ["u-09"] };
  const router = createOrderRouter(jsonStore, { stockLedger, eventHub, notificationPublisher });

  await withRouter(router, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/orders`,
      jsonRequest("POST", {
        items: [{ productId: "p-01", quantity: 1 }],
        totalAmount: 10,
        sourceTabId: "tab-a",
      }),
    );
    assert.equal(response.status, 201);
    const order = await response.json();

    const created = eventHub.published.find((message) => message.event === "order.created");
    assert.deepEqual(
      { channel: created.channel, role: created.role, userId: created.userId },
      { channel: "orders", role: "admin", userId: undefined },
    );
    assert.equal(created.data.id, order.id);
    assert.equal(created.data.totalAmount, 10);

    const cartChanged = eventHub.published.find((message) => message.event === "cart.changed");
    assert.equal(cartChanged.userId, "u-01");
    assert.deepEqual(cartChanged.data.items, []);
    assert.equal(typeof cartChanged.data.updatedAt, "string");
    assert.equal(cartChanged.data.sourceTabId, "tab-a");
    assert.equal(jsonStore.files["carts.json"]["u-01"], undefined);
  });
});

test("POST /orders without sourceTabId sends null in the empty cart event", async () => {
  const jsonStore = createMemoryStore({ "orders.json": [], "carts.json": {} });
  const eventHub = createRecordingHub();
  const stockLedger = createStockLedger({ "p-01": 5 });
  stockLedger.setReservation("u-01", "p-01", 1);
  const notificationPublisher = { notifySafely: async () => {}, readAdminIds: async () => [] };
  const router = createOrderRouter(jsonStore, { stockLedger, eventHub, notificationPublisher });

  await withRouter(router, async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/orders`,
      jsonRequest("POST", { items: [{ productId: "p-01", quantity: 1 }], totalAmount: 10 }),
    );
    assert.equal(response.status, 201);
    const cartChanged = eventHub.published.find((message) => message.event === "cart.changed");
    assert.equal(cartChanged.data.sourceTabId, null);
  });
});

test("PUT /cart sends sourceTabId in the event without saving it", async () => {
  const jsonStore = createMemoryStore({ "carts.json": {} });
  const eventHub = createRecordingHub();
  await withRouter(createCartRouter({ jsonStore, eventHub }), async (baseUrl) => {
    const body = { items: [{ productId: "p-01", quantity: 2 }], appliedCoupon: null, sourceTabId: "tab-a" };
    const response = await fetch(`${baseUrl}/cart`, jsonRequest("PUT", body));
    assert.equal(response.status, 200);
    const saved = await response.json();

    assert.equal(saved.sourceTabId, undefined);
    assert.equal(jsonStore.files["carts.json"]["u-01"].sourceTabId, undefined);
    const [message] = eventHub.published;
    assert.equal(message.event, "cart.changed");
    assert.equal(message.userId, "u-01");
    assert.equal(message.data.sourceTabId, "tab-a");
    assert.equal(message.data.updatedAt, saved.updatedAt);
  });
});

test("normalizeSourceTabId keeps short strings only", () => {
  assert.equal(normalizeSourceTabId("tab-a"), "tab-a");
  assert.equal(normalizeSourceTabId(""), null);
  assert.equal(normalizeSourceTabId(42), null);
  assert.equal(normalizeSourceTabId("x".repeat(65)), null);
});

test("GET /cart returns updatedAt", async () => {
  const jsonStore = createMemoryStore({
    "carts.json": { "u-01": { items: [], appliedCoupon: null, updatedAt: "2026-01-01T00:00:00.000Z" } },
  });
  await withRouter(createCartRouter({ jsonStore, eventHub: createRecordingHub() }), async (baseUrl) => {
    const saved = await (await fetch(`${baseUrl}/cart`, { headers: AUTH })).json();
    assert.equal(saved.updatedAt, "2026-01-01T00:00:00.000Z");

    jsonStore.files["carts.json"] = {};
    const empty = await (await fetch(`${baseUrl}/cart`, { headers: AUTH })).json();
    assert.equal(empty.updatedAt, null);
  });
});
