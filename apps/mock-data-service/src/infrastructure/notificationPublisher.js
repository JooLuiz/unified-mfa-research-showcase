/**
 * Stores and delivers notifications for the mock data service.
 * Role: Appends records to notifications.json and pushes them on the private `notifications` SSE channel.
 * Not in this file: Record texts (src/domain/notifications.js) or the inbox routes.
 * Key dependencies: The JSON store and the event hub.
 * See also: src/routes/notificationRoutes.js.
 */

const { isAdminUser } = require("../domain/auth");

const NOTIFICATIONS_FILE = "notifications.json";
const NOTIFICATIONS_CHANNEL = "notifications";

/**
 * Creates the notification publisher.
 *
 * @param {{ jsonStore: object, eventHub: object }} dependencies
 * @returns {object} Publisher API.
 */
function createNotificationPublisher({ jsonStore, eventHub }) {
  /**
   * Ids of every admin user.
   *
   * @returns {Promise<string[]>} Admin ids.
   */
  async function readAdminIds() {
    const usersData = await jsonStore.readJsonFile("users.json");
    return usersData.filter(isAdminUser).map((userRecord) => userRecord.id);
  }

  /**
   * Saves the records and pushes each one to its recipient.
   *
   * @param {object[]} records - Records from src/domain/notifications.js.
   * @returns {Promise<void>}
   */
  async function notifyUsers(records) {
    if (records.length === 0) {
      return;
    }
    const stored = await jsonStore.readJsonFileWithDefault(NOTIFICATIONS_FILE, []);
    stored.push(...records);
    await jsonStore.writeJsonFile(NOTIFICATIONS_FILE, stored);
    for (const record of records) {
      publishToUser(record.userId, "notification.created", record);
    }
  }

  /**
   * Same as notifyUsers, but never throws: a failed notification must not fail the order request.
   *
   * @param {() => Promise<object[]>|object[]} buildRecords - Builds the records.
   * @returns {Promise<void>}
   */
  async function notifySafely(buildRecords) {
    try {
      await notifyUsers(await buildRecords());
    } catch (error) {
      console.error("Unable to send notifications", error);
    }
  }

  /**
   * Pushes an inbox event to one user's connections.
   *
   * @param {string} userId - Recipient.
   * @param {string} event - Event name.
   * @param {unknown} data - Payload.
   */
  function publishToUser(userId, event, data) {
    eventHub.publish({ channel: NOTIFICATIONS_CHANNEL, event, data, userId });
  }

  return { readAdminIds, notifyUsers, notifySafely, publishToUser };
}

module.exports = { createNotificationPublisher, NOTIFICATIONS_FILE };
