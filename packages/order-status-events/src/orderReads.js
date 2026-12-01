/**
 * Order reads on an injected transport.
 * Role: Requests the signed-in customer's orders and one order and resolves the transport outcome
 *   ({ ok, orders | order } or { ok: false, code }). An admin transport may read any order.
 * Not in this file: Which channel carries the request (@shared/server-events) or status writes
 *   (src/requestOrderStatusChange.js).
 * Key dependencies: A transport with request().
 * See also: packages/server-events/src/orderEndpoints.js.
 */

/**
 * @param {{ request: Function }} transport
 * @returns {Promise<{ ok: true, orders: { items: object[] } } | { ok: false, code: string }>}
 */
function requestOrders(transport) {
  return transport.request({ topic: "orders", event: "list", payload: {} });
}

/**
 * @param {{ request: Function }} transport
 * @param {string} orderId
 * @returns {Promise<{ ok: true, order: object } | { ok: false, code: string }>} code is "forbidden" for another account's order and "not-found" for an unknown one.
 */
function requestOrder(transport, orderId) {
  return transport.request({ topic: "orders", event: "get", payload: { orderId } });
}

export { requestOrder, requestOrders };
