/**
 * Renders the all-orders table route for the admin shell.
 * Role: Loads every order via the admin API and renders a table whose rows open the order,
 *   kept live by new orders and status changes.
 * Not in this file: Auth guard (main.js) or order status changes (order-details MFE).
 * Key dependencies: src/utils/fetchJson.js; src/notifications/notificationBus.js;
 *   src/live/adminLiveEvents.js.
 * See also: src/utils/renderActions.js (public barrel).
 */

import fetchJson from "../utils/fetchJson";
import { MOCK_API_BASE_URL } from "../utils/constants";
import { notify } from "../notifications/notificationBus";
import { navigate } from "../utils/navigate";
import { watchAdminEvents } from "../live/adminLiveEvents";

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

function formatDate(isoDate) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(isoDate));
}

const STATUS_LABELS = {
  placed: "Placed",
  "cancellation-requested": "Cancellation requested",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

function escapeAttribute(value) {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/**
 * Opens the order details page when a row is clicked or activated with Enter.
 *
 * @param {HTMLElement} tableMount - Element holding the orders table.
 */
function bindOrderRowNavigation(tableMount) {
  const openRow = (target) => {
    const row = target.closest("tr[data-order-id]");
    if (row) {
      navigate(`/orders/${encodeURIComponent(row.dataset.orderId)}`);
    }
  };
  tableMount.addEventListener("click", (event) => openRow(event.target));
  tableMount.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      openRow(event.target);
    }
  });
}

/**
 * Returns a safe numeric total from an order record.
 */
function getOrderTotalAmount(orderRecord) {
  return Number.isFinite(orderRecord.totalAmount)
    ? orderRecord.totalAmount
    : 0;
}

function buildOrderRow(orderRecord) {
  const customerName =
    orderRecord.customer?.fullName || orderRecord.customer?.username || "Unknown customer";
  const itemCount = (orderRecord.items || []).reduce(
    (accumulator, orderItem) => accumulator + (orderItem.quantity || 0),
    0,
  );
  return `
    <tr class="admin-row-link" data-order-id="${escapeAttribute(orderRecord.id)}" tabindex="0">
      <td>${orderRecord.id}</td>
      <td>${customerName}</td>
      <td>${formatDate(orderRecord.placedAt)}</td>
      <td>${STATUS_LABELS[orderRecord.status] || STATUS_LABELS.placed}</td>
      <td>${itemCount}</td>
      <td class="admin-cell-number">${formatCurrency(getOrderTotalAmount(orderRecord))}</td>
    </tr>
  `;
}

function renderOrdersTable(tableMount, ordersPayload) {
  if (ordersPayload.items.length === 0) {
    tableMount.innerHTML = `<p class="admin-empty">No orders found.</p>`;
    return;
  }
  tableMount.innerHTML = `
    <table class="admin-table">
      <thead>
        <tr>
          <th>Order</th>
          <th>Customer</th>
          <th>Placed At</th>
          <th>Status</th>
          <th>Items</th>
          <th>Total</th>
        </tr>
      </thead>
      <tbody>${ordersPayload.items.map(buildOrderRow).join("")}</tbody>
    </table>
  `;
}

/**
 * Renders the orders page with a table of all users' orders, read again on each new order,
 * status change, or reconnect.
 *
 * @param {object} appState - Shell state holding the auth session.
 * @param {HTMLElement} pageMount - Route container element.
 * @param {Array<() => void>} [cleanupFunctions] - Page cleanups run on the next render.
 * @returns {Promise<void>}
 * @sideEffects Fetches admin orders and renders the table; a failed first load shows an inline
 *   error and a toast, a failed live refresh keeps the current table.
 */
async function renderOrdersPage(appState, pageMount, cleanupFunctions = []) {
  pageMount.innerHTML = `
    <section class="admin-table-page">
      <h2>All Orders</h2>
      <div id="ordersTableMount">
        <p class="admin-loading">Loading orders…</p>
      </div>
    </section>
  `;
  const tableMount = pageMount.querySelector("#ordersTableMount");
  bindOrderRowNavigation(tableMount);
  let disposed = false;
  let latestRequestId = 0;
  const isCurrent = (requestId) => !disposed && requestId === latestRequestId;

  async function loadAndRender(isFirstLoad) {
    const requestId = ++latestRequestId;
    try {
      const ordersPayload = await fetchJson(`${MOCK_API_BASE_URL}/admin/orders`, {
        headers: { Authorization: `Bearer ${appState.authToken}` },
      });
      if (isCurrent(requestId)) {
        renderOrdersTable(tableMount, ordersPayload);
      }
    } catch (error) {
      if (!isCurrent(requestId)) {
        return;
      }
      if (!isFirstLoad) {
        console.warn("Orders live refresh failed", error);
        return;
      }
      tableMount.innerHTML = `<p class="admin-error">Unable to load orders.</p>`;
      notify({
        type: "error",
        title: "Orders unavailable",
        message: "Unable to load all orders.",
      });
    }
  }

  cleanupFunctions.push(
    watchAdminEvents({
      authToken: appState.authToken,
      eventNames: ["order.created", "order.status-changed"],
      onChange: () => void loadAndRender(false),
    }),
    () => {
      disposed = true;
    },
  );
  await loadAndRender(true);
}

export { renderOrdersPage };
