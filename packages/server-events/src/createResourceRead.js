/**
 * Builds a request descriptor for one server read.
 * Role: Gives every resource read the same shape: GET the path, send the Bearer token when there
 *   is one, and read the body into { ok, [key] } or a failure code.
 * Not in this file: Which reads exist (src/catalogEndpoints.js, src/postEndpoints.js,
 *   src/accountEndpoints.js, src/orderEndpoints.js).
 * Key dependencies: src/readResponse.js.
 * See also: src/createServerEvents.js.
 */

import { readResourceOutcome } from "./readResponse.js";

/**
 * @param {string} authToken
 * @returns {Record<string, string>}
 */
function readHeaders(authToken) {
  return authToken ? { Authorization: `Bearer ${authToken}` } : {};
}

/**
 * @param {{ path: (payload: object) => string, key: string }} readInput - Path builder and outcome key.
 * @returns {{ method: "GET", path: Function, headers: Function, parse: Function }} Request descriptor.
 */
function createResourceRead({ path, key }) {
  return {
    method: "GET",
    path,
    headers: readHeaders,
    parse(response) {
      return readResourceOutcome(response, key);
    },
  };
}

export { createResourceRead };
