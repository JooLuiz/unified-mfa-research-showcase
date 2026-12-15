const test = require("node:test");
const assert = require("node:assert/strict");
const { findLikeRefusal, togglePostLike, toPublicPost, LIKE_REFUSALS } = require("./postLikes");

const post = { id: "post-1", authorId: "u-1", likes: 10 };

test("like adds the user and increments the count", () => {
  const { post: liked, liked: isLiked } = togglePostLike(post, "u-2");
  assert.equal(isLiked, true);
  assert.equal(liked.likes, 11);
  assert.deepEqual(liked.likedBy, ["u-2"]);
  assert.equal(post.likedBy, undefined);
});

test("second toggle removes the like", () => {
  const once = togglePostLike(post, "u-2").post;
  const { post: unliked, liked } = togglePostLike(once, "u-2");
  assert.equal(liked, false);
  assert.equal(unliked.likes, 10);
  assert.deepEqual(unliked.likedBy, []);
});

test("count never goes below zero", () => {
  const { post: unliked } = togglePostLike({ ...post, likes: 0, likedBy: ["u-2"] }, "u-2");
  assert.equal(unliked.likes, 0);
});

test("author cannot like own post", () => {
  assert.equal(findLikeRefusal(post, "u-1"), LIKE_REFUSALS.OWN_POST);
  assert.equal(findLikeRefusal(post, "u-2"), null);
});

test("public post hides likers and reports the viewer state", () => {
  const stored = { ...post, likedBy: ["u-2"] };
  const forLiker = toPublicPost(stored, { id: "u-1" }, "u-2");
  assert.equal(forLiker.likedBy, undefined);
  assert.equal(forLiker.likedByCurrentUser, true);
  assert.deepEqual(forLiker.author, { id: "u-1" });
  assert.equal(toPublicPost(stored, null, null).likedByCurrentUser, false);
});
