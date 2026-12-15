/**
 * Connects the social media shell to the notifications MFE.
 * Role: Starts the live inbox for the signed-in user, turns new server notifications into toasts,
 *   mounts the header bell and the /notifications page, and opens a notification link (marking it read).
 * Not in this file: Toast rendering (src/notifications/notificationCenter.js) or inbox state (notifications MFE).
 * Key dependencies: Remotes notifications/NotificationInbox, NotificationBell and NotificationsPage.
 * See also: src/notifications/notificationBus.js.
 */

import { notify } from "./notificationBus";
import { navigate } from "../utils/navigate";
import { MOCK_API_BASE_URL } from "../utils/constants";

const INBOX_APP = "social";

const notificationModules = Promise.all([
  import("notifications/NotificationInbox"),
  import("notifications/NotificationBell"),
  import("notifications/NotificationsPage"),
]).then(([inboxModule, bellModule, pageModule]) => ({
  ...inboxModule,
  mountNotificationBell: bellModule.mountNotificationBell,
  mountNotificationsPage: pageModule.mountNotificationsPage,
}));

let unmountCurrentBell = null;

/**
 * Unmounts the header bell, if one is mounted.
 *
 * @returns {void}
 */
function unmountNotificationBell() {
  unmountCurrentBell?.();
  unmountCurrentBell = null;
}

function warnUnavailable(error) {
  console.warn("Notifications remote unavailable", error);
}

/**
 * Starts, keeps or stops the live inbox to match the current session.
 *
 * @param {{ authToken: string|null }} appState - Shell state.
 * @returns {void}
 */
function syncServerInbox(appState) {
  if (!appState.authToken) {
    unmountNotificationBell();
  }
  notificationModules
    .then((modules) =>
      modules.startNotificationInbox({
        apiBaseUrl: MOCK_API_BASE_URL,
        authToken: appState.authToken,
        app: INBOX_APP,
        onNew: (record) =>
          notify({
            type: "info",
            title: record.title,
            message: record.message,
            link: record.link,
            notificationId: record.id,
          }),
      }),
    )
    .catch(warnUnavailable);
}

/**
 * Navigates to a notification link and marks the notification as read.
 *
 * @param {string} link - Shell path.
 * @param {string} [notificationId] - Notification to mark as read.
 * @returns {void}
 */
function openNotificationLink(link, notificationId) {
  if (notificationId) {
    notificationModules
      .then((modules) => modules.markNotificationRead(notificationId))
      .catch(warnUnavailable);
  }
  if (link) {
    navigate(link);
  }
}

/**
 * Mounts the bell into the header slot, replacing any earlier bell.
 *
 * @param {HTMLElement} headerElement - The react-header-mfe element (before it is attached).
 * @returns {void}
 */
function attachNotificationBell(headerElement) {
  headerElement.addEventListener("host:notifications-slot", (event) => {
    const slotElement = event.detail?.element;
    if (!slotElement) {
      return;
    }
    notificationModules
      .then((modules) => {
        unmountNotificationBell();
        unmountCurrentBell = modules.mountNotificationBell(slotElement, {
          onOpenLink: (link) => openNotificationLink(link),
        });
      })
      .catch(warnUnavailable);
  });
}

/**
 * Renders the /notifications page.
 *
 * @param {HTMLElement} pageMount - Page container.
 * @param {Array<() => void>} cleanupFunctions - Page cleanups run on the next render.
 * @returns {Promise<void>}
 */
async function renderNotificationsPage(pageMount, cleanupFunctions) {
  try {
    const modules = await notificationModules;
    const pageElement = document.createElement("div");
    pageMount.appendChild(pageElement);
    cleanupFunctions.push(
      modules.mountNotificationsPage(pageElement, {
        onOpenLink: (link) => openNotificationLink(link),
      }),
    );
  } catch (error) {
    warnUnavailable(error);
    pageMount.innerHTML = `<section class="notice-box"><h2>Notifications are unavailable</h2></section>`;
  }
}

export { syncServerInbox, openNotificationLink, attachNotificationBell, renderNotificationsPage };
