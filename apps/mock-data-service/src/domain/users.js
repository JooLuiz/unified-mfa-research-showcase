/**
 * Current-user and login use cases.
 * Role: Looks up, updates, and authenticates user records so every caller (HTTP route or gateway
 *   handler) returns the same public user and failure codes.
 * Not in this file: Token format and parsing (src/domain/auth.js) or how a caller learns the user id
 *   (HTTP Authorization header or gateway credential).
 * Key dependencies: users.json via the JSON store; src/domain/auth.js; src/domain/useCaseCodes.js.
 * See also: src/routes/userRoutes.js; src/routes/authRoutes.js.
 */

const { buildAuthToken, buildPublicUser } = require("./auth");
const { USER_NOT_FOUND_CODE } = require("./useCaseCodes");

const INVALID_CREDENTIALS_CODE = "invalid-credentials";

/**
 * @param {{ jsonStore: object, userId: string }} getInput - Store and authenticated user id.
 * @returns {Promise<{ ok: true, result: object } | { ok: false, code: string }>} Public user.
 */
async function getCurrentUser({ jsonStore, userId }) {
  const usersData = await jsonStore.readJsonFile("users.json");
  const matchingUser = usersData.find((userRecord) => userRecord.id === userId);
  if (!matchingUser) {
    return { ok: false, code: USER_NOT_FOUND_CODE };
  }
  return { ok: true, result: buildPublicUser(matchingUser) };
}

/**
 * Applies the editable profile fields: fullName, gender, and a partial address.
 *
 * @param {{ jsonStore: object, userId: string, update: object | null | undefined }} updateInput - Store, user id, and requested fields.
 * @returns {Promise<{ ok: true, result: object } | { ok: false, code: string }>} Updated public user.
 * @sideEffects Writes users.json.
 */
async function updateCurrentUser({ jsonStore, userId, update }) {
  const usersData = await jsonStore.readJsonFile("users.json");
  const matchingUserIndex = usersData.findIndex((userRecord) => userRecord.id === userId);
  if (matchingUserIndex === -1) {
    return { ok: false, code: USER_NOT_FOUND_CODE };
  }
  const matchingUser = usersData[matchingUserIndex];
  const updatePayload = update || {};
  if (typeof updatePayload.fullName === "string") {
    matchingUser.fullName = updatePayload.fullName;
  }
  if (typeof updatePayload.gender === "string") {
    matchingUser.gender = updatePayload.gender;
  }
  if (updatePayload.address && typeof updatePayload.address === "object") {
    matchingUser.address = { ...matchingUser.address, ...updatePayload.address };
  }
  usersData[matchingUserIndex] = matchingUser;
  await jsonStore.writeJsonFile("users.json", usersData);
  return { ok: true, result: buildPublicUser(matchingUser) };
}

/**
 * Matches a username or email and a password.
 *
 * @param {{ jsonStore: object, username: unknown, password: unknown }} loginInput - Store and credentials.
 * @returns {Promise<{ ok: true, result: { token: string, user: object } } | { ok: false, code: string }>}
 */
async function authenticateUser({ jsonStore, username, password }) {
  const usersData = await jsonStore.readJsonFile("users.json");
  const matchingUser = usersData.find(
    (userRecord) =>
      (userRecord.username === username || userRecord.email === username) &&
      userRecord.password === password,
  );
  if (!matchingUser) {
    return { ok: false, code: INVALID_CREDENTIALS_CODE };
  }
  return {
    ok: true,
    result: { token: buildAuthToken(matchingUser), user: buildPublicUser(matchingUser) },
  };
}

module.exports = {
  INVALID_CREDENTIALS_CODE,
  authenticateUser,
  getCurrentUser,
  updateCurrentUser,
};
