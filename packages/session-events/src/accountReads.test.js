/**
 * Verifies the sign-in and current-user reads on an injected transport.
 * Role: Locks each read's topic, event, and payload, and that the transport outcome reaches the caller.
 * Not in this file: How a transport carries the request or attaches the token.
 * Key dependencies: node:test; src/accountReads.js; test/support/createRecordingTransport.js.
 * See also: src/accountReads.js.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { requestCurrentUser, requestLogin } from "./accountReads.js";
import { createRecordingTransport } from "../../../test/support/createRecordingTransport.js";

test("login and current-user reads send their request and resolve the transport outcome", async () => {
  const transport = createRecordingTransport({
    requestRoutes: {
      "auth:login": { ok: false, code: "invalid-credentials" },
      "account:me": { ok: true, user: { id: "u-1" } },
    },
  });

  assert.deepEqual(await requestLogin(transport, { username: "ada", password: "x" }), {
    ok: false,
    code: "invalid-credentials",
  });
  assert.deepEqual(await requestCurrentUser(transport), { ok: true, user: { id: "u-1" } });
  assert.deepEqual(transport.published, [
    { topic: "auth", event: "login", payload: { username: "ada", password: "x" } },
    { topic: "account", event: "me", payload: {} },
  ]);
});
