/**
 * Verifies the sign-out-everywhere use case.
 * Role: Calls signOutEverywhere with an in-memory store and a recording broadcaster, and checks
 *   the stored watermark and the broadcast.
 * Not in this file: Watermark math (src/domain/sessionRevocation.test.js) or HTTP status mapping
 *   (src/routes/sessionRoutes.test.js).
 * Key dependencies: node:test; src/domain/signOutEverywhere.js; test/invokeRouter.js; test/recordCalls.js.
 * See also: src/domain/signOutEverywhere.js.
 */

const assert = require("node:assert/strict");
const test = require("node:test");
const { signOutEverywhere } = require("./signOutEverywhere");
const { createMemoryJsonStore } = require("../../test/invokeRouter");
const { recordCalls } = require("../../test/recordCalls");

test("signOutEverywhere replaces the user's watermark and broadcasts the revoked session", async () => {
  const store = createMemoryJsonStore({
    "sessionRevocations.json": [
      { userId: "u-1", revokedAt: 1 },
      { userId: "u-2", revokedAt: 2 },
    ],
  });
  const session = recordCalls(["broadcastSessionRevoked"]);

  const outcome = await signOutEverywhere({
    jsonStore: store,
    userId: "u-1",
    streams: { session },
    now: 500,
  });

  assert.deepEqual(outcome, { ok: true, result: { revokedAt: 500 } });
  assert.deepEqual(store.files["sessionRevocations.json"], [
    { userId: "u-1", revokedAt: 500 },
    { userId: "u-2", revokedAt: 2 },
  ]);
  assert.deepEqual(session.calls, [["broadcastSessionRevoked", "u-1"]]);
});

test("signOutEverywhere creates the revocations file when it is missing", async () => {
  const store = createMemoryJsonStore({});

  await signOutEverywhere({
    jsonStore: store,
    userId: "u-1",
    streams: { session: recordCalls(["broadcastSessionRevoked"]) },
    now: 7,
  });

  assert.deepEqual(store.files["sessionRevocations.json"], [{ userId: "u-1", revokedAt: 7 }]);
});
