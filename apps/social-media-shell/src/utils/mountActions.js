import { isAuthenticated } from "./authActions";
import { navigate } from "./navigate";
import { handleNotificationsSlot } from "../notifications/serverInbox";
import loadRemoteModules from "./loadRemoteModules";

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

function createHeaderApp() {
  let headerHandle = null;
  let onAuthChanged = null;

  function bootstrap() {
    return Promise.resolve();
  }

  function mount(mountProps) {
    const { appState, domElement } = mountProps;

    return loadRemoteModules.then((modules) => {
      headerHandle = modules.mountHeader(domElement, {
        state: buildHeaderState(appState),
        onNavigate: (targetPath) => {
          if (typeof targetPath === "string") {
            navigate(targetPath);
          }
        },
        onLogout: () => window.dispatchEvent(new CustomEvent("auth:logout-request")),
        onNotificationsSlot: handleNotificationsSlot,
      });
      onAuthChanged = () => headerHandle?.update(buildHeaderState(appState));
      window.addEventListener("auth:changed", onAuthChanged);
    });
  }

  function unmount() {
    headerHandle?.unmount();
    if (onAuthChanged) {
      window.removeEventListener("auth:changed", onAuthChanged);
    }
    headerHandle = null;
    onAuthChanged = null;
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
