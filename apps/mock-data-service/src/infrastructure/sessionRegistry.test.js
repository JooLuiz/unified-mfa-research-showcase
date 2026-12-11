const test = require("node:test");
const assert = require("node:assert/strict");
const { createSessionRegistry } = require("./sessionRegistry");

test("registered and pre-restart tokens are active", () => {
  const registry = createSessionRegistry();
  registry.registerSession("mock-token.u-01.1000", "u-01");
  assert.equal(registry.isSessionActive("mock-token.u-01.1000"), true);
  assert.equal(registry.isSessionActive("Bearer mock-token.u-02.500"), true);
  assert.deepEqual(registry.listUserSessions("u-01"), ["mock-token.u-01.1000"]);
});

test("malformed tokens are inactive", () => {
  const registry = createSessionRegistry();
  assert.equal(registry.isSessionActive("nope"), false);
  assert.equal(registry.isSessionActive("mock-token.u-01.abc"), false);
});

test("revoking ends older tokens only for that user", () => {
  const registry = createSessionRegistry({ now: () => 2000 });
  registry.registerSession("mock-token.u-01.1000", "u-01");
  registry.registerSession("mock-token.u-01.1500", "u-01");

  const revoked = registry.revokeUserSessions("u-01");

  assert.deepEqual(revoked.sort(), ["mock-token.u-01.1000", "mock-token.u-01.1500"]);
  assert.equal(registry.isSessionActive("mock-token.u-01.1500"), false);
  assert.equal(registry.isSessionActive("mock-token.u-01.2500"), true);
  assert.equal(registry.isSessionActive("mock-token.u-02.1000"), true);
  assert.deepEqual(registry.listUserSessions("u-01"), []);
});
