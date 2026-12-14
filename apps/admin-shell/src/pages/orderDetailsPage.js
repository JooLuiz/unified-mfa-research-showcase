/**
 * Renders the order details route for the admin shell.
 * Role: Mounts the order-details remote as admin so the order can be shipped, delivered, or cancelled.
 * Not in this file: Order loading, status actions, or live updates (order-details MFE).
 * Key dependencies: order_details/OrderDetails remote; src/utils/navigate.js.
 * See also: src/pages/ordersPage.js.
 */

import { MOCK_API_BASE_URL } from "../utils/constants";
import { navigate } from "../utils/navigate";
import { notify } from "../notifications/notificationBus";

const ORDER_ROUTE_PATTERN = /^\/orders\/([^/]+)$/;

/**
 * Reads the order id from an admin order details path.
 *
 * @param {string} pathName - Current pathname.
 * @returns {string} Decoded order id, or "" when the path is not an order details path.
 */
function readAdminOrderId(pathName) {
  const match = ORDER_ROUTE_PATTERN.exec(pathName);
  if (!match) {
    return "";
  }
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return "";
  }
}

/**
 * Renders the order details page.
 *
 * @param {object} appState - Shell state holding the authenticated admin session.
 * @param {HTMLElement} pageMount - Route container element.
 * @param {string} orderId - Order to show.
 * @param {Array<() => void>} activeCleanupFunctions - Cleanup registry for the current route.
 * @returns {Promise<void>}
 * @sideEffects Loads the order-details remote and mounts it; registers its cleanup.
 */
async function renderOrderDetailsPage(appState, pageMount, orderId, activeCleanupFunctions) {
  pageMount.innerHTML = `
    <section class="order-details-page">
      <div class="account-page-header">
        <h2>Order Details</h2>
        <button id="backToOrdersButton" class="account-action-button" type="button">
          Back to orders
        </button>
      </div>
      <div id="orderDetailsMount"></div>
    </section>
  `;

  pageMount
    .querySelector("#backToOrdersButton")
    .addEventListener("click", () => navigate("/orders"));

  const orderDetailsMount = pageMount.querySelector("#orderDetailsMount");
  let orderDetailsModule;
  try {
    orderDetailsModule = await import("order_details/OrderDetails");
  } catch (error) {
    console.warn("renderOrderDetailsPage - remote load failed", error);
    if (orderDetailsMount.isConnected) {
      orderDetailsMount.innerHTML = `<p class="admin-error">Unable to load order details.</p>`;
      notify({
        type: "error",
        title: "Order unavailable",
        message: "Unable to load order details.",
      });
    }
    return;
  }
  if (!orderDetailsMount.isConnected) {
    return;
  }

  activeCleanupFunctions.push(
    orderDetailsModule.mountOrderDetails(orderDetailsMount, {
      apiBaseUrl: MOCK_API_BASE_URL,
      orderId,
      authToken: appState.authToken,
      viewerRole: "admin",
    }),
  );
}

export { readAdminOrderId, renderOrderDetailsPage };
