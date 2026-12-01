/**
 * Verifies the single-post view message a shopper sees when the post cannot be requested or loaded.
 * Role: Locks the missing-post copy shared by both comparison branches.
 * Not in this file: The card like control.
 * Key dependencies: node:test; src/SinglePostView.js; test/support/installDomDocument.js;
 *   test/support/createRecordingTransport.js.
 * See also: src/SinglePostView.js; src/SinglePostCard.test.js.
 */

import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import "../../../test/support/installBrowserGlobals.js";
import { installDomDocument } from "../../../test/support/installDomDocument.js";
import { loadAppModule } from "../../../test/support/loadAppModule.js";
import { createRecordingTransport } from "../../../test/support/createRecordingTransport.js";

const jsxLoader = register(new URL("../../../scripts/test/jsxLoader.mjs", import.meta.url), import.meta.url);
if (jsxLoader && typeof jsxLoader.then === "function") {
  await jsxLoader;
}

const { SinglePostView } = await loadAppModule(
  new URL("./SinglePostView.js", import.meta.url).href,
);

/**
 * Mounts the single-post view and waits for the skipped request to settle.
 *
 * @param {object} props - View props. A missing base URL or post id skips the request.
 * @returns {Promise<{ root: object, unmount: () => void }>} Mounted view.
 */
async function mountView(props) {
  const { root } = installDomDocument();
  const reactRoot = createRoot(root);
  await act(async () => {
    reactRoot.render(createElement(SinglePostView, props));
    await Promise.resolve();
  });
  return {
    root,
    unmount() {
      act(() => {
        reactRoot.unmount();
      });
    },
  };
}

test("a view with no api base url shows post not found", async () => {
  const mounted = await mountView({ postId: "post-01" });

  try {
    assert.match(mounted.root.textContent, /Post not found\./);
  } finally {
    mounted.unmount();
  }
});

test("a view with no post id shows post not found", async () => {
  const mounted = await mountView({
    apiBaseUrl: "http://localhost:4000",
    postId: "",
  });

  try {
    assert.match(mounted.root.textContent, /Post not found\./);
  } finally {
    mounted.unmount();
  }
});

/**
 * Lets pending request promises and the state updates they trigger settle.
 *
 * @returns {Promise<void>}
 */
async function flushRequests() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

test("a missing post shows post not found", async () => {
  const transport = createRecordingTransport({ requestReply: { ok: false, code: "not-found" } });
  const mounted = await mountView({ transport, postId: "post-01" });
  try {
    await flushRequests();
    assert.match(mounted.root.textContent, /Post not found\./);
    assert.deepEqual(transport.published[0].payload, { postId: "post-01" });
  } finally {
    mounted.unmount();
  }
});

test("a failed post read shows Failed to load post", async () => {
  const transport = createRecordingTransport({ requestReply: { ok: false, code: "network-error" } });
  const mounted = await mountView({ transport, postId: "post-01" });
  try {
    await flushRequests();
    assert.equal(mounted.root.textContent, "Failed to load post");
  } finally {
    mounted.unmount();
  }
});

test("unmounting before the post arrives leaves the page empty", async () => {
  let resolvePost = () => {};
  const transport = {
    request() {
      return new Promise((resolve) => {
        resolvePost = () => resolve({ ok: true, post: { id: "post-01", content: "Late" } });
      });
    },
  };
  const mounted = await mountView({ transport, postId: "post-01" });
  mounted.unmount();
  resolvePost();
  await flushRequests();
  assert.equal(mounted.root.textContent, "");
});

test("a loaded post is shown", async () => {
  const transport = createRecordingTransport({
    requestReply: {
      ok: true,
      post: { id: "post 01", content: "Loaded post", author: { fullName: "Ada" } },
    },
  });
  const mounted = await mountView({ transport, postId: "post 01", authToken: "token-01" });
  try {
    await flushRequests();
    assert.match(mounted.root.textContent, /Loaded post/);
    assert.match(mounted.root.textContent, /Ada/);
    assert.deepEqual(transport.published[0].payload, { postId: "post 01" });
  } finally {
    mounted.unmount();
  }
});
