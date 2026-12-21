/**
 * Verifies the ecommerce home page mounts its sections and the FAQ formulary remote.
 * Role: Locks the banner, showcase, FAQ, sent state, and notice a shopper sees on home.
 * Not in this file: The FAQ iframe and its resize messages (apps/formulary/src/faq-formulary.js).
 * Key dependencies: node:test; src/pages/homePage.js; src/events/eventBus.js;
 *   test/support/createPageDocument.js; test/support/createRecordingTransport.js.
 * See also: src/pages/homePage.js.
 */

import assert from "node:assert/strict";
import test from "node:test";
import "../../../../test/support/installBrowserGlobals.js";
import {
  createRemoteRecorder,
  installPageDocument,
  latestRemoteCall,
} from "../../../../test/support/createPageDocument.js";
import { createRecordingTransport } from "../../../../test/support/createRecordingTransport.js";
import { loadAppModule } from "../../../../test/support/loadAppModule.js";

const { createPageRoot } = await installPageDocument();
const { renderHomePage } = await loadAppModule(new URL("./homePage.js", import.meta.url).href);
const { installShellTransport, subscribeToRenderRequests } = await loadAppModule(
  new URL("../events/eventBus.js", import.meta.url).href,
);

/**
 * Builds home state with one banner and one showcase.
 *
 * @param {object} extra - Fields that change the FAQ and notice.
 * @returns {object} Shell state.
 */
function createHomeState(extra) {
  return {
    banners: [{ id: "banner-01" }],
    showcases: [{ id: "showcase-01" }],
    currentUser: { fullName: "Ada Lovelace", email: "ada@example.com" },
    isFormularySubmitted: false,
    lastIframeMessage: "",
    ...extra,
  };
}

test("mounts the banner, showcase, and the FAQ formulary with the shopper's name and email", async () => {
  const pageRoot = createPageRoot();
  const remotes = createRemoteRecorder();
  const cleanups = [];
  await renderHomePage(createHomeState(), pageRoot, remotes, cleanups);

  assert.equal(latestRemoteCall(remotes, "banner").props.bannerId, "banner-01");
  assert.equal(latestRemoteCall(remotes, "showcase").props.showcaseId, "showcase-01");
  const faqProps = latestRemoteCall(remotes, "faqFormulary").props;
  assert.equal(faqProps.userName, "Ada Lovelace");
  assert.equal(faqProps.userEmail, "ada@example.com");
  assert.equal(cleanups.includes(latestRemoteCall(remotes, "faqFormulary").handle), true);
});

test("a submitted FAQ shows the sent state, saves the answer, and asks for a render", async () => {
  const transport = createRecordingTransport();
  installShellTransport(transport);
  const appState = createHomeState();
  const remotes = createRemoteRecorder();
  await renderHomePage(appState, createPageRoot(), remotes, []);
  const renders = [];
  const unsubscribe = subscribeToRenderRequests(() => renders.push("render"));

  const { onFormSubmitted } = latestRemoteCall(remotes, "faqFormulary").props;
  onFormSubmitted(undefined);
  assert.equal(appState.isFormularySubmitted, false);
  onFormSubmitted({ name: "Ada", email: "ada@example.com" });
  unsubscribe();

  assert.equal(appState.isFormularySubmitted, true);
  assert.equal(appState.lastIframeMessage, "FAQ submitted by Ada (ada@example.com)");
  assert.deepEqual(renders, ["render"]);
  const faqRequest = transport.published.find((message) => message.topic === "faq" && message.event === "submit");
  assert.deepEqual(faqRequest.payload.answer, { name: "Ada", email: "ada@example.com" });
});

test("shows the sent state and the latest iframe message", async () => {
  const pageRoot = createPageRoot();
  const remotes = createRemoteRecorder();
  await renderHomePage(
    createHomeState({
      currentUser: null,
      isFormularySubmitted: true,
      lastIframeMessage: "Hello from the form",
    }),
    pageRoot,
    remotes,
    [],
  );
  assert.equal(latestRemoteCall(remotes, "formularySent") !== undefined, true);
  assert.equal(latestRemoteCall(remotes, "faqFormulary"), undefined);
  assert.match(pageRoot.textContent, /Latest iframe message: Hello from the form/);
});
