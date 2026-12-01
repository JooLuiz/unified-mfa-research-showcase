/**
 * Verifies the admin dashboard summary cards and the message shown when they fail.
 * Role: Locks the totals and the error text the dashboard leaves on the page.
 * Not in this file: Live refresh of the summary.
 * Key dependencies: node:test; src/pages/dashboardPage.js; test/support/createPageDocument.js;
 *   test/support/createRecordingTransport.js.
 * See also: src/pages/dashboardPage.js.
 */

import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import "../../../../test/support/installBrowserGlobals.js";
import { installPageDocument } from "../../../../test/support/createPageDocument.js";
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

const { renderDashboardPage } = await loadAppModule(new URL("./dashboardPage.js", import.meta.url).href);

test("shows order, post, and revenue totals", async () => {
  answerShellRequests({
    "admin-orders:list": {
      ok: true,
      orders: { total: 4, items: [{ totalAmount: 12.5 }, { totalAmount: Number.NaN }] },
    },
    "admin-posts:list": { ok: true, posts: { total: 7, items: [] } },
  });
  const pageRoot = createPageRoot();
  await renderDashboardPage({ authToken: "token-01" }, pageRoot, []);
  assert.match(pageRoot.textContent, /Total Orders/);
  assert.match(pageRoot.textContent, /4/);
  assert.match(pageRoot.textContent, /Total Posts/);
  assert.match(pageRoot.textContent, /7/);
  assert.match(pageRoot.textContent, /\$12\.50/);
});

test("shows an error when the summary cannot be loaded", async () => {
  answerShellRequests({}, { ok: false, code: "network-error" });
  const pageRoot = createPageRoot();
  await renderDashboardPage({ authToken: "token-01" }, pageRoot, []);
  assert.match(pageRoot.textContent, /Unable to load dashboard data/);
});
