/**
 * Builds request descriptors for server reads and writes.
 * Role: Gives every request the gateway answers the same shape: publish the request key on the
 *   server-request topic, forward the named payload fields, and wait for "<key>:accepted" or
 *   "<key>:rejected". createResourceRead is the one-resource read built on it.
 * Not in this file: Reply routing (src/openEventConnection.js) or which requests exist
 *   (src/catalogEndpoints.js, src/postEndpoints.js, src/accountEndpoints.js,
 *   src/orderEndpoints.js, src/eventEndpoints.js).
 * Key dependencies: None.
 * See also: apps/mock-data-service/src/inbound/serverRequestTable.js (the server side of each key).
 *   On main this file builds HTTP GET descriptors (method, path, headers, parse) from a path.
 */

const SERVER_REQUEST_TOPIC = "server-request";

/**
 * @param {string} requestKey - "topic:event" the caller passes to transport.request.
 * @param {{ fields?: string[], toOutcome: (payload: object) => object, toRejection?: (payload: object) => object, [option: string]: unknown }} commandInput
 *   - Payload fields to forward, the accept reader, an optional reject reader, and descriptor
 *   options such as rejectWithoutAuth, missingAuthResult, resultWithoutRequest, or networkResult.
 * @returns {object} Gateway command descriptor.
 */
function createServerRequest(requestKey, { fields = [], ...options }) {
  return {
    publishTopic: SERVER_REQUEST_TOPIC,
    publishEvent: requestKey,
    acceptEvent: `${requestKey}:accepted`,
    rejectEvent: `${requestKey}:rejected`,
    toGatewayPayload(payload, requestId) {
      const forwarded = { requestId };
      fields.forEach((field) => {
        if (payload[field] !== undefined) {
          forwarded[field] = payload[field];
        }
      });
      return forwarded;
    },
    ...options,
  };
}

/**
 * Builds the descriptor for a read whose reply carries one resource.
 *
 * @param {{ request: string, key: string, fields?: string[] }} readInput - Request key, outcome key, and forwarded fields.
 * @returns {object} Gateway command descriptor resolving { ok: true, [key] } or { ok: false, code }.
 */
function createResourceRead({ request, key, fields = [] }) {
  return createServerRequest(request, {
    fields,
    toOutcome(payload) {
      return { ok: true, [key]: payload[key] };
    },
  });
}

export { createResourceRead, createServerRequest };
