/**
 * Verifies the ecommerce header reflects the cart and session, and mounts the bell in the slot it offers.
 * Role: Locks the header state, the host callbacks, the bell lifecycle, and the footer mountHeaderAndFooter
 *   leaves in the page.
 * Not in this file: The header element's own rendering (apps/global-layout/header).
 * Key dependencies: node:test; src/utils/mountActions.js; src/events/eventBus.js; test/support/loadAppModule.js.
 * See also: src/utils/mountActions.js.
 */

import assert from "node:assert/strict";
import test from "node:test";
import "../../../../test/support/installBrowserGlobals.js";
import { loadAppModule } from "../../../../test/support/loadAppModule.js";

/**
 * Installs the small document the footer mount needs.
 *
 * @returns {void}
 */
function installDocument() {
  globalThis.document = {
    createElement(tagName) {
      return {
        tagName,
        attributes: {},
        setAttribute(name, value) {
          this.attributes[name] = value;
        },
      };
    },
  };
}

installDocument();

const { mountHeaderAndFooter, updateHeaderState } = await loadAppModule(
  new URL("./mountActions.js", import.meta.url).href,
);
const { subscribeToLogoutRequests } = await loadAppModule(
  new URL("../events/eventBus.js", import.meta.url).href,
);

/**
 * Builds layout containers that record what is appended.
 *
 * @returns {{ headerMount: object, footerMount: object }} Layout mounts.
 */
function createLayoutMounts() {
  const createContainer = () => ({
    children: [],
    appendChild(child) {
      this.children.push(child);
      return child;
    },
  });
  return { headerMount: createContainer(), footerMount: createContainer() };
}

/**
 * Builds remote modules whose header records its props and updates, and whose bell counts mounts.
 *
 * @returns {{ modules: object, header: object, bell: { mounted: number, slots: object[] } }} Fakes.
 */
function createModules() {
  const header = { props: null, container: null, updates: [], unmounted: 0 };
  const bell = { mounted: 0, slots: [] };
  const modules = {
    mountHeader(container, props) {
      header.container = container;
      header.props = props;
      return {
        update(nextState) {
          header.updates.push(nextState);
        },
        unmount() {
          header.unmounted += 1;
        },
      };
    },
    mountNotificationBell(slotElement) {
      bell.mounted += 1;
      bell.slots.push(slotElement);
      return function cleanupBell() {
        bell.mounted -= 1;
      };
    },
  };
  return { modules, header, bell };
}

/**
 * Builds a shopper whose cart total can be checked on the header.
 *
 * @param {string} authToken - Signed-in token, or an empty string for a guest.
 * @returns {object} Shell state.
 */
function createShopper(authToken) {
  return {
    authToken,
    currentUser: authToken ? { username: "ada" } : null,
    cartItems: [
      { productId: "mug", quantity: 2 },
      { productId: "gone", quantity: 1 },
    ],
    productsById: { mug: { name: "Mug", price: 10 } },
    appliedCoupon: { discountPercentage: 50 },
  };
}

test("a missing header is ignored, and a mounted header gets the cart, the session, and later updates", () => {
  const appState = createShopper("");
  assert.equal(updateHeaderState(appState, null), undefined);

  const layoutMounts = createLayoutMounts();
  const { modules, header } = createModules();
  const headerHandle = mountHeaderAndFooter(appState, layoutMounts, modules, []);
  assert.equal(header.container, layoutMounts.headerMount);
  assert.deepEqual(header.props.state, {
    appType: "ecommerce",
    totalPrice: 10,
    itemCount: 3,
    isAuthenticated: false,
    currentUserName: "",
  });
  assert.equal(layoutMounts.footerMount.children.length, 1);
  assert.equal(
    layoutMounts.footerMount.children[0].attributes.message,
    "© 2026 Benchmark Micro Frontend Environment. All rights reserved.",
  );

  appState.authToken = "token-01";
  appState.currentUser = { username: "ada", fullName: "Ada Lovelace" };
  updateHeaderState(appState, headerHandle);
  assert.equal(header.updates.at(-1).currentUserName, "Ada Lovelace");
  assert.equal(header.updates.at(-1).isAuthenticated, true);
});

test("header navigation changes the page, and header logout reaches the logout subscribers", () => {
  const { modules, header } = createModules();
  mountHeaderAndFooter(createShopper(""), createLayoutMounts(), modules, []);

  header.props.onNavigate("/products");
  assert.equal(window.location.pathname, "/products");

  const logoutRequests = [];
  const unsubscribe = subscribeToLogoutRequests(() => logoutRequests.push("logout"));
  header.props.onLogout();
  unsubscribe();
  assert.deepEqual(logoutRequests, ["logout"]);
});

test("the bell mounts in the slot the header offers, moves with it, and goes away with it", () => {
  const { modules, header, bell } = createModules();
  const cleanups = [];
  mountHeaderAndFooter(createShopper("token-01"), createLayoutMounts(), modules, cleanups);

  const firstSlot = { id: "notificationBellMount" };
  header.props.onNotificationsSlot(firstSlot);
  assert.equal(bell.mounted, 1);
  assert.equal(bell.slots[0], firstSlot);

  const secondSlot = { id: "notificationBellMount" };
  header.props.onNotificationsSlot(secondSlot);
  assert.equal(bell.mounted, 1);
  assert.equal(bell.slots[1], secondSlot);

  header.props.onNotificationsSlot(null);
  assert.equal(bell.mounted, 0);
  header.props.onNotificationsSlot(null);
  assert.equal(bell.mounted, 0);
});

test("the page cleanup removes the bell and unmounts the header, and no cleanup list is tolerated", () => {
  const { modules, header, bell } = createModules();
  const cleanups = [];
  mountHeaderAndFooter(createShopper("token-01"), createLayoutMounts(), modules, cleanups);
  header.props.onNotificationsSlot({ id: "notificationBellMount" });

  assert.equal(cleanups.length, 1);
  cleanups.forEach((cleanup) => cleanup());
  assert.equal(bell.mounted, 0);
  assert.equal(header.unmounted, 1);

  const withoutBell = createModules();
  delete withoutBell.modules.mountNotificationBell;
  mountHeaderAndFooter(createShopper("token-01"), createLayoutMounts(), withoutBell.modules, null);
  assert.doesNotThrow(() => withoutBell.header.props.onNotificationsSlot({ id: "notificationBellMount" }));
});
