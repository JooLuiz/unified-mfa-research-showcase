/**
 * Verifies the social header and footer mount, refresh after sign-in, and unmount.
 * Role: Locks the header state, the host callbacks, the bell lifecycle, and the cleanup the social
 *   shell lifecycle leaves behind.
 * Not in this file: The header element's own rendering (apps/global-layout/header).
 * Key dependencies: node:test; src/utils/mountActions.js; src/events/eventBus.js; test/support/loadAppModule.js.
 * See also: src/utils/mountActions.js.
 */

import assert from "node:assert/strict";
import test from "node:test";
import "../../../../test/support/installBrowserGlobals.js";
import { loadAppModule } from "../../../../test/support/loadAppModule.js";

/**
 * Builds the anchor single-spa's navigateToUrl parses the destination with.
 *
 * @returns {object} Anchor stand-in.
 */
function createAnchor() {
  const anchor = { tagName: "a" };
  Object.defineProperty(anchor, "href", {
    set(value) {
      const nextUrl = new URL(value, "http://localhost");
      anchor.host = nextUrl.host;
      anchor.pathname = nextUrl.pathname;
      anchor.search = nextUrl.search;
      anchor.hash = nextUrl.hash;
    },
    get() {
      return `http://${anchor.host || "localhost"}${anchor.pathname || "/"}${anchor.search || ""}${anchor.hash || ""}`;
    },
  });
  return anchor;
}

/**
 * Installs the small document the footer mount and single-spa navigation need.
 *
 * @returns {void}
 */
function installDocument() {
  globalThis.document = {
    createElement(tagName) {
      if (tagName === "a") {
        return createAnchor();
      }
      return {
        tagName,
        attributes: {},
        parentNode: null,
        setAttribute(name, value) {
          this.attributes[name] = value;
        },
      };
    },
  };
}

installDocument();

const { createFooterApp, createHeaderApp } = await loadAppModule(
  new URL("./mountActions.js", import.meta.url).href,
);
const { publishAuthSessionChanged, subscribeToLogoutRequests } = await loadAppModule(
  new URL("../events/eventBus.js", import.meta.url).href,
);

/**
 * Builds a container that records appended and removed children.
 *
 * @returns {object} Container stand-in.
 */
function createContainer() {
  return {
    children: [],
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    removeChild(child) {
      this.children = this.children.filter((entry) => entry !== child);
      child.parentNode = null;
    },
  };
}

/**
 * Builds remote modules whose header records its props and updates, and whose bell counts mounts.
 *
 * @returns {{ modules: object, header: object, bell: { mounted: number } }} Fakes.
 */
function createModules() {
  const header = { props: null, container: null, updates: [], unmounted: 0 };
  const bell = { mounted: 0 };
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
    mountNotificationBell() {
      bell.mounted += 1;
      return function cleanupBell() {
        bell.mounted -= 1;
      };
    },
  };
  return { modules, header, bell };
}

test("the social header gets the session, refreshes after an auth change, and unmounts once", async () => {
  const headerApp = createHeaderApp();
  assert.equal(typeof (await headerApp.bootstrap()), "undefined");

  const domElement = createContainer();
  const appState = { authToken: "", currentUser: null };
  const { modules, header } = createModules();
  await headerApp.mount({ appState, domElement, modules });
  assert.equal(header.container, domElement);
  assert.deepEqual(header.props.state, {
    appType: "social",
    totalPrice: 0,
    itemCount: 0,
    isAuthenticated: false,
    currentUserName: "",
  });

  appState.authToken = "token-01";
  appState.currentUser = { username: "ada" };
  publishAuthSessionChanged();
  assert.equal(header.updates.at(-1).isAuthenticated, true);
  assert.equal(header.updates.at(-1).currentUserName, "ada");

  await headerApp.unmount();
  assert.equal(header.unmounted, 1);
  const updatesAfterUnmount = header.updates.length;
  publishAuthSessionChanged();
  assert.equal(header.updates.length, updatesAfterUnmount);
  await headerApp.unmount();
  assert.equal(header.unmounted, 1);
});

test("header navigation changes the page, and header logout reaches the logout subscribers", async () => {
  const headerApp = createHeaderApp();
  const { modules, header } = createModules();
  await headerApp.mount({ appState: { authToken: "", currentUser: null }, domElement: createContainer(), modules });

  header.props.onNavigate("/posts");
  assert.equal(window.location.pathname, "/posts");
  assert.doesNotThrow(() => header.props.onNavigate(undefined));

  const logoutRequests = [];
  const unsubscribe = subscribeToLogoutRequests(() => logoutRequests.push("logout"));
  header.props.onLogout();
  unsubscribe();
  assert.deepEqual(logoutRequests, ["logout"]);
  await headerApp.unmount();
});

test("the bell follows the slot the header offers, and unmount removes it", async () => {
  const headerApp = createHeaderApp();
  const { modules, header, bell } = createModules();
  await headerApp.mount({
    appState: { authToken: "token-01", currentUser: { username: "ada" } },
    domElement: createContainer(),
    modules,
  });

  header.props.onNotificationsSlot({ id: "notificationBellMount" });
  assert.equal(bell.mounted, 1);
  header.props.onNotificationsSlot({ id: "notificationBellMount" });
  assert.equal(bell.mounted, 1);
  header.props.onNotificationsSlot(null);
  assert.equal(bell.mounted, 0);

  header.props.onNotificationsSlot({ id: "notificationBellMount" });
  await headerApp.unmount();
  assert.equal(bell.mounted, 0);
});

test("the social footer shows its message and unmount removes it", async () => {
  const footerApp = createFooterApp();
  assert.equal(typeof (await footerApp.bootstrap()), "undefined");
  const domElement = createContainer();

  await footerApp.mount({ domElement });
  assert.equal(domElement.children.length, 1);
  assert.equal(
    domElement.children[0].attributes.message,
    "© 2026 Benchmark Micro Frontend Environment - Social Channel.",
  );
  await footerApp.unmount();
  assert.equal(domElement.children.length, 0);
  await footerApp.unmount();
  assert.equal(domElement.children.length, 0);
});
