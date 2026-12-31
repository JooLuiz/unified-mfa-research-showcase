/**
 * Verifies the ecommerce login page redirects a signed-in shopper and mounts the form otherwise.
 * Role: Locks the login redirect and the login section a visitor sees.
 * Not in this file: Credential checks inside the login remote.
 * Key dependencies: node:test; src/pages/authenticationPages.js; src/utils/authActions.js; test/support/createPageDocument.js;
 *   test/support/createRecordingTransport.js.
 * See also: src/pages/authenticationPages.js.
 */

import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import "../../../../test/support/installBrowserGlobals.js";
import {
  createRemoteRecorder,
  installPageDocument,
  invokeHandler,
  latestRemoteCall,
  resetLocation,
} from "../../../../test/support/createPageDocument.js";
import { loadAppModule } from "../../../../test/support/loadAppModule.js";
import { createRecordingTransport } from "../../../../test/support/createRecordingTransport.js";

const { createPageRoot } = await installPageDocument();
const { installShellTransport, shellTransport: originalShellTransport } = await loadAppModule(
  new URL("../events/eventBus.js", import.meta.url).href,
);

/**
 * Answers the shell's server requests by "topic:event" for one test.
 *
 * @param {Record<string, object | ((payload: object) => object)>} requestRoutes - Outcome per request.
 * @param {object} [otherReply] - Outcome for any other request.
 * @returns {ReturnType<typeof createRecordingTransport>} The installed transport.
 */
function answerShellRequests(requestRoutes, otherReply = { ok: true }) {
  const transport = createRecordingTransport({ requestRoutes, requestReply: otherReply });
  installShellTransport(transport);
  return transport;
}

afterEach(() => {
  installShellTransport(originalShellTransport);
});

const { renderLoginPage } = await loadAppModule(
  new URL("./authenticationPages.js", import.meta.url).href,
);
const { rememberPostLoginRedirect } = await loadAppModule(
  new URL("../utils/authActions.js", import.meta.url).href,
);

test("sends a signed-in shopper to the remembered path", async () => {
  rememberPostLoginRedirect("/checkout");
  resetLocation("/login");
  await renderLoginPage(
    { authToken: "token-01", currentUser: { id: "user-01", username: "ada" } },
    createPageRoot(),
    createRemoteRecorder(),
    [],
  );
  assert.equal(window.location.pathname, "/checkout");

  resetLocation("/login");
  await renderLoginPage(
    { authToken: "token-01", currentUser: { id: "user-01", username: "ada" } },
    createPageRoot(),
    createRemoteRecorder(),
    [],
  );
  assert.equal(window.location.pathname, "/");
});

test("mounts the login form for a guest", async () => {
  answerShellRequests({
    "cart:save": { ok: false },
    "cart:fetch": { ok: true, cart: { items: [], appliedCoupon: null } },
  });
  resetLocation("/login");
  const pageRoot = createPageRoot();
  const remotes = createRemoteRecorder();
  const appState = {
    authToken: null,
    currentUser: null,
    cartItems: [{ productId: "mug", quantity: 1 }],
    appliedCoupon: null,
  };
  await renderLoginPage(appState, pageRoot, remotes, []);
  assert.equal(pageRoot.querySelector("#loginMount").className, "page-content");

  const loginProps = latestRemoteCall(remotes, "login").props;
  assert.equal(loginProps !== undefined, true);
  assert.equal(typeof loginProps.transport.request, "function");
});
