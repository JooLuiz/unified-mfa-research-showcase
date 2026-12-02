/**
 * Stores one FAQ submission.
 * Role: Validates and trims the form fields, then appends the answer to faq-answers.json, so every
 *   caller (HTTP route or gateway handler) stores the same row.
 * Not in this file: How a caller learns the optional user id or receives the outcome.
 * Key dependencies: faq-answers.json via the JSON store; src/domain/identifiers.js;
 *   src/domain/useCaseCodes.js.
 * See also: src/routes/faqRoutes.js (POST /faq).
 */

const { generateIdentifier } = require("./identifiers");
const { INVALID_REQUEST_CODE } = require("./useCaseCodes");

const FAQ_ANSWERS_FILE_NAME = "faq-answers.json";

/**
 * @param {unknown} value - Raw form field.
 * @returns {string} Trimmed text, or "" when the field is not a string.
 */
function trimText(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Stores one FAQ answer.
 *
 * @param {{ jsonStore: object, userId?: string | null, payload: object | null | undefined }} submitInput - Store, optional signed-in user, and form fields.
 * @returns {Promise<{ ok: true, result: object } | { ok: false, code: string }>} The stored answer,
 *   or INVALID_REQUEST_CODE when name, email, or question is missing.
 * @sideEffects Writes faq-answers.json.
 */
async function submitFaqAnswer({ jsonStore, userId = null, payload }) {
  const faqPayload = payload || {};
  const name = trimText(faqPayload.name);
  const email = trimText(faqPayload.email);
  const question = trimText(faqPayload.question);
  if (!name || !email || !question) {
    return { ok: false, code: INVALID_REQUEST_CODE };
  }

  const faqAnswer = {
    id: generateIdentifier("faq"),
    name,
    email,
    question,
    contactMethod: trimText(faqPayload.contactMethod),
    submittedAt: new Date().toISOString(),
    submittedByUserId: userId || null,
  };
  const faqAnswers = await jsonStore.readJsonFileWithDefault(FAQ_ANSWERS_FILE_NAME, []);
  faqAnswers.push(faqAnswer);
  await jsonStore.writeJsonFile(FAQ_ANSWERS_FILE_NAME, faqAnswers);
  return { ok: true, result: faqAnswer };
}

module.exports = { submitFaqAnswer };
