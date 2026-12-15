/**
 * HTTP calls for the notification inbox.
 * Role: Reads the inbox and marks items as read on the mock data service.
 * Not in this file: Inbox state or the SSE connection (src/inboxStore.js).
 * Key dependencies: Mock data service /notifications routes.
 * See also: src/inboxStore.js.
 */

/**
 * Sends one authenticated request and returns the JSON body.
 *
 * @param {{ apiBaseUrl: string, authToken: string }} session - API base and token.
 * @param {string} path - Path after the API base.
 * @param {string} [method] - HTTP method.
 * @returns {Promise<any>} Parsed body.
 */
async function requestInbox({ apiBaseUrl, authToken }, path, method = "GET") {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method,
    headers: { Authorization: `Bearer ${authToken}` },
  });
  if (!response.ok) {
    throw new Error(`Notifications request failed (${response.status})`);
  }
  return response.json();
}

/**
 * Loads the inbox for one app.
 *
 * @param {{ apiBaseUrl: string, authToken: string, app: string }} session
 * @returns {Promise<{ items: object[], unreadCount: number }>} Inbox.
 */
function fetchInbox(session) {
  return requestInbox(session, `/notifications?app=${encodeURIComponent(session.app)}`);
}

/**
 * Marks one notification as read.
 *
 * @param {{ apiBaseUrl: string, authToken: string }} session
 * @param {string} notificationId - Notification id.
 * @returns {Promise<object>} Updated record.
 */
function putNotificationRead(session, notificationId) {
  return requestInbox(session, `/notifications/${encodeURIComponent(notificationId)}/read`, "PUT");
}

/**
 * Marks every notification of the app as read.
 *
 * @param {{ apiBaseUrl: string, authToken: string, app: string }} session
 * @returns {Promise<{ updatedCount: number }>} Result.
 */
function putAllNotificationsRead(session) {
  return requestInbox(session, `/notifications/read-all?app=${encodeURIComponent(session.app)}`, "PUT");
}

export { fetchInbox, putNotificationRead, putAllNotificationsRead };
