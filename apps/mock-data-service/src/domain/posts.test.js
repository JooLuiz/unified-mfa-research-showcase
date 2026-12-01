/**
 * Verifies the post read use cases.
 * Role: Calls listPosts and getPost with an in-memory store and checks order, authors, and like
 *   counts for the viewer.
 * Not in this file: Like toggles (src/domain/togglePostLike.test.js) or HTTP status mapping
 *   (src/routes/postRoutes.test.js).
 * Key dependencies: node:test; src/domain/posts.js; test/invokeRouter.js.
 * See also: src/domain/posts.js.
 */

const assert = require("node:assert/strict");
const test = require("node:test");
const { getPost, listPosts } = require("./posts");
const { POST_NOT_FOUND_CODE } = require("./useCaseCodes");
const { createMemoryJsonStore } = require("../../test/invokeRouter");

function createStore() {
  return createMemoryJsonStore({
    "users.json": [{ id: "u-1", username: "ada", password: "secret" }],
    "posts.json": [
      { id: "post-old", authorId: "u-1", createdAt: "2026-01-01T00:00:00.000Z" },
      { id: "post-new", authorId: "u-gone", createdAt: "2026-02-01T00:00:00.000Z" },
    ],
    "postLikes.json": [{ postId: "post-old", userId: "u-1" }],
  });
}

test("listPosts lists newest first with public authors and viewer likes", async () => {
  const outcome = await listPosts({ jsonStore: createStore(), viewerUserId: "u-1" });

  assert.equal(outcome.result.total, 2);
  assert.deepEqual(
    outcome.result.items.map((post) => post.id),
    ["post-new", "post-old"],
  );
  assert.equal(outcome.result.items[0].author, null);
  assert.equal(outcome.result.items[1].author.username, "ada");
  assert.equal(outcome.result.items[1].author.password, undefined);
  assert.equal(outcome.result.items[1].likes, 1);
  assert.equal(outcome.result.items[1].likedByCurrentUser, true);
});

test("getPost returns one post for a guest viewer", async () => {
  const outcome = await getPost({ jsonStore: createStore(), postId: "post-old" });

  assert.equal(outcome.result.author.username, "ada");
  assert.equal(outcome.result.likes, 1);
  assert.equal(Boolean(outcome.result.likedByCurrentUser), false);
});

test("getPost rejects a missing post", async () => {
  assert.deepEqual(await getPost({ jsonStore: createStore(), postId: "missing" }), {
    ok: false,
    code: POST_NOT_FOUND_CODE,
  });
});
