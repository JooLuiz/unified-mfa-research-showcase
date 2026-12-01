/**
 * Verifies community post reads on an injected transport.
 * Role: Locks each read's topic, event, and payload, and that the transport outcome reaches the caller.
 * Not in this file: How a transport carries the request.
 * Key dependencies: node:test; src/postReads.js; test/support/createRecordingTransport.js.
 * See also: src/postReads.js.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { requestPost, requestPosts } from "./postReads.js";
import { createRecordingTransport } from "../../../test/support/createRecordingTransport.js";

test("post reads send their request and resolve the transport outcome", async () => {
  const transport = createRecordingTransport({
    requestRoutes: {
      "community-posts:list": { ok: true, posts: { total: 0, items: [] } },
      "community-posts:get": (payload) => ({ ok: true, post: { id: payload.postId } }),
    },
  });

  assert.deepEqual(await requestPosts(transport), { ok: true, posts: { total: 0, items: [] } });
  assert.deepEqual(await requestPost(transport, "post-1"), { ok: true, post: { id: "post-1" } });
  assert.deepEqual(transport.published, [
    { topic: "community-posts", event: "list", payload: {} },
    { topic: "community-posts", event: "get", payload: { postId: "post-1" } },
  ]);
});
