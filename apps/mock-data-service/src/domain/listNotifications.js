/**
 * Lists the caller's notification inbox for one shell.
 * Role: Validates the shell and returns that user's rows newest first, so every caller
 *   (HTTP route or gateway handler) returns the same shape and codes.
 * Not in this file: Row filtering rules (src/domain/notificationInbox.js), read marking
 *   (src/domain/markNotificationRead.js), or how a caller learns the user id.
 * Key dependencies: notificationInbox.json via the JSON store; src/domain/useCaseCodes.js.
 * See also: src/routes/notificationInboxRoutes.js (GET /notifications).
 */

const { listNotificationsForUser } = require("./notificationInbox");
const { ALLOWED_SHELLS } = require("./markNotificationRead");
const { INVALID_REQUEST_CODE } = require("./useCaseCodes");

const NOTIFICATION_INBOX_FILE_NAME = "notificationInbox.json";

/**
 * Lists one shell's inbox for a user.
 *
 * @param {{ jsonStore: object, userId: string, shell: unknown }} listInput - Store, caller, and shell.
 * @returns {Promise<{ ok: true, result: { total: number, items: object[] } } | { ok: false, code: string }>}
 *   The rows, or INVALID_REQUEST_CODE for an unknown shell.
 */
async function listNotificationsForShell({ jsonStore, userId, shell }) {
  if (typeof shell !== "string" || !ALLOWED_SHELLS.has(shell)) {
    return { ok: false, code: INVALID_REQUEST_CODE };
  }
  const inboxData = await jsonStore.readJsonFileWithDefault(NOTIFICATION_INBOX_FILE_NAME, []);
  const items = listNotificationsForUser(inboxData, userId, shell);
  return { ok: true, result: { total: items.length, items } };
}

module.exports = { listNotificationsForShell };
