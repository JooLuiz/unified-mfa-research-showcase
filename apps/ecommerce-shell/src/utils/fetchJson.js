/**
 * Fetches JSON and fails on non-2xx responses.
 * The thrown error carries `status` and the parsed `body` (when JSON) so callers can read
 * details such as the `available` units of a 409 stock conflict.
 *
 * @param {string} url - Request URL.
 * @param {RequestInit} [options] - fetch options.
 * @returns {Promise<any>} Parsed JSON body.
 */
async function fetchJson(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const error = new Error(
      `Request failed: ${response.status} ${response.statusText}`,
    );
    error.status = response.status;
    error.body = await response.json().catch(() => null);
    throw error;
  }
  return response.json();
}

export default fetchJson;
