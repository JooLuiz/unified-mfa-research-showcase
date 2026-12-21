/**
 * Single-spa header and footer applications for the social shell.
 * Role: Passes the header its state and the host callbacks (navigate, logout, notification bell slot)
 *   as mount props, and refreshes the header after each auth session change.
 * Not in this file: Route registration (src/main.js) or the header view (global_layout_header remote).
 * Key dependencies: src/events/eventBus.js; ./authActions; ./navigate.
 * See also: apps/global-layout/header/src/mount-header.js.
 */

import { publishLogoutRequested, subscribeToAuthSessionChanges } from "../events/eventBus";
import { isAuthenticated } from "./authActions";
import { navigate } from "./navigate";

function buildHeaderState(appState) {
  return {
    appType: "social",
    totalPrice: 0,
    itemCount: 0,
    isAuthenticated: isAuthenticated(appState),
    currentUserName:
      appState.currentUser?.fullName || appState.currentUser?.username || "",
  };
}

/**
 * Creates the single-spa header application.
 * The header gets its state and host callbacks as mount props; it reports the notification bell slot
 * through onNotificationsSlot, so the bell follows sign-in and sign-out without a timer.
 *
 * @returns {{ bootstrap: () => Promise<void>, mount: (props: object) => Promise<void>,
 *   unmount: () => Promise<void> }} single-spa lifecycle.
 */
function createHeaderApp() {
  let headerHandle = null;
  let unsubscribeFromAuthSessionChanges = null;
  let cleanupBell = null;

  function bootstrap() {
    return Promise.resolve();
  }

  function runBellCleanup() {
    if (typeof cleanupBell === "function") {
      cleanupBell();
    }
    cleanupBell = null;
  }

  function mount(mountProps) {
    const { appState, domElement, modules } = mountProps;

    headerHandle = modules.mountHeader(domElement, {
      state: buildHeaderState(appState),
      onNavigate: (path) => {
        if (typeof path === "string") {
          navigate(path);
        }
      },
      onLogout: () => publishLogoutRequested(),
      onNotificationsSlot: (slotElement) => {
        runBellCleanup();
        if (slotElement && modules.mountNotificationBell) {
          cleanupBell = modules.mountNotificationBell(slotElement, { navigate });
        }
      },
    });

    unsubscribeFromAuthSessionChanges = subscribeToAuthSessionChanges(() => {
      headerHandle?.update(buildHeaderState(appState));
    });
    return Promise.resolve();
  }

  function unmount() {
    runBellCleanup();
    if (unsubscribeFromAuthSessionChanges) {
      unsubscribeFromAuthSessionChanges();
    }
    if (headerHandle) {
      headerHandle.unmount();
    }
    headerHandle = null;
    unsubscribeFromAuthSessionChanges = null;
    return Promise.resolve();
  }

  return { bootstrap, mount, unmount };
}

function createFooterApp() {
  let footerElement = null;

  function bootstrap() {
    return Promise.resolve();
  }

  function mount(mountProps) {
    const { domElement } = mountProps;
    footerElement = document.createElement("vue-footer-mfe");
    footerElement.setAttribute(
      "message",
      "© 2026 Benchmark Micro Frontend Environment - Social Channel.",
    );
    domElement.appendChild(footerElement);
    return Promise.resolve();
  }

  function unmount() {
    if (footerElement && footerElement.parentNode) {
      footerElement.parentNode.removeChild(footerElement);
    }
    footerElement = null;
    return Promise.resolve();
  }

  return { bootstrap, mount, unmount };
}

export { createHeaderApp, createFooterApp };
