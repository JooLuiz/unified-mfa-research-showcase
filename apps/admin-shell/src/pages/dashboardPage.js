/**
 * Renders the admin dashboard route for the admin shell.
 * Role: Loads all orders and posts and renders summary cards with totals, kept live by
 *   reading both again on each new order or post.
 * Not in this file: Table rendering (orders/posts pages) or auth guard (main.js).
 * Key dependencies: src/utils/fetchJson.js; src/notifications/notificationBus.js;
 *   src/live/adminLiveEvents.js.
 * See also: src/utils/renderActions.js (public barrel).
 */

import fetchJson from "../utils/fetchJson";
import { MOCK_API_BASE_URL } from "../utils/constants";
import { notify } from "../notifications/notificationBus";
import { watchAdminEvents } from "../live/adminLiveEvents";

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

/**
 * Returns a safe numeric total from an order record.
 */
function getOrderTotalAmount(orderRecord) {
  return Number.isFinite(orderRecord.totalAmount)
    ? orderRecord.totalAmount
    : 0;
}

function renderSummaryCards(cardsMount, ordersPayload, postsPayload) {
  const totalRevenue = ordersPayload.items.reduce(
    (accumulator, orderRecord) => accumulator + getOrderTotalAmount(orderRecord),
    0,
  );
  cardsMount.innerHTML = `
    <article class="admin-summary-card">
      <h3>Total Orders</h3>
      <p class="admin-summary-value">${ordersPayload.total}</p>
    </article>
    <article class="admin-summary-card">
      <h3>Total Posts</h3>
      <p class="admin-summary-value">${postsPayload.total}</p>
    </article>
    <article class="admin-summary-card">
      <h3>Total Revenue</h3>
      <p class="admin-summary-value">${formatCurrency(totalRevenue)}</p>
    </article>
  `;
}

/**
 * Renders the dashboard page with summary cards for all orders and posts, and reads both
 * again on each new order or post (and after a reconnect).
 *
 * @param {object} appState - Shell state holding the auth session.
 * @param {HTMLElement} pageMount - Route container element.
 * @param {Array<() => void>} [cleanupFunctions] - Page cleanups run on the next render.
 * @returns {Promise<void>}
 * @sideEffects Fetches admin data and renders summary cards; a failed first load shows an inline
 *   error and a toast, a failed live refresh keeps the current cards.
 */
async function renderDashboardPage(appState, pageMount, cleanupFunctions = []) {
  pageMount.innerHTML = `
    <section class="admin-dashboard">
      <h2>Admin Dashboard</h2>
      <div id="dashboardCards" class="admin-dashboard-cards">
        <p class="admin-loading">Loading summary…</p>
      </div>
    </section>
  `;
  const cardsMount = pageMount.querySelector("#dashboardCards");
  let disposed = false;
  let latestRequestId = 0;
  const isCurrent = (requestId) => !disposed && requestId === latestRequestId;

  async function loadAndRender(isFirstLoad) {
    const requestId = ++latestRequestId;
    try {
      const requestOptions = {
        headers: { Authorization: `Bearer ${appState.authToken}` },
      };
      const [ordersPayload, postsPayload] = await Promise.all([
        fetchJson(`${MOCK_API_BASE_URL}/admin/orders`, requestOptions),
        fetchJson(`${MOCK_API_BASE_URL}/admin/posts`, requestOptions),
      ]);
      if (isCurrent(requestId)) {
        renderSummaryCards(cardsMount, ordersPayload, postsPayload);
      }
    } catch (error) {
      if (!isCurrent(requestId)) {
        return;
      }
      if (!isFirstLoad) {
        console.warn("Dashboard live refresh failed", error);
        return;
      }
      cardsMount.innerHTML = `
        <p class="admin-error">Unable to load dashboard data.</p>
      `;
      notify({
        type: "error",
        title: "Dashboard unavailable",
        message: "Unable to load orders and posts summary.",
      });
    }
  }

  cleanupFunctions.push(
    watchAdminEvents({
      authToken: appState.authToken,
      eventNames: ["order.created", "post.created"],
      onChange: () => void loadAndRender(false),
    }),
    () => {
      disposed = true;
    },
  );
  await loadAndRender(true);
}

export { renderDashboardPage };
