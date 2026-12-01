/**
 * Verifies the FAQ submission use case.
 * Role: Calls submitFaqAnswer with an in-memory store and checks the stored row and validation.
 * Not in this file: HTTP status mapping (src/routes/faqRoutes.test.js).
 * Key dependencies: node:test; src/domain/submitFaqAnswer.js; test/invokeRouter.js.
 * See also: src/domain/submitFaqAnswer.js.
 */

const assert = require("node:assert/strict");
const test = require("node:test");
const { submitFaqAnswer } = require("./submitFaqAnswer");
const { INVALID_REQUEST_CODE } = require("./useCaseCodes");
const { createMemoryJsonStore } = require("../../test/invokeRouter");

test("submitFaqAnswer stores trimmed fields with the signed-in user", async () => {
  const store = createMemoryJsonStore({});

  const outcome = await submitFaqAnswer({
    jsonStore: store,
    userId: "u-1",
    payload: { name: " Ada ", email: " ada@example.com ", question: " Why? ", contactMethod: " email " },
  });

  assert.equal(outcome.ok, true);
  assert.equal(outcome.result.name, "Ada");
  assert.equal(outcome.result.email, "ada@example.com");
  assert.equal(outcome.result.question, "Why?");
  assert.equal(outcome.result.contactMethod, "email");
  assert.equal(outcome.result.submittedByUserId, "u-1");
  assert.deepEqual(store.files["faq-answers.json"], [outcome.result]);
});

test("submitFaqAnswer stores a guest submission without a user", async () => {
  const outcome = await submitFaqAnswer({
    jsonStore: createMemoryJsonStore({}),
    payload: { name: "Ada", email: "ada@example.com", question: "Why?" },
  });

  assert.equal(outcome.result.submittedByUserId, null);
  assert.equal(outcome.result.contactMethod, "");
});

test("submitFaqAnswer rejects a missing question and stores nothing", async () => {
  const store = createMemoryJsonStore({});

  const outcome = await submitFaqAnswer({
    jsonStore: store,
    payload: { name: "Ada", email: "ada@example.com", question: "  " },
  });

  assert.deepEqual(outcome, { ok: false, code: INVALID_REQUEST_CODE });
  assert.equal(store.files["faq-answers.json"], undefined);
});
