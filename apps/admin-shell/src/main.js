import "./styles.css";

import {
  readStoredAuth,
  clearAuthSession,
  isAdminAuthenticated,
  isAdminRoute,
  rememberPostLoginRedirect,
  refreshCurrentUserFromApi,
} from "./utils/authActions";

import loadRemoteModules from "./utils/loadRemoteModules";
import { mountNotificationCenter } from "./notifications/notificationCenter";
import {
  openNotificationLink,
  renderNotificationsPage,
  syncServerInbox,
} from "./notifications/serverInbox";
import { mountHeaderAndFooter } from "./utils/mountActions";
import { startSessionLive, syncSessionLive } from "./live/sessionLive";
import { navigate } from "./utils/navigate";
import { notify } from "./notifications/notificationBus";
import {
  renderLoginPage,
  renderDashboardPage,
  renderOrdersPage,
  renderPostsPage,
  readAdminPostId,
  renderSinglePostPage,
  renderAccountPage,
  readAdminOrderId,
  renderOrderDetailsPage,
} from "./utils/renderActions";

const appState = {
  authToken: null,
  currentUser: null,
};

let currentRenderId = 0;
let activeCleanupFunctions = [];

function clearCurrentPage() {
  activeCleanupFunctions.forEach((cleanup) => {
    if (typeof cleanup === "function") {
      cleanup();
    }
  });
  activeCleanupFunctions = [];
}

function baseLayout() {
  const appRoot = document.getElementById("appRoot");
  appRoot.innerHTML = `
    <div class="app-shell">
      <div id="headerMount"></div>
      <main id="pageMount" class="page-content"></main>
      <div id="footerMount"></div>
    </div>
  `;

  return {
    headerMount: appRoot.querySelector("#headerMount"),
    pageMount: appRoot.querySelector("#pageMount"),
    footerMount: appRoot.querySelector("#footerMount"),
  };
}

async function renderApp() {
  const renderId = ++currentRenderId;
  clearCurrentPage();

  let modules;
  try {
    modules = await loadRemoteModules;
  } catch (error) {
    const appRoot = document.getElementById("appRoot");
    appRoot.innerHTML = `<pre>Unable to load remotes: ${error.message}</pre>`;
    return;
  }

  if (renderId !== currentRenderId) {
    return;
  }

  const pathName = window.location.pathname;

  if (isAdminRoute(pathName)) {
    if (!appState.authToken || !appState.currentUser) {
      rememberPostLoginRedirect(pathName + window.location.search);
      history.replaceState({}, "", "/login");
      window.dispatchEvent(new CustomEvent("global:renderApp"));
      return;
    }
    if (!isAdminAuthenticated(appState)) {
      clearAuthSession(appState);
      notify({
        type: "error",
        title: "Access denied",
        message: "This account does not have admin access.",
      });
      history.replaceState({}, "", "/login");
      window.dispatchEvent(new CustomEvent("global:renderApp"));
      return;
    }
  }

  const layoutMounts = baseLayout();
  mountHeaderAndFooter(appState, layoutMounts, modules);
  syncServerInbox(appState);

  if (pathName === "/login") {
    await renderLoginPage(appState, layoutMounts.pageMount, modules, activeCleanupFunctions);
    return;
  }

  if (pathName === "/") {
    await renderDashboardPage(appState, layoutMounts.pageMount, activeCleanupFunctions);
    return;
  }

  if (pathName === "/orders") {
    await renderOrdersPage(appState, layoutMounts.pageMount, activeCleanupFunctions);
    return;
  }

  const adminOrderId = readAdminOrderId(pathName);
  if (adminOrderId) {
    await renderOrderDetailsPage(
      appState,
      layoutMounts.pageMount,
      adminOrderId,
      activeCleanupFunctions,
    );
    return;
  }

  if (pathName === "/posts") {
    await renderPostsPage(appState, layoutMounts.pageMount, activeCleanupFunctions);
    return;
  }

  const adminPostId = readAdminPostId(pathName);
  if (adminPostId) {
    await renderSinglePostPage(
      appState,
      layoutMounts.pageMount,
      adminPostId,
      activeCleanupFunctions,
    );
    return;
  }

  if (pathName === "/notifications") {
    await renderNotificationsPage(layoutMounts.pageMount, activeCleanupFunctions);
    return;
  }

  if (pathName === "/account") {
    await renderAccountPage(
      appState,
      layoutMounts.pageMount,
      activeCleanupFunctions,
    );
    return;
  }

  layoutMounts.pageMount.innerHTML = `
    <section class="notice-box">
      <h2>Page not found</h2>
      <button id="goHomeButton">Go Home</button>
    </section>
  `;
  layoutMounts.pageMount
    .querySelector("#goHomeButton")
    .addEventListener("click", () => navigate("/"));
}

window.addEventListener("global:renderApp", () => {
  renderApp();
});

window.addEventListener("popstate", () => {
  renderApp();
});

window.addEventListener("auth:changed", () => {
  syncSessionLive(appState);
  renderApp();
});

window.addEventListener("auth:logout-request", () => {
  clearAuthSession(appState);
  navigate("/login");
});

async function bootstrap() {
  const notificationMount = document.getElementById("notificationMount");
  if (notificationMount) {
    mountNotificationCenter(notificationMount, { onOpenLink: openNotificationLink });
  }

  readStoredAuth(appState);
  startSessionLive(appState);
  syncSessionLive(appState);
  if (appState.authToken) {
    void refreshCurrentUserFromApi(appState);
  }
  await renderApp();
}

bootstrap().catch((error) => {
  const appRoot = document.getElementById("appRoot");
  appRoot.innerHTML = `<pre>Application bootstrap failed: ${error.message}</pre>`;
});
