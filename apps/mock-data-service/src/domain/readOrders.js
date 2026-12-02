/**
 * Order read use cases.
 * Role: Lists the caller's orders and reads one order the caller owns (or any order for an admin),
 *   so every caller (HTTP route or gateway handler) returns the same shape and codes.
 * Not in this file: Order placement (src/domain/placeOrder.js), status changes
 *   (src/domain/changeOrderStatus.js), or how a caller learns the user id.
 * Key dependencies: orders.json and users.json via the JSON store; src/domain/auth.js;
 *   src/domain/useCaseCodes.js.
 * See also: src/routes/orderRoutes.js (GET /orders, GET /orders/:orderId).
 */

const { isAdminUser } = require("./auth");
const {
  FORBIDDEN_CODE,
  ORDER_NOT_FOUND_CODE,
  USER_NOT_FOUND_CODE,
  findUserById,
} = require("./useCaseCodes");

/**
 * Lists every order owned by one user.
 *
 * @param {{ jsonStore: object, userId: string }} listInput - Store and caller.
 * @returns {Promise<{ ok: true, result: { total: number, items: object[] } }>} The caller's orders.
 */
async function listOrdersForUser({ jsonStore, userId }) {
  const ordersData = await jsonStore.readJsonFileWithDefault("orders.json", []);
  const items = ordersData.filter((order) => order.userId === userId);
  return { ok: true, result: { total: items.length, items } };
}

/**
 * Reads one order when the caller owns it or is an admin.
 *
 * @param {{ jsonStore: object, userId: string, orderId: string }} getInput - Store, caller, and order id.
 * @returns {Promise<{ ok: true, result: object } | { ok: false, code: string }>} The order, or
 *   ORDER_NOT_FOUND_CODE, USER_NOT_FOUND_CODE, or FORBIDDEN_CODE.
 */
async function getOrderForUser({ jsonStore, userId, orderId }) {
  const ordersData = await jsonStore.readJsonFileWithDefault("orders.json", []);
  const matchingOrder = ordersData.find((order) => order.id === orderId);
  if (!matchingOrder) {
    return { ok: false, code: ORDER_NOT_FOUND_CODE };
  }
  const requestingUser = await findUserById(jsonStore, userId);
  if (!requestingUser) {
    return { ok: false, code: USER_NOT_FOUND_CODE };
  }
  if (!isAdminUser(requestingUser) && matchingOrder.userId !== userId) {
    return { ok: false, code: FORBIDDEN_CODE };
  }
  return { ok: true, result: matchingOrder };
}

module.exports = { getOrderForUser, listOrdersForUser };
