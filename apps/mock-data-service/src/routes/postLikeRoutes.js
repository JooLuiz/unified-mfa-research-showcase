/**
 * Serves the post like route for the mock data service.
 * Role: Handles POST /posts/:id/like, mounted at /api, pushes live counts and notifies the author.
 * Not in this file: Like rules (src/domain/postLikes.js) or post reads (src/routes/postRoutes.js).
 * Key dependencies: posts.json and users.json via the JSON store, the event hub, the notification publisher.
 * See also: src/infrastructure/eventHub.js.
 */

const express = require("express");
const { extractUserIdFromToken } = require("../domain/auth");
const { findLikeRefusal, togglePostLike } = require("../domain/postLikes");
const { buildPostLikedNotification } = require("../domain/notifications");

/** Public SSE channel carrying like counts. */
const LIKES_CHANNEL = "likes";
const LIKES_CHANGED_EVENT = "post.likes-changed";

/**
 * Creates the post like router.
 *
 * POST /posts/:id/like. Auth: Bearer token. Toggles the caller's like.
 * Output: { postId, likes, liked }. 401 without token, 404 unknown post, 403 on the caller's own post.
 *
 * @param {{ jsonStore: object, eventHub: object, notificationPublisher: object }} dependencies
 * @returns {import("express").Router} Router with the like route.
 */
function createPostLikeRouter({ jsonStore, eventHub, notificationPublisher }) {
  const router = express.Router();

  router.post("/posts/:id/like", async (request, response) => {
    try {
      const userId = extractUserIdFromToken(request.headers.authorization);
      if (!userId) {
        response.status(401).json({ message: "Missing or invalid token" });
        return;
      }

      const usersData = await jsonStore.readJsonFile("users.json");
      const liker = usersData.find((userRecord) => userRecord.id === userId);
      if (!liker) {
        response.status(404).json({ message: "User not found" });
        return;
      }

      const postsData = await jsonStore.readJsonFile("posts.json");
      const postIndex = postsData.findIndex((postRecord) => postRecord.id === request.params.id);
      if (postIndex === -1) {
        response.status(404).json({ message: "Post not found" });
        return;
      }

      const refusal = findLikeRefusal(postsData[postIndex], userId);
      if (refusal) {
        response.status(403).json({ message: "You cannot like your own post", reason: refusal });
        return;
      }

      const { post: updatedPost, liked } = togglePostLike(postsData[postIndex], userId);
      postsData[postIndex] = updatedPost;
      await jsonStore.writeJsonFile("posts.json", postsData);

      const likesPayload = { postId: updatedPost.id, likes: updatedPost.likes };
      eventHub.publish({ channel: LIKES_CHANNEL, event: LIKES_CHANGED_EVENT, data: likesPayload });
      if (liked) {
        await notificationPublisher.notifySafely(() => [
          buildPostLikedNotification(updatedPost, liker),
        ]);
      }

      response.json({ ...likesPayload, liked });
    } catch (error) {
      response.status(500).json({ message: "Unable to update like", details: error.message });
    }
  });

  return router;
}

module.exports = { createPostLikeRouter, LIKES_CHANNEL, LIKES_CHANGED_EVENT };
