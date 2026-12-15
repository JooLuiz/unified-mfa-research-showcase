/**
 * Toggles post likes for the social media shell.
 * Role: Owns the like HTTP command, keeps shell state in step and shows the "Post Liked" toast.
 * Not in this file: The like button (social-media-posts) or live counts (SSE in social-media-posts).
 * Key dependencies: Mock data service POST /api/posts/:id/like; src/notifications/notificationBus.js.
 * See also: src/utils/postFeedProps.js.
 */

import { MOCK_API_BASE_URL } from "../utils/constants";
import fetchJson from "../utils/fetchJson";
import { notify } from "../notifications/notificationBus";

function applyLikeToState(appState, { postId, likes, liked }) {
  appState.posts = appState.posts.map((post) =>
    post.id === postId ? { ...post, likes, likedByCurrentUser: liked } : post,
  );
}

/**
 * Likes or unlikes a post for the signed-in user.
 *
 * @param {object} appState - Shell state with the session and posts.
 * @param {string} postId - Post to toggle.
 * @returns {Promise<{ ok: boolean, liked?: boolean, likes?: number }>} New like state.
 * @sideEffects Updates appState.posts and shows a toast.
 */
async function togglePostLike(appState, postId) {
  if (!appState.authToken) {
    notify({ type: "error", title: "Like not saved", message: "Sign in to like posts." });
    return { ok: false };
  }
  try {
    const result = await fetchJson(
      `${MOCK_API_BASE_URL}/posts/${encodeURIComponent(postId)}/like`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${appState.authToken}` },
      },
    );
    applyLikeToState(appState, result);
    if (result.liked) {
      notify({ type: "success", title: "Post Liked", message: "You liked this post." });
    }
    return { ok: true, liked: result.liked, likes: result.likes };
  } catch (error) {
    console.warn("togglePostLike - error");
    console.warn(error);
    notify({ type: "error", title: "Like not saved", message: "Please try again." });
    return { ok: false };
  }
}

export { togglePostLike };
