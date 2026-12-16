import "./styles.css";

import { readStoredPLPFilters, readStoredPLPSort } from "./utils/PLPFilterActions";
import {
  readStoredAuth,
  clearAuthSession,
  isAuthenticated,
  isProtectedRoute,
  rememberPostLoginRedirect,
  refreshCurrentUserFromApi,
} from "./utils/authActions";

import loadRemoteModules from "./utils/loadRemoteModules";
import loadMockData from "./utils/loadData";
import { mountNotificationCenter } from "./notifications/notificationCenter";
import {
  openNotificationLink,
  renderNotificationsPage,
  syncServerInbox,
} from "./notifications/serverInbox";
import { addToCart, loadInitialCart, resetCartOnLogout } from "./utils/cartChanges";
import { startCartLive, syncCartLive } from "./live/cartLive";
import { startSessionLive, syncSessionLive } from "./live/sessionLive";

import { mountHeaderAndFooter } from "./utils/mountActions";

import { navigate } from "./utils/navigate";
import {
  renderHomePage,
  renderPromotionsPage,
  renderProductListPage,
  renderProductDetailsPage,
  renderCheckoutPage,
  renderOrderPlacedPage,
  renderLoginPage,
  renderAccountPage,
  renderOrderDetailsPage,
} from "./utils/renderActions";

const appState = {
  products: [],
  productsById: {},
  showcases: [],
  banners: [],
  cartItems: [],
  plpFilters: {
    searchQuery: "",
    minPrice: "",
    maxPrice: "",
    categoryIds: [],
  },
  plpSortBy: "",
  appliedCoupon: null,
  lastIframeMessage: "",
  isFormularySubmitted: false,
  authToken: null,
  currentUser: null,
};

let currentRenderId = 0;
let activeCleanupFunctions = [];
const ORDER_DETAILS_ROUTE_PREFIX = "/order-details/";

function setGlobalCartVariable() {
  window.__APP_SHELL_CART__ = appState.cartItems;
}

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

function isOrderDetailsPath(pathName) {
  if (!pathName.startsWith(ORDER_DETAILS_ROUTE_PREFIX)) {
    return false;
  }
  const orderIdSegment = pathName.slice(ORDER_DETAILS_ROUTE_PREFIX.length);
  return Boolean(orderIdSegment) && !orderIdSegment.includes("/");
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
  const currentUrl = new URL(window.location.href);

  if (pathName === "/order-details") {
    const legacyOrderId = currentUrl.searchParams.get("orderId");
    if (legacyOrderId) {
      const encodedOrderId = encodeURIComponent(legacyOrderId);
      history.replaceState({}, "", `/order-details/${encodedOrderId}`);
      window.dispatchEvent(new CustomEvent("global:renderApp"));
      return;
    }
  }

  if (isProtectedRoute(pathName) && !isAuthenticated(appState)) {
    rememberPostLoginRedirect(pathName + window.location.search);
    history.replaceState({}, "", "/login");
    window.dispatchEvent(new CustomEvent("global:renderApp"));
    return;
  }

  const layoutMounts = baseLayout();
  mountHeaderAndFooter(appState, layoutMounts);
  syncServerInbox(appState);

  if (pathName === "/") {
    await renderHomePage(appState, layoutMounts.pageMount, modules, activeCleanupFunctions);
    return;
  }

  if (pathName === "/products") {
    await renderProductListPage(appState, layoutMounts.pageMount, modules, activeCleanupFunctions);
    return;
  }

  if (pathName === "/promotions") {
    await renderPromotionsPage(appState, layoutMounts.pageMount, modules, activeCleanupFunctions);
    return;
  }

  if (pathName === "/product") {
    await renderProductDetailsPage(appState, layoutMounts.pageMount, modules, activeCleanupFunctions);
    return;
  }

  if (pathName === "/checkout") {
    await renderCheckoutPage(appState, layoutMounts.pageMount, modules, activeCleanupFunctions);
    return;
  }

  if (pathName === "/order-placed") {
    await renderOrderPlacedPage(layoutMounts.pageMount);
    return;
  }

  if (pathName === "/login") {
    await renderLoginPage(appState, layoutMounts.pageMount, modules, activeCleanupFunctions);
    return;
  }

  if (pathName === "/notifications") {
    await renderNotificationsPage(layoutMounts.pageMount, activeCleanupFunctions);
    return;
  }

  if (pathName === "/account") {
    await renderAccountPage(appState, layoutMounts.pageMount, activeCleanupFunctions);
    return;
  }

  if (isOrderDetailsPath(pathName)) {
    await renderOrderDetailsPage(appState, layoutMounts.pageMount, modules, activeCleanupFunctions);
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

window.addEventListener("cart:updateGlobalCart", () => {
  setGlobalCartVariable();
});

window.addEventListener("global:renderApp", () => {
  renderApp();
});

window.addEventListener("popstate", () => {
  renderApp();
});

window.addEventListener("auth:changed", () => {
  syncSessionLive(appState);
  syncCartLive(appState);
  renderApp();
});

window.addEventListener("auth:logout-request", () => {
  clearAuthSession(appState);
  resetCartOnLogout(appState);
  navigate("/");
});

window.addEventListener("cart:add-item", async (event) => {
  const payload = event.detail;
  if (!payload || !payload.productId) {
    return;
  }
  const incomingQuantity = Number(payload.quantity);
  const quantityValue =
    Number.isFinite(incomingQuantity) && incomingQuantity > 0
      ? incomingQuantity
      : 1;
  if (await addToCart(appState, payload.productId, quantityValue)) {
    renderApp();
  }
});

async function bootstrap() {
  const notificationMount = document.getElementById("notificationMount");
  if (notificationMount) {
    mountNotificationCenter(notificationMount, { onOpenLink: openNotificationLink });
  }

  readStoredPLPFilters(appState);
  readStoredPLPSort(appState);
  readStoredAuth(appState);
  startSessionLive(appState);
  syncSessionLive(appState);
  await loadMockData(appState);
  startCartLive(appState);
  syncCartLive(appState);
  await loadInitialCart(appState);
  if (appState.authToken) {
    void refreshCurrentUserFromApi(appState);
  }
  await renderApp();
}

bootstrap().catch((error) => {
  const appRoot = document.getElementById("appRoot");
  appRoot.innerHTML = `<pre>Application bootstrap failed: ${error.message}</pre>`;
});
