/**
 * Verifies one-time connection tickets and the role mapping those tickets carry.
 * Role: Exercises issue, consume, expiry, role mapping, and the token-checked issue use case
 *   without HTTP or the gateway.
 * Not in this file: Route handlers or WebSocket upgrade.
 * Key dependencies: node:test; src/domain/connectionTickets.js; test/invokeRouter.js (memory store).
 * See also: src/domain/connectionTickets.js.
 */

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  CONNECTION_TICKET_TTL_MS,
  buildConnectionRolesFromUserRole,
  consumeConnectionTicket,
  issueConnectionTicket,
  issueTicketForUser,
} = require("./connectionTickets");
const { ADMIN_REQUIRED_CODE, UNAUTHORIZED_CODE, USER_NOT_FOUND_CODE } = require("./useCaseCodes");
const { createMemoryJsonStore } = require("../../test/invokeRouter");

// Node prints this when mock.timers.enable runs, and it stops its own printer once any
// warning listener exists. Keep every other warning on stderr.
process.on("warning", (warning) => {
  if (
    warning.name === "ExperimentalWarning" &&
    typeof warning.message === "string" &&
    warning.message.includes("MockTimers API")
  ) {
    return;
  }
  process.stderr.write(`${warning.stack || warning.message || warning}\n`);
});

test("buildConnectionRolesFromUserRole maps admin and every other role", () => {
  assert.deepEqual(buildConnectionRolesFromUserRole("admin"), ["admin"]);
  assert.deepEqual(buildConnectionRolesFromUserRole("customer"), ["customer"]);
  assert.deepEqual(buildConnectionRolesFromUserRole(undefined), ["customer"]);
});

test("consumeConnectionTicket returns the credential once and rejects unknown values", () => {
  const ticketValue = issueConnectionTicket({
    userId: "u-01",
    roles: buildConnectionRolesFromUserRole("admin"),
  });

  assert.deepEqual(consumeConnectionTicket(ticketValue), {
    userId: "u-01",
    roles: ["admin"],
  });
  assert.equal(consumeConnectionTicket(ticketValue), null);
  assert.equal(consumeConnectionTicket(null), null);
  assert.equal(consumeConnectionTicket(""), null);
  assert.equal(consumeConnectionTicket("not-a-ticket"), null);
});

test("consumeConnectionTicket returns a stamped token issued-at once", () => {
  const ticketValue = issueConnectionTicket({
    userId: "u-01",
    roles: ["customer"],
    tokenIssuedAt: 1_700_000_000_000,
  });

  assert.deepEqual(consumeConnectionTicket(ticketValue), {
    userId: "u-01",
    roles: ["customer"],
    tokenIssuedAt: 1_700_000_000_000,
  });
  assert.equal(consumeConnectionTicket(ticketValue), null);
});

test("consumeConnectionTicket rejects a ticket after its TTL", (testContext) => {
  testContext.mock.timers.enable({ apis: ["Date"] });
  const ticketValue = issueConnectionTicket({ userId: "u-01", roles: ["customer"] });
  testContext.mock.timers.tick(CONNECTION_TICKET_TTL_MS);

  assert.equal(consumeConnectionTicket(ticketValue), null);
});

test("consumeConnectionTicket rejects a ticket that expires during the lookup", (testContext) => {
  const issuedAt = 1_700_000_000_000;
  let consumeReadings = null;
  testContext.mock.method(Date, "now", () => {
    if (!consumeReadings) {
      return issuedAt;
    }
    return consumeReadings.length > 1 ? consumeReadings.shift() : consumeReadings[0];
  });
  const ticketValue = issueConnectionTicket({ userId: "u-01", roles: ["customer"] });
  // Purge still sees the ticket alive; the expiry check one millisecond later does not.
  consumeReadings = [issuedAt + CONNECTION_TICKET_TTL_MS - 1, issuedAt + CONNECTION_TICKET_TTL_MS];

  assert.equal(consumeConnectionTicket(ticketValue), null);
  assert.equal(consumeConnectionTicket(ticketValue), null);
});

const shopper = { id: "u-01", role: "customer" };
const admin = { id: "u-09", role: "admin" };
const ISSUED_AT = 1_700_000_000_000;

function createTicketStore(revocations = []) {
  return createMemoryJsonStore({
    "users.json": [shopper, admin],
    "sessionRevocations.json": revocations,
  });
}

function bearer(userId, issuedAt = ISSUED_AT) {
  return `Bearer mock-token.${userId}.${issuedAt}`;
}

test("issueTicketForUser issues a ticket that consumes to the user's credential", async () => {
  const outcome = await issueTicketForUser({ jsonStore: createTicketStore(), authorization: bearer("u-01") });

  assert.equal(outcome.ok, true);
  assert.deepEqual(outcome.result.user, shopper);
  assert.deepEqual(consumeConnectionTicket(outcome.result.ticket), {
    userId: "u-01",
    roles: ["customer"],
    tokenIssuedAt: ISSUED_AT,
  });
});

test("issueTicketForUser rejects a missing, malformed, or revoked token", async () => {
  const revokedStore = createTicketStore([{ userId: "u-01", revokedAt: ISSUED_AT + 1 }]);

  for (const [jsonStore, authorization] of [
    [createTicketStore(), undefined],
    [createTicketStore(), "Bearer not-a-token"],
    [revokedStore, bearer("u-01")],
  ]) {
    assert.deepEqual(await issueTicketForUser({ jsonStore, authorization }), {
      ok: false,
      code: UNAUTHORIZED_CODE,
    });
  }
});

test("issueTicketForUser rejects a token whose user no longer exists", async () => {
  const outcome = await issueTicketForUser({ jsonStore: createTicketStore(), authorization: bearer("u-missing") });

  assert.deepEqual(outcome, { ok: false, code: USER_NOT_FOUND_CODE });
});

test("issueTicketForUser with requireAdmin rejects a customer and issues an admin ticket", async () => {
  const customerOutcome = await issueTicketForUser({
    jsonStore: createTicketStore(),
    authorization: bearer("u-01"),
    requireAdmin: true,
  });
  const adminOutcome = await issueTicketForUser({
    jsonStore: createTicketStore(),
    authorization: bearer("u-09"),
    requireAdmin: true,
  });

  assert.deepEqual(customerOutcome, { ok: false, code: ADMIN_REQUIRED_CODE });
  assert.deepEqual(consumeConnectionTicket(adminOutcome.result.ticket), {
    userId: "u-09",
    roles: ["admin"],
    tokenIssuedAt: ISSUED_AT,
  });
});

test("issueConnectionTicket honors a longer ttlMs and ignores an invalid one", (testContext) => {
  testContext.mock.timers.enable({ apis: ["Date"] });
  const longTicket = issueConnectionTicket({ userId: "u-01", roles: ["customer"], ttlMs: 10 * 60_000 });
  const invalidTicket = issueConnectionTicket({ userId: "u-01", roles: ["customer"], ttlMs: -1 });
  testContext.mock.timers.tick(CONNECTION_TICKET_TTL_MS);

  assert.equal(consumeConnectionTicket(invalidTicket), null);
  assert.deepEqual(consumeConnectionTicket(longTicket), { userId: "u-01", roles: ["customer"] });
});
