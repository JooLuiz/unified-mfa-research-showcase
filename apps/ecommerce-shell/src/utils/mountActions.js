/**
 * Mounts the ecommerce header and footer for each page render.
 * Role: Passes the header its state and the host callbacks (navigate, logout, notification bell slot)
 *   as mount props, and refreshes the header state without remounting.
 * Not in this file: Page routing (src/pages/pageRenderer.js) or the header view (global_layout_header remote).
 * Key dependencies: src/events/eventBus.js publishLogoutRequested; ./cartActions; ./authActions; ./navigate.
 * See also: apps/global-layout/header/src/mount-header.js.
 */

import { publishLogoutRequested } from "../events/eventBus";
import { getCartDiscountedTotal, getCartItemCount } from "./cartActions";
import { isAuthenticated } from "./authActions";
import { navigate } from "./navigate";

function buildHeaderState(appState) {
  return {
    appType: "ecommerce",
    totalPrice: getCartDiscountedTotal(appState),
    itemCount: getCartItemCount(appState),
    isAuthenticated: isAuthenticated(appState),
    currentUserName:
      appState.currentUser?.fullName || appState.currentUser?.username || "",
  };
}

/**
 * Refreshes the mounted header from the current cart and session without remounting the page.
 *
 * @param {object} appState - Shell state holding the cart and the authenticated user.
 * @param {{ update: (nextState: object) => void } | null} headerHandle - Header handle from the last render.
 * @returns {void}
 */
function updateHeaderState(appState, headerHandle) {
  if (!headerHandle) {
    return;
  }
  headerHandle.update(buildHeaderState(appState));
}

/**
 * Mounts the header and footer into the base layout.
 *
 * @param {object} appState - Shell state.
 * @param {{ headerMount: HTMLElement, footerMount: HTMLElement }} layoutMounts - Layout containers.
 * @param {object} modules - Loaded remote mount functions.
 * @param {Array<() => void> | null | undefined} activeCleanupFunctions - Cleanup registry for the render.
 * @returns {{ update: (nextState: object) => void, unmount: () => void }} Header handle.
 * @sideEffects Mounts the header, the notification bell when the header offers a slot, and the footer.
 */
function mountHeaderAndFooter(appState, layoutMounts, modules, activeCleanupFunctions) {
  let cleanupBell = null;
  const runBellCleanup = () => {
    if (typeof cleanupBell === "function") {
      cleanupBell();
    }
    cleanupBell = null;
  };

  const headerHandle = modules.mountHeader(layoutMounts.headerMount, {
    state: buildHeaderState(appState),
    onNavigate: (path) => navigate(path),
    onLogout: () => publishLogoutRequested(),
    onNotificationsSlot: (slotElement) => {
      runBellCleanup();
      if (slotElement && modules.mountNotificationBell) {
        cleanupBell = modules.mountNotificationBell(slotElement, { navigate });
      }
    },
  });

  if (Array.isArray(activeCleanupFunctions)) {
    activeCleanupFunctions.push(() => {
      runBellCleanup();
      headerHandle.unmount();
    });
  }

  const footerElement = document.createElement("vue-footer-mfe");
  footerElement.setAttribute(
    "message",
    "© 2026 Benchmark Micro Frontend Environment. All rights reserved.",
  );
  layoutMounts.footerMount.appendChild(footerElement);

  return headerHandle;
}

export { mountHeaderAndFooter, updateHeaderState };
