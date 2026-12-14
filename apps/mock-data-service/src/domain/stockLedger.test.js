const test = require("node:test");
const assert = require("node:assert/strict");
const { createStockLedger, INSUFFICIENT_STOCK } = require("./stockLedger");

test("reservations reduce free stock and can be released", () => {
  const ledger = createStockLedger({ "p-01": 5 });
  ledger.setReservation("u-01", "p-01", 3);
  assert.equal(ledger.available("p-01"), 2);
  assert.equal(ledger.reservedBy("u-01", "p-01"), 3);

  ledger.setReservation("u-01", "p-01", 0);
  assert.equal(ledger.available("p-01"), 5);
});

test("an owner cannot hold more than free plus its own units", () => {
  const ledger = createStockLedger({ "p-03": 2 });
  ledger.setReservation("visitor:a", "p-03", 1);
  ledger.setReservation("visitor:a", "p-03", 2);
  assert.throws(
    () => ledger.setReservation("visitor:b", "p-03", 1),
    (error) => error.code === INSUFFICIENT_STOCK && error.available === 0,
  );
});

test("transferReservations moves a visitor's units to the user", () => {
  const ledger = createStockLedger({ "p-01": 10 });
  ledger.setReservation("visitor:a", "p-01", 2);
  ledger.setReservation("u-01", "p-01", 1);

  assert.deepEqual(ledger.transferReservations("visitor:a", "u-01"), ["p-01"]);
  assert.equal(ledger.reservedBy("u-01", "p-01"), 3);
  assert.equal(ledger.reservedBy("visitor:a", "p-01"), 0);
  assert.equal(ledger.available("p-01"), 7);
});

test("commitOrder removes stock and clears reservations", () => {
  const ledger = createStockLedger({ "p-01": 4, "p-02": 1 });
  ledger.setReservation("u-01", "p-01", 2);
  ledger.commitOrder("u-01", [{ productId: "p-01", quantity: 2 }]);
  assert.deepEqual(ledger.snapshot(), { "p-01": 2, "p-02": 1 });
  assert.equal(ledger.available("p-01"), 2);
});

test("commitOrder changes nothing when an item is short", () => {
  const ledger = createStockLedger({ "p-01": 4, "p-02": 1 });
  assert.throws(() =>
    ledger.commitOrder("u-01", [
      { productId: "p-01", quantity: 1 },
      { productId: "p-02", quantity: 2 },
    ]),
  );
  assert.deepEqual(ledger.snapshot(), { "p-01": 4, "p-02": 1 });
});

test("restoreReservations holds only what still fits", () => {
  const ledger = createStockLedger({ "p-1": 3, "p-2": 5 });
  ledger.setReservation("visitor:a", "p-1", 2);
  const held = ledger.restoreReservations("user-1", [
    { productId: "p-1", quantity: 4 },
    { productId: "p-2", quantity: 2 },
  ]);
  assert.equal(ledger.reservedBy("user-1", "p-1"), 1);
  assert.equal(ledger.reservedBy("user-1", "p-2"), 2);
  assert.equal(ledger.available("p-1"), 0);
  assert.deepEqual(held, [
    { productId: "p-1", quantity: 1 },
    { productId: "p-2", quantity: 2 },
  ]);
});

test("commitOrder adds up repeated products before checking stock", () => {
  const ledger = createStockLedger({ "p-03": 2 });
  assert.throws(
    () =>
      ledger.commitOrder("u-01", [
        { productId: "p-03", quantity: 2 },
        { productId: "p-03", quantity: 2 },
      ]),
    (error) => error.code === INSUFFICIENT_STOCK && error.available === 2,
  );
  assert.deepEqual(ledger.snapshot(), { "p-03": 2 });
});

test("commitOrder rejects negative and non-numeric quantities", () => {
  const ledger = createStockLedger({ "p-03": 2 });
  assert.throws(() => ledger.commitOrder("u-01", [{ productId: "p-03", quantity: -50 }]));
  assert.throws(() => ledger.commitOrder("u-01", [{ productId: "p-03", quantity: "abc" }]));
  assert.deepEqual(ledger.snapshot(), { "p-03": 2 });
});

test("restock puts units back on hand", () => {
  const ledger = createStockLedger({ "p-01": 4 });
  ledger.commitOrder("u-01", [{ productId: "p-01", quantity: 3 }]);
  ledger.restock([{ productId: "p-01", quantity: 3 }]);
  assert.equal(ledger.available("p-01"), 4);
});
