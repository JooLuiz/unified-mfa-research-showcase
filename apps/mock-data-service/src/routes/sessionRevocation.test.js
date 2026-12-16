/**
 * Tests sign out everywhere and how revoked sessions are rejected.
 * Role: Runs the session guard, the auth router and the stock router on an ephemeral port.
 * Not in this file: Session registry rules (src/infrastructure/sessionRegistry.test.js) or hub delivery (eventHub.test.js).
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { createAuthRouter } = require("./authRoutes");
const { createStockRouter } = require("./stockRoutes");
const { createActiveSessionGuard } = require("../infrastructure/requireActiveSession");
const { createSessionRegistry } = require("../infrastructure/sessionRegistry");
const { createStockLedger } = require("../domain/stockLedger");

const OLD_TOKEN = "mock-token.u-01.1000";
const NEW_TOKEN = "mock-token.u-01.3000";

function createRecordingHub() {
  const closed = [];
  const published = [];
  return {
    closed,
    published,
    publish: (message) => published.push(message),
    closeClientsForUser: (userId, message) => closed.push({ userId, ...message }),
  };
}

function createSetup({ withGuard = true } = {}) {
  let clock = 2000;
  const sessionRegistry = createSessionRegistry({ now: () => clock });
  const eventHub = createRecordingHub();
  const stockLedger = createStockLedger({ "p-1": 5 });
  const app = express();
  app.use(express.json());
  if (withGuard) {
    app.use("/api", createActiveSessionGuard(sessionRegistry));
  }
  app.use("/api", createAuthRouter({ readJsonFile: async () => [] }, sessionRegistry, eventHub));
  app.use("/api", createStockRouter({ stockLedger, eventHub, sessionRegistry }));
  app.get("/api/private", (_request, response) => response.json({ ok: true }));
  return { app, sessionRegistry, eventHub, stockLedger, setClock: (value) => (clock = value) };
}

async function withApp(app, run) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    await run(`http://127.0.0.1:${server.address().port}/api`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function bearer(token) {
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

test("the guard lets active sessions and visitors through", async () => {
  const { app } = createSetup();
  await withApp(app, async (baseUrl) => {
    assert.equal((await fetch(`${baseUrl}/private`, { headers: bearer(OLD_TOKEN) })).status, 200);
    assert.equal((await fetch(`${baseUrl}/private`)).status, 200);
  });
});

test("sign out everywhere revokes every session and ends the user's streams", async () => {
  const { app, sessionRegistry, eventHub } = createSetup();
  await withApp(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/auth/sign-out-everywhere`, {
      method: "POST",
      headers: bearer(OLD_TOKEN),
    });

    assert.equal(response.status, 204);
    assert.equal(sessionRegistry.isSessionActive(OLD_TOKEN), false);
    assert.deepEqual(eventHub.closed, [
      { userId: "u-01", event: "session.revoked", data: { reason: "sign-out-everywhere" } },
    ]);

    const rejected = await fetch(`${baseUrl}/private`, { headers: bearer(OLD_TOKEN) });
    assert.equal(rejected.status, 401);
    assert.equal((await rejected.json()).code, "session_revoked");
    assert.equal((await fetch(`${baseUrl}/private`, { headers: bearer(NEW_TOKEN) })).status, 200);
  });
});

test("sign out everywhere requires a token", async () => {
  const { app, eventHub } = createSetup();
  await withApp(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/auth/sign-out-everywhere`, { method: "POST" });
    assert.equal(response.status, 401);
    assert.equal(eventHub.closed.length, 0);
  });
});

test("the guard skips login even with a revoked header", async () => {
  const { app, sessionRegistry } = createSetup();
  sessionRegistry.revokeUserSessions("u-01");
  await withApp(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: bearer(OLD_TOKEN),
      body: JSON.stringify({ username: "nobody", password: "x" }),
    });
    assert.equal(response.status, 401);
    assert.equal((await response.json()).message, "Invalid credentials");
  });
});

test("a revoked token never reserves stock as the visitor (bug 04)", async () => {
  const { app, sessionRegistry, stockLedger } = createSetup({ withGuard: false });
  sessionRegistry.revokeUserSessions("u-01");
  await withApp(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/stock/reservations/p-1`, {
      method: "PUT",
      headers: bearer(OLD_TOKEN),
      body: JSON.stringify({ quantity: 2, sessionId: "visitor-1" }),
    });

    assert.equal(response.status, 401);
    assert.equal((await response.json()).code, "session_revoked");
    assert.equal(stockLedger.reservedBy("visitor:visitor-1", "p-1"), 0);
    assert.equal(stockLedger.available("p-1"), 5);
  });
});

test("visitors still reserve stock with a sessionId", async () => {
  const { app, stockLedger } = createSetup();
  await withApp(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/stock/reservations/p-1`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity: 2, sessionId: "visitor-1" }),
    });
    assert.equal(response.status, 200);
    assert.equal(stockLedger.reservedBy("visitor:visitor-1", "p-1"), 2);
  });
});
