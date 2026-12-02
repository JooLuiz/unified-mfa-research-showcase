/**
 * Admin read use cases.
 * Role: Checks that the caller is an admin, then lists every order with its customer, reads one
 *   order with its customer, or lists every post with its author and like counts, so every caller
 *   (HTTP route or gateway handler) returns the same shape and codes.
 * Not in this file: How a caller learns the user id, or the admin live feed
 *   (src/infrastructure/adminEvents.js).
 * Key dependencies: orders.json, posts.json, and users.json via the JSON store;
 *   src/domain/auth.js; src/domain/postLikes.js; src/domain/useCaseCodes.js.
 * See also: src/routes/adminRoutes.js (GET /admin/orders, /admin/orders/:orderId, /admin/posts).
 */

const { buildPublicUser, isAdminUser } = require("./auth");
const { attachLikeCountsToPosts, readPostLikesData } = require("./postLikes");
const {
  ADMIN_REQUIRED_CODE,
  ORDER_NOT_FOUND_CODE,
  USER_NOT_FOUND_CODE,
} = require("./useCaseCodes");

/**
 * Reads users.json and checks that the caller is an admin.
 *
 * @param {object} jsonStore - JSON file store.
 * @param {string} userId - Caller.
 * @returns {Promise<{ ok: true, usersById: Record<string, object> } | { ok: false, code: string }>}
 *   Public users by id, or USER_NOT_FOUND_CODE / ADMIN_REQUIRED_CODE.
 */
async function readUsersForAdmin(jsonStore, userId) {
  const usersData = await jsonStore.readJsonFile("users.json");
  const caller = usersData.find((userRecord) => userRecord.id === userId);
  if (!caller) {
    return { ok: false, code: USER_NOT_FOUND_CODE };
  }
  if (!isAdminUser(caller)) {
    return { ok: false, code: ADMIN_REQUIRED_CODE };
  }
  const usersById = usersData.reduce((accumulator, userRecord) => {
    accumulator[userRecord.id] = buildPublicUser(userRecord);
    return accumulator;
  }, {});
  return { ok: true, usersById };
}

/**
 * @param {object[]} records - Rows with a date field.
 * @param {string} dateField - Field to sort by, newest first.
 * @returns {object[]} Sorted copy.
 */
function sortNewestFirst(records, dateField) {
  return [...records].sort(
    (firstRecord, secondRecord) =>
      new Date(secondRecord[dateField]).getTime() - new Date(firstRecord[dateField]).getTime(),
  );
}

/**
 * Lists every order with its customer, newest first.
 *
 * @param {{ jsonStore: object, userId: string }} listInput - Store and caller.
 * @returns {Promise<{ ok: true, result: { total: number, items: object[] } } | { ok: false, code: string }>}
 */
async function listAllOrdersForAdmin({ jsonStore, userId }) {
  const usersResult = await readUsersForAdmin(jsonStore, userId);
  if (!usersResult.ok) {
    return usersResult;
  }
  const ordersData = await jsonStore.readJsonFileWithDefault("orders.json", []);
  const items = sortNewestFirst(
    ordersData.map((orderRecord) => ({
      ...orderRecord,
      customer: usersResult.usersById[orderRecord.userId] || null,
    })),
    "placedAt",
  );
  return { ok: true, result: { total: items.length, items } };
}

/**
 * Reads one order with its customer.
 *
 * @param {{ jsonStore: object, userId: string, orderId: string }} getInput - Store, caller, and order id.
 * @returns {Promise<{ ok: true, result: object } | { ok: false, code: string }>}
 */
async function getOrderForAdmin({ jsonStore, userId, orderId }) {
  const usersResult = await readUsersForAdmin(jsonStore, userId);
  if (!usersResult.ok) {
    return usersResult;
  }
  const ordersData = await jsonStore.readJsonFileWithDefault("orders.json", []);
  const matchingOrder = ordersData.find((order) => order.id === orderId);
  if (!matchingOrder) {
    return { ok: false, code: ORDER_NOT_FOUND_CODE };
  }
  return {
    ok: true,
    result: { ...matchingOrder, customer: usersResult.usersById[matchingOrder.userId] || null },
  };
}

/**
 * Lists every post with its author and like counts, newest first.
 *
 * @param {{ jsonStore: object, userId: string }} listInput - Store and caller.
 * @returns {Promise<{ ok: true, result: { total: number, items: object[] } } | { ok: false, code: string }>}
 */
async function listAllPostsForAdmin({ jsonStore, userId }) {
  const usersResult = await readUsersForAdmin(jsonStore, userId);
  if (!usersResult.ok) {
    return usersResult;
  }
  const postsData = await jsonStore.readJsonFile("posts.json");
  const postsWithAuthor = sortNewestFirst(
    postsData.map((postRecord) => ({
      ...postRecord,
      author: usersResult.usersById[postRecord.authorId] || null,
    })),
    "createdAt",
  );
  const postLikesData = await readPostLikesData(jsonStore);
  const items = attachLikeCountsToPosts(postsWithAuthor, postLikesData, null);
  return { ok: true, result: { total: items.length, items } };
}

module.exports = { getOrderForAdmin, listAllOrdersForAdmin, listAllPostsForAdmin };
