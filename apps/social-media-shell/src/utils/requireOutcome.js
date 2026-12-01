/**
 * Unwraps a server read outcome for social-media-shell callers that handle failure with try/catch.
 * Role: Returns the value stored under one key of an { ok: true } outcome and rejects an
 *   { ok: false, code } outcome, so page loaders keep one error path.
 * Not in this file: Sending the read (src/events/eventBus.js shellTransport and the @shared clients).
 * Key dependencies: None.
 * See also: src/utils/loadData.js.
 */

/**
 * @param {Promise<{ ok: boolean, code?: string, [key: string]: unknown }>} outcomePromise - Read outcome.
 * @param {string} key - Outcome property that holds the value.
 * @returns {Promise<any>} The value under key.
 * @throws {Error} When the outcome is not ok. error.code holds the outcome code.
 */
async function requireOutcome(outcomePromise, key) {
  const outcome = await outcomePromise;
  if (!outcome || !outcome.ok) {
    const failure = new Error(`Request failed: ${outcome?.code || "request-failed"}`);
    failure.code = outcome?.code || "request-failed";
    throw failure;
  }
  return outcome[key];
}

export default requireOutcome;
