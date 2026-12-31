/**
 * Verifies the post feed empty message, title, and layout.
 * Role: Locks the empty copy and the titles shared by every comparison branch.
 * Not in this file: Like writes and live like delivery, or where a post click goes (each branch routes it
 *   differently; e2e IR-SOCIAL-02 and IR-SOCIAL-12 cover the outcome).
 * Key dependencies: node:test; src/post-feed.js; test/support/installDomDocument.js.
 * See also: src/post-feed.js; src/post-card.test.js.
 */

import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";
import { act } from "react";
import "../../../test/support/installBrowserGlobals.js";
import { findElement, installDomDocument } from "../../../test/support/installDomDocument.js";
import { loadAppModule } from "../../../test/support/loadAppModule.js";

const jsxLoader = register(new URL("../../../scripts/test/jsxLoader.mjs", import.meta.url), import.meta.url);
if (jsxLoader && typeof jsxLoader.then === "function") {
  await jsxLoader;
}

const { mountPostFeed } = await loadAppModule(
  new URL("./post-feed.js", import.meta.url).href,
);

/**
 * Mounts a post feed into a fresh document.
 *
 * @param {object} props - Feed props passed to mountPostFeed.
 * @returns {{ root: object, unmount: () => void }} Mounted feed.
 */
function mountFeed(props) {
  const { root } = installDomDocument();
  let unmountFeed;
  act(() => {
    unmountFeed = mountPostFeed(root, props);
  });
  return {
    root,
    unmount() {
      act(() => {
        unmountFeed();
      });
    },
  };
}

test("an empty feed shows the default empty message", () => {
  const mounted = mountFeed({ posts: [] });

  try {
    assert.match(mounted.root.textContent, /No posts available right now\./);
  } finally {
    mounted.unmount();
  }
});

test("an empty feed shows a custom empty message", () => {
  const mounted = mountFeed({
    posts: [],
    emptyStateMessage: "The community is quiet.",
  });

  try {
    assert.match(mounted.root.textContent, /The community is quiet\./);
    assert.equal(mounted.root.textContent.includes("No posts available right now."), false);
  } finally {
    mounted.unmount();
  }
});

test("a feed shows the default title, a custom title, or no title, in list or grid layout", () => {
  const posts = [{ id: "post-01", content: "Hello", author: { fullName: "Ada" } }];
  const mounted = mountFeed({ posts });

  try {
    assert.match(mounted.root.textContent, /Latest Posts/);
    const list = findElement(mounted.root, (node) => node.classList && node.classList.contains("post-feed-list"));
    assert.equal(list.classList.contains("post-feed-grid"), false);
  } finally {
    mounted.unmount();
  }

  const custom = mountFeed({ posts, title: "Trending", layoutMode: "grid" });
  try {
    assert.match(custom.root.textContent, /Trending/);
    const grid = findElement(custom.root, (node) => node.classList && node.classList.contains("post-feed-list"));
    assert.equal(grid.classList.contains("post-feed-grid"), true);
  } finally {
    custom.unmount();
  }

  const untitled = mountFeed({ posts, title: "" });
  try {
    assert.equal(findElement(untitled.root, (node) => node.classList && node.classList.contains("post-feed-title")), null);
    assert.match(untitled.root.textContent, /Hello/);
  } finally {
    untitled.unmount();
  }
});
