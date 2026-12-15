const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildOrderPlacedNotifications,
  buildStatusChangeNotifications,
  parseNotificationApp,
} = require("./notifications");

const order = { id: "order-1", userId: "user-2", status: "placed" };

test("placed order notifies the customer and every admin", () => {
  const records = buildOrderPlacedNotifications(order, ["admin-1", "admin-2"]);
  assert.equal(records.length, 3);
  assert.deepEqual(
    records.map(({ userId, app, link }) => ({ userId, app, link })),
    [
      { userId: "user-2", app: "ecommerce", link: "/order-details/order-1" },
      { userId: "admin-1", app: "admin", link: "/orders/order-1" },
      { userId: "admin-2", app: "admin", link: "/orders/order-1" },
    ],
  );
  assert.ok(records.every((record) => record.read === false && record.id));
});

test("cancellation request notifies only admins", () => {
  const records = buildStatusChangeNotifications(
    { ...order, status: "cancellation-requested" },
    ["admin-1"],
  );
  assert.deepEqual(records.map((record) => record.userId), ["admin-1"]);
  assert.equal(records[0].title, "Cancellation requested");
});

test("admin status changes notify the customer", () => {
  for (const status of ["shipped", "delivered", "cancelled", "placed"]) {
    const records = buildStatusChangeNotifications({ ...order, status }, ["admin-1"]);
    assert.equal(records.length, 1, status);
    assert.equal(records[0].userId, "user-2");
    assert.equal(records[0].app, "ecommerce");
  }
});

test("unknown status sends nothing", () => {
  assert.deepEqual(buildStatusChangeNotifications({ ...order, status: "lost" }, ["a"]), []);
});

test("app filter accepts only known apps", () => {
  assert.equal(parseNotificationApp("admin"), "admin");
  assert.equal(parseNotificationApp("other"), null);
  assert.equal(parseNotificationApp(undefined), null);
});
