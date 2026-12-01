/**
 * Reads what the mock data service stored, so a spec asserts the saved outcome on every branch.
 * Role: Test-only reader for specs that check a submitted form, post, or order reached the store,
 *   whatever channel the browser used to send it.
 * Not in this file: Writing or seeding data (e2e/support/seed-*.js) or resetting it
 *   (e2e/support/reset-mock-data.js).
 * Key dependencies: apps/mock-data-service/data/*.json.
 * See also: e2e/support/seed-order.js.
 */

const fs = require("fs/promises");
const path = require("path");

const DATA_DIRECTORY = path.resolve("apps/mock-data-service/data");

/**
 * Reads one stored JSON file, or the fallback when the file does not exist yet.
 *
 * @param {string} fileName - File under the data directory (e.g. "faq-answers.json").
 * @param {unknown} [fallbackValue] - Value returned when the file is missing or mid-write.
 * @returns {Promise<any>} Parsed file contents.
 */
async function readMockData(fileName, fallbackValue = []) {
  try {
    return JSON.parse(await fs.readFile(path.join(DATA_DIRECTORY, fileName), "utf8"));
  } catch (error) {
    if (error && (error.code === "ENOENT" || error instanceof SyntaxError)) {
      return fallbackValue;
    }
    throw error;
  }
}

module.exports = { readMockData };
