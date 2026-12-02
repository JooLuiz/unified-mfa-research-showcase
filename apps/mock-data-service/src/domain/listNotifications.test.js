/**
 * Verifies the notification inbox list use case.
 * Role: Calls listNotificationsForShell with an in-memory store and checks filtering and shell
 *   validation.
 * Not in this file: Read marking (src/domain/markNotificationRead.test.js) or HTTP status mapping
 *   (src/routes/notificationInboxRoutes.test.js).
 * Key dependencies: node:test; src/domain/listNotifications.js; test/invokeRouter.js.
 * See also: src/domain/listNotifications.js.
 */

const assert = require("node:assert/strict");
const test = require("node:test");
const { listNotificationsForShell } = require("./listNotifications");
const { INVALID_REQUEST_CODE } = require("./useCaseCodes");
const { createMemoryJsonStore } = require("../../test/invokeRouter");

function createStore() {
  return createMemoryJsonStore({
    "notificationInbox.json": [
      { id: "n-1", userId: "u-1", shell: "social", createdAt: "2026-01-01T00:00:00.000Z" },
      { id: "n-2", userId: "u-1", shell: "social", createdAt: "2026-02-01T00:00:00.000Z" },
      { id: "n-3", userId: "u-1", shell: "ecommerce", createdAt: "2026-03-01T00:00:00.000Z" },
      { id: "n-4", userId: "u-2", shell: "social", createdAt: "2026-04-01T00:00:00.000Z" },
    ],
  });
}

test("listNotificationsForShell lists the caller's rows for one shell, newest first", async () => {
  const outcome = await listNotificationsForShell({
    jsonStore: createStore(),
    userId: "u-1",
    shell: "social",
  });

  assert.equal(outcome.result.total, 2);
  assert.deepEqual(outcome.result.items.map((row) => row.id), ["n-2", "n-1"]);
});

test("listNotificationsForShell returns an empty list when the inbox file is missing", async () => {
  const outcome = await listNotificationsForShell({
    jsonStore: createMemoryJsonStore({}),
    userId: "u-1",
    shell: "admin",
  });

  assert.deepEqual(outcome, { ok: true, result: { total: 0, items: [] } });
});

test("listNotificationsForShell rejects an unknown shell", async () => {
  assert.deepEqual(
    await listNotificationsForShell({ jsonStore: createStore(), userId: "u-1", shell: "other" }),
    { ok: false, code: INVALID_REQUEST_CODE },
  );
});
