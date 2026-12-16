/**
 * Loads the signed-in user's profile for the account page.
 * Role: Reads GET /users/me and stores the fresh user without re-rendering the app.
 * Not in this file: Account updates (src/commands/accountCommands.js) or page layout (src/pages/accountPage.js).
 * Key dependencies: Mock data service GET /api/users/me; src/notifications/notificationBus.js.
 * See also: src/utils/authActions.js (replaceCurrentUser).
 */

import { replaceCurrentUser } from "../utils/authActions";
import { MOCK_API_BASE_URL } from "../utils/constants";
import fetchJson from "../utils/fetchJson";
import { notify } from "../notifications/notificationBus";

/**
 * Fetches the current user and replaces the cached one in shell state.
 *
 * @param {object} appState - Shell state holding the auth session.
 * @returns {Promise<object|null>} The fresh user, or null when the request failed.
 * @sideEffects Persists the user; a failure other than a revoked session shows an error toast
 *   and leaves the cached user in place.
 */
async function loadCurrentUser(appState) {
  if (!appState.authToken) {
    return null;
  }
  try {
    const user = await fetchJson(`${MOCK_API_BASE_URL}/users/me`, {
      headers: { Authorization: `Bearer ${appState.authToken}` },
    });
    replaceCurrentUser(appState, user);
    return user;
  } catch (error) {
    if (error.body?.code !== "session_revoked") {
      console.warn("loadCurrentUser - error", error);
      notify({
        type: "error",
        title: "Profile unavailable",
        message: "Showing your saved profile.",
      });
    }
    return null;
  }
}

export { loadCurrentUser };
