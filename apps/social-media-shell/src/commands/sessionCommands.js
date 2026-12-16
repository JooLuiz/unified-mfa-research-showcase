/**
 * Session commands for the shell.
 * Role: Sends POST /auth/sign-out-everywhere and logs this tab out with its own toast.
 * Not in this file: Reacting to sessions revoked elsewhere (src/live/sessionLive.js).
 * Key dependencies: Mock data service POST /api/auth/sign-out-everywhere.
 */

import { MOCK_API_BASE_URL } from "../utils/constants";
import { notify } from "../notifications/notificationBus";
import { stopSessionLive, syncSessionLive } from "../live/sessionLive";

/**
 * Revokes every session of the current user, this one included.
 * The session stream closes first so this tab shows "Signed out everywhere", not "Session ended".
 *
 * @param {{ authToken: string | null }} appState - Shell state.
 * @returns {Promise<boolean>} Whether the sessions were revoked.
 */
async function signOutEverywhere(appState) {
  if (!appState.authToken) {
    return false;
  }
  stopSessionLive();
  try {
    const response = await fetch(`${MOCK_API_BASE_URL}/auth/sign-out-everywhere`, {
      method: "POST",
      headers: { Authorization: `Bearer ${appState.authToken}` },
    });
    if (response.status === 401) {
      const body = await response.json().catch(() => null);
      if (body?.code === "session_revoked") {
        // The session already ended elsewhere: the usual "Session ended" logout applies.
        window.dispatchEvent(new CustomEvent("auth:session-revoked"));
        return false;
      }
    }
    if (!response.ok) {
      throw new Error(`Request failed: ${response.status}`);
    }
  } catch (error) {
    console.warn("signOutEverywhere - error", error);
    notify({
      type: "error",
      title: "Sign out failed",
      message: "Your other sessions are still active. Please try again.",
    });
    syncSessionLive(appState);
    return false;
  }
  notify({
    type: "success",
    title: "Signed out everywhere",
    message: "Every session of your account has ended.",
  });
  window.dispatchEvent(new CustomEvent("auth:logout-request"));
  return true;
}

export { signOutEverywhere };
