/**
 * Verifies the current-user and login use cases.
 * Role: Calls each user function with an in-memory store and checks the public user, the stored
 *   record, and the failure codes.
 * Not in this file: Token checks and HTTP status mapping (src/routes/userRoutes.test.js).
 * Key dependencies: node:test; src/domain/users.js; test/invokeRouter.js.
 * See also: src/domain/users.js.
 */

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  INVALID_CREDENTIALS_CODE,
  authenticateUser,
  getCurrentUser,
  updateCurrentUser,
} = require("./users");
const { USER_NOT_FOUND_CODE } = require("./useCaseCodes");
const { createMemoryJsonStore } = require("../../test/invokeRouter");

const storedUser = {
  id: "u-1",
  username: "ada",
  email: "ada@example.com",
  password: "secret",
  fullName: "Ada Lovelace",
  gender: "female",
  address: { city: "London", street: "Main St" },
};

function createStore() {
  return createMemoryJsonStore({ "users.json": [storedUser] });
}

test("getCurrentUser returns the public user without the password", async () => {
  const outcome = await getCurrentUser({ jsonStore: createStore(), userId: "u-1" });

  assert.equal(outcome.ok, true);
  assert.equal(outcome.result.fullName, "Ada Lovelace");
  assert.equal(outcome.result.password, undefined);
});

test("getCurrentUser and updateCurrentUser reject an unknown user", async () => {
  const jsonStore = createStore();

  assert.deepEqual(await getCurrentUser({ jsonStore, userId: "missing" }), {
    ok: false,
    code: USER_NOT_FOUND_CODE,
  });
  assert.deepEqual(await updateCurrentUser({ jsonStore, userId: "missing", update: {} }), {
    ok: false,
    code: USER_NOT_FOUND_CODE,
  });
});

test("updateCurrentUser saves name, gender, and a partial address", async () => {
  const jsonStore = createStore();

  const outcome = await updateCurrentUser({
    jsonStore,
    userId: "u-1",
    update: { fullName: "Ada King", gender: "other", address: { city: "Paris" } },
  });

  assert.equal(outcome.result.fullName, "Ada King");
  assert.equal(jsonStore.files["users.json"][0].gender, "other");
  assert.deepEqual(jsonStore.files["users.json"][0].address, { city: "Paris", street: "Main St" });
});

test("updateCurrentUser ignores fields with the wrong type and a missing update", async () => {
  const jsonStore = createStore();

  await updateCurrentUser({ jsonStore, userId: "u-1", update: { fullName: 1, address: "x" } });
  await updateCurrentUser({ jsonStore, userId: "u-1", update: null });

  assert.equal(jsonStore.files["users.json"][0].fullName, "Ada Lovelace");
  assert.deepEqual(jsonStore.files["users.json"][0].address, storedUser.address);
});

test("authenticateUser accepts a username or email with the right password", async () => {
  const jsonStore = createStore();

  const byUsername = await authenticateUser({ jsonStore, username: "ada", password: "secret" });
  const byEmail = await authenticateUser({
    jsonStore,
    username: "ada@example.com",
    password: "secret",
  });

  assert.equal(byUsername.ok, true);
  assert.equal(typeof byUsername.result.token, "string");
  assert.equal(byUsername.result.user.id, "u-1");
  assert.equal(byEmail.result.user.id, "u-1");
});

test("authenticateUser rejects a wrong password", async () => {
  assert.deepEqual(
    await authenticateUser({ jsonStore: createStore(), username: "ada", password: "nope" }),
    { ok: false, code: INVALID_CREDENTIALS_CODE },
  );
});
