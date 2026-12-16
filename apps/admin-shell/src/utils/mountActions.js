import { isAuthenticated } from "./authActions";
import { navigate } from "./navigate";
import { handleNotificationsSlot } from "../notifications/serverInbox";

function buildHeaderState(appState) {
  return {
    appType: "admin",
    totalPrice: 0,
    itemCount: 0,
    isAuthenticated: isAuthenticated(appState),
    currentUserName:
      appState.currentUser?.fullName || appState.currentUser?.username || "",
  };
}

function mountHeaderAndFooter(appState, layoutMounts, modules) {
  modules.mountHeader(layoutMounts.headerMount, {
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

export { mountHeaderAndFooter };
