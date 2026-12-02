/**
 * Creates one community post and notifies every watcher.
 * Role: One use case for post creation: author lookup, validation, persistence, admin and
 *   community broadcasts, and inbox notifications.
 * Not in this file: Post reads (src/domain/posts.js) or how a caller learns the user id or
 *   receives the outcome (HTTP status or gateway reply).
 * Key dependencies: posts.json and users.json via the JSON store; src/domain/auth.js;
 *   src/domain/identifiers.js; src/domain/notificationTriggers.js; src/domain/useCaseCodes.js.
 * See also: src/routes/postRoutes.js (POST /posts).
 */

const { buildPublicUser } = require("./auth");
const { generateIdentifier } = require("./identifiers");
const { recordPostCreatedNotifications } = require("./notificationTriggers");
const { INVALID_REQUEST_CODE, USER_NOT_FOUND_CODE, findUserById } = require("./useCaseCodes");

/**
 * @param {unknown} value - Raw form field.
 * @returns {string} Trimmed text, or "" when the field is not a string.
 */
function trimText(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Creates one post.
 *
 * @param {{
 *   jsonStore: object,
 *   userId: string,
 *   payload: { content?: unknown, imageUrl?: unknown } | null | undefined,
 *   streams: {
 *     admin: { broadcastEvent: (eventType: string, payload: object) => void },
 *     communityPosts: { broadcastPostCreated: (post: object) => void },
 *     notificationInbox?: { broadcastNotificationChanged: (userId: string, shell: string, notification: object) => void },
 *   },
 * }} createInput - Store, author, post fields, and broadcasters.
 * @returns {Promise<{ ok: true, result: object } | { ok: false, code: string }>} The post with its
 *   public author, or USER_NOT_FOUND_CODE / INVALID_REQUEST_CODE.
 * @sideEffects Writes posts.json and notificationInbox.json; broadcasts the new post.
 */
async function createPost({ jsonStore, userId, payload, streams }) {
  const author = await findUserById(jsonStore, userId);
  if (!author) {
    return { ok: false, code: USER_NOT_FOUND_CODE };
  }
  const content = trimText(payload?.content);
  if (!content) {
    return { ok: false, code: INVALID_REQUEST_CODE };
  }

  const newPost = {
    id: generateIdentifier("post"),
    authorId: author.id,
    content,
    imageUrl: trimText(payload?.imageUrl) || null,
    createdAt: new Date().toISOString(),
    likes: 0,
    comments: 0,
  };
  const postsData = await jsonStore.readJsonFile("posts.json");
  await jsonStore.writeJsonFile("posts.json", [newPost, ...postsData]);

  const postWithAuthor = { ...newPost, author: buildPublicUser(author) };
  streams.admin.broadcastEvent("post_created", postWithAuthor);
  streams.communityPosts.broadcastPostCreated(postWithAuthor);
  if (streams.notificationInbox) {
    await recordPostCreatedNotifications({
      jsonStore,
      notificationInboxEventStream: streams.notificationInbox,
      post: postWithAuthor,
    });
  }
  return { ok: true, result: postWithAuthor };
}

module.exports = { createPost };
