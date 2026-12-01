/**
 * Post read use cases.
 * Role: Lists posts newest first and reads one post, each with its public author and like counts
 *   for the viewer, so every caller (HTTP route or gateway handler) returns the same shape.
 * Not in this file: Post creation (src/routes/postRoutes.js), like toggles
 *   (src/domain/togglePostLike.js), or how a caller learns the viewer id.
 * Key dependencies: posts.json and users.json via the JSON store; src/domain/auth.js;
 *   src/domain/postLikes.js; src/domain/useCaseCodes.js.
 * See also: src/routes/postRoutes.js.
 */

const { buildPublicUser } = require("./auth");
const { attachLikeCountsToPosts, readPostLikesData } = require("./postLikes");
const { POST_NOT_FOUND_CODE } = require("./useCaseCodes");

/**
 * @param {object} jsonStore - JSON file store.
 * @returns {Promise<Record<string, object>>} Public users by id.
 */
async function readPublicUsersById(jsonStore) {
  const usersData = await jsonStore.readJsonFile("users.json");
  return usersData.reduce((usersById, userRecord) => {
    usersById[userRecord.id] = buildPublicUser(userRecord);
    return usersById;
  }, {});
}

/**
 * @param {{ jsonStore: object, viewerUserId?: string | null }} listInput - Store and optional viewer.
 * @returns {Promise<{ ok: true, result: { total: number, items: object[] } }>}
 */
async function listPosts({ jsonStore, viewerUserId = null }) {
  const postsData = await jsonStore.readJsonFile("posts.json");
  const usersById = await readPublicUsersById(jsonStore);
  const postsWithAuthor = postsData
    .map((postRecord) => ({ ...postRecord, author: usersById[postRecord.authorId] || null }))
    .sort(
      (firstPost, secondPost) =>
        new Date(secondPost.createdAt).getTime() - new Date(firstPost.createdAt).getTime(),
    );
  const postLikesData = await readPostLikesData(jsonStore);
  const items = attachLikeCountsToPosts(postsWithAuthor, postLikesData, viewerUserId);
  return { ok: true, result: { total: items.length, items } };
}

/**
 * @param {{ jsonStore: object, postId: string, viewerUserId?: string | null }} getInput - Store, post id, and optional viewer.
 * @returns {Promise<{ ok: true, result: object } | { ok: false, code: string }>}
 */
async function getPost({ jsonStore, postId, viewerUserId = null }) {
  const postsData = await jsonStore.readJsonFile("posts.json");
  const matchingPost = postsData.find((post) => post.id === postId);
  if (!matchingPost) {
    return { ok: false, code: POST_NOT_FOUND_CODE };
  }
  const usersById = await readPublicUsersById(jsonStore);
  const postWithAuthor = { ...matchingPost, author: usersById[matchingPost.authorId] || null };
  const postLikesData = await readPostLikesData(jsonStore);
  const [postWithLikes] = attachLikeCountsToPosts([postWithAuthor], postLikesData, viewerUserId);
  return { ok: true, result: postWithLikes };
}

module.exports = { getPost, listPosts };
