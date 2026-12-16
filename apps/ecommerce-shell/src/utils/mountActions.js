import { getCartTotalValue, getCartItemCount } from "./cartActions";
import { isAuthenticated } from "./authActions";
import { navigate } from "./navigate";
import { handleNotificationsSlot } from "../notifications/serverInbox";

let currentHeader = null;

function buildHeaderState(appState) {
  return {
    appType: "ecommerce",
    totalPrice: getCartTotalValue(appState),
    itemCount: getCartItemCount(appState),
    isAuthenticated: isAuthenticated(appState),
    currentUserName:
      appState.currentUser?.fullName || appState.currentUser?.username || "",
  };
}

function mountHeaderAndFooter(appState, layoutMounts, modules) {
  currentHeader = modules.mountHeader(layoutMounts.headerMount, {
    state: buildHeaderState(appState),
    onNavigate: (path) => navigate(path),
    onLogout: () => window.dispatchEvent(new CustomEvent("auth:logout-request")),
    onNotificationsSlot: handleNotificationsSlot,
  });

  const footerElement = document.createElement("vue-footer-mfe");
  footerElement.setAttribute(
    "message",
    "© 2026 Benchmark Micro Frontend Environment. All rights reserved.",
  );
  layoutMounts.footerMount.appendChild(footerElement);
}

/**
 * Updates the mounted header in place (e.g. cart totals after a cart from another tab).
 *
 * @param {object} partialState - Header state fields to change.
 */
function updateHeader(partialState) {
  currentHeader?.update(partialState);
}

export { mountHeaderAndFooter, updateHeader };
