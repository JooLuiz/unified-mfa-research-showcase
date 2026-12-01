/**
 * Admin table reads on an injected transport.
 * Role: Requests every order and every post for the admin tables and resolves the transport
 *   outcome ({ ok, orders | posts: { total, items } } or { ok: false, code }).
 * Not in this file: Which channel carries the request (src/events/eventEndpoints.js and
 *   @shared/server-events) or table rendering (src/pages/).
 * Key dependencies: A transport with request().
 * See also: src/pages/dashboardPage.js; src/pages/ordersPage.js; src/pages/postsPage.js.
 */

/**
 * @param {{ request: Function }} transport - Admin shell transport.
 * @returns {Promise<{ ok: true, orders: { total: number, items: object[] } } | { ok: false, code: string }>}
 */
function requestAdminOrders(transport) {
  return transport.request({ topic: "admin-orders", event: "list", payload: {} });
}

/**
 * @param {{ request: Function }} transport - Admin shell transport.
 * @returns {Promise<{ ok: true, posts: { total: number, items: object[] } } | { ok: false, code: string }>}
 */
function requestAdminPosts(transport) {
  return transport.request({ topic: "admin-posts", event: "list", payload: {} });
}

export { requestAdminOrders, requestAdminPosts };
