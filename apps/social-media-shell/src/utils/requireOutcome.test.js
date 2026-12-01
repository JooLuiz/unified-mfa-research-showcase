/**
 * Verifies the social-media-shell read outcome helper.
 * Role: Locks the value returned for an accepted outcome and the rejection a caller sees for a failed one.
 * Not in this file: Which read produced the outcome.
 * Key dependencies: node:test; src/utils/requireOutcome.js; test/support/loadAppModule.js.
 * See also: src/utils/requireOutcome.js.
 */

import assert from "node:assert/strict";
import test from "node:test";
import "../../../../test/support/installBrowserGlobals.js";
import { loadAppModule } from "../../../../test/support/loadAppModule.js";

const { default: requireOutcome } = await loadAppModule(
  new URL("./requireOutcome.js", import.meta.url).href,
);

test("an accepted outcome resolves the value under the key", async () => {
  assert.deepEqual(await requireOutcome(Promise.resolve({ ok: true, products: { items: [] } }), "products"), {
    items: [],
  });
});

test("a failed outcome rejects with its code", async () => {
  await assert.rejects(
    () => requireOutcome(Promise.resolve({ ok: false, code: "network-error" }), "products"),
    (error) => error.code === "network-error",
  );
  await assert.rejects(
    () => requireOutcome(Promise.resolve(undefined), "products"),
    (error) => error.code === "request-failed",
  );
});
