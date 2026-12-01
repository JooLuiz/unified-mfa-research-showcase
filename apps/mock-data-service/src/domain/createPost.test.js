/**
 * Verifies the post creation use case.
 * Role: Calls createPost with an in-memory store and recording broadcasters, and checks the
 *   returned post, the stored file, and the broadcasts.
 * Not in this file: HTTP status mapping (src/routes/postRoutes.test.js).
 * Key dependencies: node:test; src/domain/createPost.js; test/invokeRouter.js; test/recordCalls.js.
 * See also: src/domain/createPost.js.
 */

const assert = require("node:assert/strict");
const test = require("node:test");
const { createPost } = require("./createPost");
const { INVALID_REQUEST_CODE, USER_NOT_FOUND_CODE } = require("./useCaseCodes");
const { createMemoryJsonStore } = require("../../test/invokeRouter");
const { recordCalls } = require("../../test/recordCalls");

const author = { id: "u-1", username: "ada", fullName: "Ada", password: "secret", role: "customer" };

function createStreams() {
  return {
    admin: recordCalls(["broadcastEvent"]),
    communityPosts: recordCalls(["broadcastPostCreated"]),
  };
}

function createStore() {
  return createMemoryJsonStore({
    "users.json": [author],
    "posts.json": [{ id: "post-old", authorId: "u-1" }],
  });
}

test("createPost stores the post first and broadcasts it with its public author", async () => {
  const store = createStore();
  const streams = createStreams();

  const outcome = await createPost({
    jsonStore: store,
    userId: "u-1",
    payload: { content: "  Hello  ", imageUrl: "  " },
    streams,
  });

  assert.equal(outcome.ok, true);
  assert.equal(outcome.result.content, "Hello");
  assert.equal(outcome.result.imageUrl, null);
  assert.equal(outcome.result.author.username, "ada");
  assert.equal(outcome.result.author.password, undefined);
  assert.deepEqual(
    store.files["posts.json"].map((post) => post.id),
    [outcome.result.id, "post-old"],
  );
  assert.deepEqual(streams.admin.calls, [["broadcastEvent", "post_created", outcome.result]]);
  assert.deepEqual(streams.communityPosts.calls, [["broadcastPostCreated", outcome.result]]);
});

test("createPost rejects empty content without writing", async () => {
  const store = createStore();
  const streams = createStreams();

  const outcome = await createPost({ jsonStore: store, userId: "u-1", payload: { content: " " }, streams });

  assert.deepEqual(outcome, { ok: false, code: INVALID_REQUEST_CODE });
  assert.equal(store.files["posts.json"].length, 1);
  assert.deepEqual(streams.communityPosts.calls, []);
});

test("createPost rejects an unknown author", async () => {
  const outcome = await createPost({
    jsonStore: createStore(),
    userId: "u-gone",
    payload: { content: "Hello" },
    streams: createStreams(),
  });

  assert.deepEqual(outcome, { ok: false, code: USER_NOT_FOUND_CODE });
});
