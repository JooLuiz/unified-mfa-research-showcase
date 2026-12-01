/**
 * Renders the login route for the admin shell.
 * Role: Mounts the login MFE with shell auth storage keys and requiredRole; session handoff is mesh-driven.
 * Not in this file: Credential validation (login MFE); welcome toast (main onAuthSessionChanged).
 * Key dependencies: src/utils/authActions.js; src/utils/constants.js.
 * See also: src/utils/renderActions.js (public barrel); MESH_IMPLEMENTATIONS/remote-intents.md.
 */

import { navigate } from "../utils/navigate";
import {
  isAdminAuthenticated,
  consumePostLoginRedirect,
} from "../utils/authActions";
import {
  MOCK_API_BASE_URL,
  AUTH_TOKEN_STORAGE_KEY,
  AUTH_USER_STORAGE_KEY,
} from "../utils/constants";
import { shellTransport } from "../events/eventBus";

/**
 * Renders the login page, redirecting away when already authenticated as admin.
 *
 * @param {object} appState - Shell state holding the auth session.
 * @param {HTMLElement} pageMount - Route container element.
 * @param {object} modules - Loaded remote module mount functions.
 * @param {Array<() => void>} activeCleanupFunctions - Cleanup registry for the current route.
 * @returns {Promise<void>}
 */
async function renderLoginPage(appState, pageMount, modules, activeCleanupFunctions) {
  if (isAdminAuthenticated(appState)) {
    const redirectPath = consumePostLoginRedirect() || "/";
    navigate(redirectPath);
    return;
  }

  pageMount.innerHTML = `<section id="loginMount" class="page-content"></section>`;
  const loginMount = pageMount.querySelector("#loginMount");

  activeCleanupFunctions.push(
    modules.mountLoginForm(loginMount, {
      apiBaseUrl: MOCK_API_BASE_URL,
      transport: shellTransport,
      redirectAfterLogin: consumePostLoginRedirect(),
      authTokenStorageKey: AUTH_TOKEN_STORAGE_KEY,
      authUserStorageKey: AUTH_USER_STORAGE_KEY,
      defaultRedirectPath: "/",
      requiredRole: "admin",
    }),
  );
}

export { renderLoginPage };
