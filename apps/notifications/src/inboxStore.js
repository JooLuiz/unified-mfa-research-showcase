/**
 * Live notification inbox shared by the bell and the notifications page.
 * Role: Holds the inbox for the signed-in user, keeps it live through the private `notifications`
 *   SSE channel, and reloads it after a reconnect (events sent while offline are lost).
 * Not in this file: Rendering (src/notification-bell.js, src/notifications-page.js) or toasts (the shell's).
 * Key dependencies: src/inboxApi.js; GET /api/events?channels=notifications&token=...
 * See also: src/useInbox.js.
 */

import { fetchInbox, putAllNotificationsRead, putNotificationRead } from "./inboxApi";

const EMPTY_SNAPSHOT = { items: [], unreadCount: 0, isActive: false };

let snapshot = EMPTY_SNAPSHOT;
let session = null;
const listeners = new Set();

function setSnapshot(nextSnapshot) {
  snapshot = nextSnapshot;
  listeners.forEach((listener) => listener());
}

function countUnread(items) {
  return items.filter((item) => !item.read).length;
}

function setItems(items) {
  setSnapshot({ items, unreadCount: countUnread(items), isActive: true });
}

async function reload(currentSession) {
  try {
    const inbox = await fetchInbox(currentSession);
    if (session === currentSession) {
      setItems(inbox.items);
    }
  } catch (error) {
    console.warn("Unable to load notifications", error);
  }
}

function openEvents(currentSession) {
  const token = encodeURIComponent(currentSession.authToken);
  const eventSource = new EventSource(
    `${currentSession.apiBaseUrl}/events?channels=notifications&token=${token}`,
  );
  let hasOpenedOnce = false;

  eventSource.addEventListener("open", () => {
    if (hasOpenedOnce) {
      void reload(currentSession);
    }
    hasOpenedOnce = true;
  });
  eventSource.addEventListener("notification.created", (event) => {
    const record = JSON.parse(event.data);
    if (record.app !== currentSession.app || snapshot.items.some((item) => item.id === record.id)) {
      return;
    }
    setItems([record, ...snapshot.items]);
    currentSession.onNew?.(record);
  });
  eventSource.addEventListener("notification.read", (event) => {
    const { id } = JSON.parse(event.data);
    applyRead((item) => item.id === id);
  });
  eventSource.addEventListener("notification.read-all", (event) => {
    const { app } = JSON.parse(event.data) || {};
    if (!app || app === currentSession.app) {
      applyRead(() => true);
    }
  });
  return eventSource;
}

function applyRead(isTarget) {
  setItems(snapshot.items.map((item) => (isTarget(item) ? { ...item, read: true } : item)));
}

/**
 * Starts (or keeps) the inbox for a user and app. Calling it again with the same token and app is a no-op.
 *
 * @param {{ apiBaseUrl: string, authToken: string|null, app: "ecommerce"|"social"|"admin", onNew?: (record: object) => void }} config
 * @returns {void}
 * @sideEffects Opens or closes an EventSource and loads the inbox.
 */
function startNotificationInbox(config) {
  if (!config.authToken) {
    stopNotificationInbox();
    return;
  }
  if (session && session.authToken === config.authToken && session.app === config.app) {
    session.onNew = config.onNew;
    return;
  }
  stopNotificationInbox();
  const nextSession = { ...config };
  session = nextSession;
  setSnapshot({ ...EMPTY_SNAPSHOT, isActive: true });
  nextSession.eventSource = openEvents(nextSession);
  void reload(nextSession);
}

/**
 * Closes the connection and clears the inbox (logout).
 *
 * @returns {void}
 */
function stopNotificationInbox() {
  session?.eventSource?.close();
  session = null;
  setSnapshot(EMPTY_SNAPSHOT);
}

/**
 * Marks one notification as read (optimistic).
 *
 * @param {string} notificationId - Notification id.
 * @returns {Promise<void>}
 */
async function markNotificationRead(notificationId) {
  if (!session || !notificationId) {
    return;
  }
  applyRead((item) => item.id === notificationId);
  try {
    await putNotificationRead(session, notificationId);
  } catch (error) {
    console.warn("Unable to mark notification as read", error);
    void reload(session);
  }
}

/**
 * Marks every notification of the current app as read (optimistic).
 *
 * @returns {Promise<void>}
 */
async function markAllNotificationsRead() {
  if (!session) {
    return;
  }
  applyRead(() => true);
  try {
    await putAllNotificationsRead(session);
  } catch (error) {
    console.warn("Unable to mark notifications as read", error);
    void reload(session);
  }
}

function subscribeToInbox(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getInboxSnapshot() {
  return snapshot;
}

export {
  startNotificationInbox,
  stopNotificationInbox,
  markNotificationRead,
  markAllNotificationsRead,
  subscribeToInbox,
  getInboxSnapshot,
};
