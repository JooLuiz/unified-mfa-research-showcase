/**
 * Post likes for the mock data service.
 * Role: Toggles a user's like on a post and shapes posts for API output.
 * Not in this file: Persistence, SSE delivery, or HTTP routes (src/routes/postRoutes.js).
 * Key dependencies: None (pure functions).
 * See also: src/routes/postRoutes.js.
 */

/** Reason a like is refused. */
const LIKE_REFUSALS = {
  OWN_POST: "own-post",
};

/**
 * Users who liked the post.
 *
 * @param {{ likedBy?: string[] }} post - Stored post.
 * @returns {string[]} User ids.
 */
function readLikedBy(post) {
  return Array.isArray(post.likedBy) ? post.likedBy : [];
}

/**
 * Tells why a user may not like a post.
 *
 * @param {{ authorId: string }} post - Stored post.
 * @param {string} userId - User trying to like.
 * @returns {string|null} A LIKE_REFUSALS value, or null when allowed.
 */
function findLikeRefusal(post, userId) {
  return post.authorId === userId ? LIKE_REFUSALS.OWN_POST : null;
}

/**
 * Likes the post, or removes the like when the user already liked it.
 *
 * @param {object} post - Stored post.
 * @param {string} userId - User toggling.
 * @returns {{ post: object, liked: boolean }} Updated post (new object) and the new like state.
 */
function togglePostLike(post, userId) {
  const likedBy = readLikedBy(post);
  const currentLikes = Number(post.likes) || 0;
  if (likedBy.includes(userId)) {
    return {
      post: {
        ...post,
        likedBy: likedBy.filter((likerId) => likerId !== userId),
        likes: Math.max(0, currentLikes - 1),
      },
      liked: false,
    };
  }
  return {
    post: { ...post, likedBy: [...likedBy, userId], likes: currentLikes + 1 },
    liked: true,
  };
}

/**
 * Post as sent to clients: no liker list, author embedded, like state for the viewer.
 *
 * @param {object} post - Stored post.
 * @param {object|null} author - Public author record.
 * @param {string|null} viewerId - Signed-in user, if any.
 * @returns {object} Public post.
 */
function toPublicPost(post, author, viewerId) {
  const { likedBy: _likedBy, ...publicFields } = post;
  return {
    ...publicFields,
    likes: Number(post.likes) || 0,
    author,
    likedByCurrentUser: Boolean(viewerId) && readLikedBy(post).includes(viewerId),
  };
}

module.exports = { LIKE_REFUSALS, findLikeRefusal, togglePostLike, toPublicPost };
