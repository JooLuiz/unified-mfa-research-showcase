/**
 * Live admin events for the admin shell.
 * Role: Opens one EventSource on the orders, posts and likes channels for a page and calls the
 *   page back (debounced) when a listed event arrives or the connection comes back, since events
 *   sent while offline are lost.
 * Not in this file: Fetching or rendering the tables (src/pages/).
 * Key dependencies: Mock data service GET /api/events?channels=orders,posts,likes&token=...
 * See also: src/pages/dashboardPage.js, src/pages/ordersPage.js, src/pages/postsPage.js.
 */

import { MOCK_API_BASE_URL } from "../utils/constants";

const ADMIN_CHANNELS = "orders,posts,likes";
const REFRESH_DELAY_MS = 300;

/**
 * Calls onChange when one of the events arrives or after a reconnect.
 *
 * @param {{ authToken: string|null, eventNames: string[], onChange: () => void }} options
 * @returns {() => void} Stops watching.
 */
function watchAdminEvents({ authToken, eventNames, onChange }) {
  if (!authToken) {
    return () => {};
  }
  let refreshTimer = null;
  let lostConnection = false;
  const scheduleRefresh = () => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(onChange, REFRESH_DELAY_MS);
  };

  const token = encodeURIComponent(authToken);
  const eventSource = new EventSource(
    `${MOCK_API_BASE_URL}/events?channels=${ADMIN_CHANNELS}&token=${token}`,
  );
  eventSource.addEventListener("open", () => {
    if (lostConnection) {
      lostConnection = false;
      scheduleRefresh();
    }
  });
  eventSource.addEventListener("error", () => {
    lostConnection = true;
  });
  eventNames.forEach((eventName) => eventSource.addEventListener(eventName, scheduleRefresh));

  return () => {
    clearTimeout(refreshTimer);
    eventSource.close();
  };
}

export { watchAdminEvents };
