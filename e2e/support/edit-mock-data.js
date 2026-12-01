/**
 * Changes what the mock data service has stored, so a spec reaches a failure state through real
 *   server behavior on every branch.
 * Role: Test-only editor for specs that need a missing record or an unreadable file instead of
 *   intercepting the browser's requests.
 * Not in this file: Seeding happy-path rows (e2e/support/seed-*.js) or putting the data back
 *   (e2e/support/reset-mock-data.js, which every spec runs before each test).
 * Key dependencies: apps/mock-data-service/data/*.json.
 * See also: e2e/support/read-mock-data.js.
 */

const fs = require("fs/promises");
const path = require("path");

const DATA_DIRECTORY = path.resolve("apps/mock-data-service/data");

/**
 * Rewrites one stored JSON file.
 *
 * @param {string} fileName - File under the data directory (e.g. "banners.json").
 * @param {(data: any) => any} change - Returns the new contents from the current ones.
 * @returns {Promise<void>}
 * @sideEffects Writes the file.
 */
async function updateMockData(fileName, change) {
  const filePath = path.join(DATA_DIRECTORY, fileName);
  const current = JSON.parse(await fs.readFile(filePath, "utf8"));
  await fs.writeFile(filePath, `${JSON.stringify(change(current), null, 2)}\n`);
}

/**
 * Replaces one stored file with text the server cannot parse, so every read of it fails.
 *
 * @param {string} fileName - File under the data directory.
 * @returns {Promise<void>}
 * @sideEffects Writes the file.
 */
async function breakMockData(fileName) {
  await fs.writeFile(path.join(DATA_DIRECTORY, fileName), "{ not json");
}

/**
 * Removes one user record, so the server rejects that user's next request.
 *
 * @param {string} username - Username of the record to remove (e.g. "bruno.silva").
 * @returns {Promise<void>}
 * @sideEffects Writes users.json.
 */
async function removeStoredUser(username) {
  await updateMockData("users.json", (users) =>
    users.filter((userRecord) => userRecord.username !== username),
  );
}

module.exports = { breakMockData, removeStoredUser, updateMockData };
