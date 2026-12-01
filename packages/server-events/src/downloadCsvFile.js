/**
 * Saves CSV text as a browser download.
 * Role: Turns the CSV text of an accepted export into a file save and returns only the outcome.
 * Not in this file: Which export kind maps to which path, or reading the CSV from the server reply.
 * Key dependencies: Browser Blob, URL, and document.
 * See also: apps/ecommerce-shell/src/events/eventEndpoints.js; apps/social-media-shell/src/events/eventEndpoints.js.
 */

/**
 * Saves CSV text as a file download.
 *
 * @param {string | null | undefined} csvText - CSV body the server returned, or nothing when it refused.
 * @param {string} fileName - Download name shown by the browser.
 * @returns {Promise<{ ok: boolean }>} Whether a file was saved.
 * @sideEffects Creates a temporary object URL and clicks a hidden anchor.
 */
async function downloadCsvFile(csvText, fileName) {
  if (typeof csvText !== "string") {
    return { ok: false };
  }

  let objectUrl = "";
  let downloadElement = null;
  try {
    const csvBlob = new Blob([csvText], { type: "text/csv" });
    objectUrl = URL.createObjectURL(csvBlob);
    downloadElement = document.createElement("a");
    downloadElement.href = objectUrl;
    downloadElement.download = fileName;
    downloadElement.style.display = "none";
    document.body.appendChild(downloadElement);
    downloadElement.click();
    return { ok: true };
  } finally {
    if (downloadElement) {
      downloadElement.remove();
    }
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

export { downloadCsvFile };
