/**
 * Verifies the social feed shows trending posts and featured products.
 * Role: Locks the trending list, the empty message, and the showcase the feed mounts.
 * Not in this file: Live like delivery.
 * Key dependencies: node:test; src/pages/feedPage.js; test/support/createPageDocument.js;
 *   test/support/createRecordingTransport.js.
 * See also: src/pages/feedPage.js.
 */

import assert from "node:assert/strict";
import { afterEach } from "node:test";
import "../../../../test/support/installBrowserGlobals.js";
import {
  createRemoteRecorder,
  installPageDocument,
  invokeHandler,
  latestRemoteCall,
  queueTest,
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

const { renderFeedPage } = await loadAppModule(new URL("./feedPage.js", import.meta.url).href);

queueTest("shows only posts that have reached the trending count", async () => {
  answerShellRequests({}, { ok: false, code: "request-failed" });
  resetLocation("/feed");
  const pageRoot = createPageRoot();
  const remotes = createRemoteRecorder();
  const cleanups = [];
  const appState = {
    authToken: "token-01",
    currentUser: { id: "user-01", username: "ada" },
    posts: [
      { id: "quiet", likes: 0 },
      { id: "loud", likes: 2 },
    ],
    showcases: [{ showcaseTitle: "Summer picks", productIds: ["mug", "missing"] }],
    productsById: { mug: { id: "mug", name: "Mug" } },
  };
  await renderFeedPage(appState, pageRoot, remotes, cleanups);

  const feedProps = latestRemoteCall(remotes, "postFeed").props;
  assert.equal(feedProps.title, "Trending Posts");
  assert.deepEqual(feedProps.posts.map((post) => post.id), ["loud"]);
  assert.equal(feedProps.emptyStateMessage, "No trending posts yet.");

  await invokeHandler(feedProps, "onAuthorClick", {});
  await invokeHandler(feedProps, "onAuthorClick", { username: "ada" });
  await invokeHandler(feedProps, "onPostClick", {});
  assert.equal(window.location.pathname, "/feed");
  await invokeHandler(feedProps, "onPostClick", { id: "loud" });
  assert.equal(window.location.pathname, "/posts/loud");
  await invokeHandler(feedProps, "onLike", "loud");

  const showcase = latestRemoteCall(remotes, "showcase");
  assert.equal(showcase.props.title, "Summer picks");
  assert.equal(showcase.props.products.length, 1);

  cleanups.forEach((cleanup) => cleanup());
  assert.equal(pageRoot.querySelector(".feed-showcase-mount"), null);
});

queueTest("uses the featured title when a showcase has no title of its own", async () => {
  const pageRoot = createPageRoot();
  const remotes = createRemoteRecorder();
  await renderFeedPage(
    {
      posts: [],
      currentUser: null,
      showcases: [{ productIds: ["mug"] }],
      productsById: { mug: { id: "mug", name: "Mug" } },
    },
    pageRoot,
    remotes,
    [],
  );
  assert.deepEqual(latestRemoteCall(remotes, "postFeed").props.posts, []);
  assert.equal(latestRemoteCall(remotes, "showcase").props.title, "Featured Products");
});

queueTest("skips the showcase when it has no products", async () => {
  const pageRoot = createPageRoot();
  const remotes = createRemoteRecorder();
  await renderFeedPage(
    { posts: [], currentUser: null, showcases: [{ productIds: [] }], productsById: {} },
    pageRoot,
    remotes,
    [],
  );
  assert.equal(latestRemoteCall(remotes, "showcase"), undefined);
});

queueTest("skips the showcase when there is no showcase and tolerates a showcase already removed", async () => {
  const pageRoot = createPageRoot();
  const remotes = createRemoteRecorder();
  await renderFeedPage(
    { posts: [], currentUser: null, showcases: [], productsById: {} },
    pageRoot,
    remotes,
    [],
  );
  assert.equal(latestRemoteCall(remotes, "showcase"), undefined);

  const showcaseRoot = createPageRoot();
  const cleanups = [];
  await renderFeedPage(
    { posts: [], currentUser: null, showcases: [{ productIds: ["mug"] }], productsById: { mug: { id: "mug" } } },
    showcaseRoot,
    createRemoteRecorder(),
    cleanups,
  );
  const showcaseMount = showcaseRoot.querySelector(".feed-showcase-mount");
  showcaseMount.parentNode.removeChild(showcaseMount);
  assert.doesNotThrow(() => cleanups.forEach((cleanup) => cleanup()));
  assert.equal(showcaseRoot.querySelector(".feed-showcase-mount"), null);
});
