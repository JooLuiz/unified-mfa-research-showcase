/**
 * Verifies the promotional banner a shopper sees for a missing, failed, or loaded banner.
 * Role: Locks the empty-banner copy and the loaded title shared by both comparison branches.
 * Not in this file: Applying the promotion (each branch routes it differently).
 * Key dependencies: node:test; src/promotional-banner.js; test/support/installDomDocument.js;
 *   test/support/createRecordingTransport.js.
 * See also: src/promotional-banner.js.
 */

import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";
import { act } from "react";
import "../../../test/support/installBrowserGlobals.js";
import { installDomDocument } from "../../../test/support/installDomDocument.js";
import { loadAppModule } from "../../../test/support/loadAppModule.js";
import { createRecordingTransport } from "../../../test/support/createRecordingTransport.js";

const jsxLoader = register(new URL("../../../scripts/test/jsxLoader.mjs", import.meta.url), import.meta.url);
if (jsxLoader && typeof jsxLoader.then === "function") {
  await jsxLoader;
}

const { mountPromotionalBanner } = await loadAppModule(
  new URL("./promotional-banner.js", import.meta.url).href,
);

/**
 * Mounts the banner and lets its request settle.
 *
 * @param {object} props - Banner props.
 * @returns {Promise<{ root: object, unmount: () => void }>} Mounted banner.
 */
async function mountBanner(props) {
  const { root } = installDomDocument();
  let unmountBanner = () => {};
  await act(async () => {
    unmountBanner = mountPromotionalBanner(root, props);
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return {
    root,
    unmount() {
      act(() => {
        unmountBanner();
      });
    },
  };
}

test("a missing banner id shows no banner and sends no request", async () => {
  const transport = createRecordingTransport();
  const mounted = await mountBanner({ transport });
  try {
    assert.equal(mounted.root.textContent, "No banner available.");
    assert.deepEqual(transport.published, []);
  } finally {
    mounted.unmount();
  }
});

test("a failed banner request shows no banner", async () => {
  const transport = createRecordingTransport({ requestReply: { ok: false, code: "not-found" } });
  const mounted = await mountBanner({ transport, bannerId: "b-1" });
  try {
    assert.equal(mounted.root.textContent, "No banner available.");
    assert.deepEqual(transport.published[0].payload, { bannerId: "b-1" });
  } finally {
    mounted.unmount();
  }
});

test("a loaded banner shows its title and the promotion button", async () => {
  const transport = createRecordingTransport({
    requestReply: { ok: true, banner: { title: "Spring Sale", imageUrl: "spring.png" } },
  });
  const mounted = await mountBanner({ transport, bannerId: "b-1" });
  try {
    assert.match(mounted.root.textContent, /Spring Sale/);
    assert.match(mounted.root.textContent, /View Promotion/);
  } finally {
    mounted.unmount();
  }
});

test("a provided banner is shown without a request", async () => {
  const transport = createRecordingTransport();
  const mounted = await mountBanner({
    banner: { title: "Winter Sale", imageUrl: "winter.png" },
    bannerId: "b-1",
    transport,
  });
  try {
    assert.match(mounted.root.textContent, /Winter Sale/);
    assert.deepEqual(transport.published, []);
  } finally {
    mounted.unmount();
  }
});

test("a banner shows loading while its request is pending and ignores a reply after unmount", async () => {
  const pending = [];
  const transport = {
    request() {
      return new Promise((resolve) => {
        pending.push(resolve);
      });
    },
  };
  const loading = await mountBanner({ transport, bannerId: "b-1" });
  assert.equal(loading.root.textContent, "Loading banner...");
  loading.unmount();
  await act(async () => {
    pending[0]({ ok: true, banner: { title: "Too late" } });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  assert.doesNotMatch(loading.root.textContent, /Too late|No banner/);
});
