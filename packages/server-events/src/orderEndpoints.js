/**
 * Customer order read descriptors.
 * Role: Maps the signed-in customer's order list and one order onto server requests. An admin
 *   connection may read any order through the same orders:get.
 * Not in this file: Order status writes (src/eventEndpoints.js) or order placement (shell endpoint maps).
 * Key dependencies: src/createResourceRead.js.
 * See also: src/eventEndpoints.js; @shared/order-status-events orderReads.
 */

import { createResourceRead } from "./createResourceRead.js";

const orderReadEndpoints = {
  "orders:list": createResourceRead({ request: "orders:list", key: "orders" }),
  "orders:get": createResourceRead({ request: "orders:get", key: "order", fields: ["orderId"] }),
};

export { orderReadEndpoints };
