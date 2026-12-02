/**
 * Serves post routes for the mock data service.
 * Role: Handles GET and POST /posts, mounted at /api.
 * Not in this file: Token helpers (src/domain/auth.js), the creation use case
 *   (src/domain/createPost.js), the admin broadcast implementation
 *   (src/infrastructure/adminEvents.js), or the like toggle/stream
 *   (src/infrastructure/postLikeEvents.js; main: src/routes/postLikeRoutes.js;
 *   mesh: src/inbound/postLikeHandler.js).
 * Key dependencies: posts.json and users.json via the JSON store; src/domain/posts.js for reads.
 * See also: src/server.js; src/routes/adminRoutes.js (admin live-notifications stream).
 */

const express = require("express");
const { resolveAuthenticatedUserId } = require("../domain/auth");
const { createPost } = require("../domain/createPost");
const { getPost, listPosts } = require("../domain/posts");
const { INVALID_REQUEST_CODE, USER_NOT_FOUND_CODE } = require("../domain/useCaseCodes");

const POST_CREATE_FAILURES = Object.freeze({
  [USER_NOT_FOUND_CODE]: { status: 404, message: "User not found" },
  [INVALID_REQUEST_CODE]: { status: 400, message: "Post content is required" },
});

/**
 * Creates the post router.
 *
 * @param {{ readJsonFile: (fileName: string) => Promise<any>, writeJsonFile: (fileName: string, data: any) => Promise<void>, readJsonFileWithDefault: (fileName: string, defaultValue: any) => Promise<any> }} jsonStore - JSON file store bound to the data directory.
 * @param {{ broadcastEvent: (eventType: string, payload: object) => void }} adminEventStream - Broadcaster notified when a new post is created.
 * @param {{ broadcastPostCreated: (post: object) => void }} postLikeEventStream - Social live-updates registry; reused here to push the new post to every open social tab, over the same connection likes already use.
 * @param {{ broadcastNotificationChanged: (userId: string, shell: string, notification: object) => void }} [notificationInboxEventStream] - Broadcaster for notification inbox rows.
 * @returns {import("express").Router} Router with the /posts routes.
 */
function createPostRouter(jsonStore, adminEventStream, postLikeEventStream, notificationInboxEventStream) {
  const router = express.Router();

  /**
   * @param {import("express").Request} request - Incoming request.
   * @returns {Promise<string | null>} The viewer id from a valid Bearer token, or null for guests.
   */
  async function resolveViewerUserId(request) {
    const sessionRevocations = await jsonStore.readJsonFileWithDefault("sessionRevocations.json", []);
    return resolveAuthenticatedUserId(request.headers.authorization, sessionRevocations);
  }

  router.get("/posts", async (request, response) => {
    try {
      const outcome = await listPosts({ jsonStore, viewerUserId: await resolveViewerUserId(request) });
      response.json(outcome.result);
    } catch (error) {
      response.status(500).json({
        message: "Unable to load posts",
        details: error.message,
      });
    }
  });

  router.get("/posts/:postId", async (request, response) => {
    try {
      const outcome = await getPost({
        jsonStore,
        postId: request.params.postId,
        viewerUserId: await resolveViewerUserId(request),
      });
      if (!outcome.ok) {
        response.status(404).json({ message: "Post not found" });
        return;
      }
      response.json(outcome.result);
    } catch (error) {
      response.status(500).json({
        message: "Unable to load post",
        details: error.message,
      });
    }
  });

  router.post("/posts", async (request, response) => {
    try {
      const sessionRevocations = await jsonStore.readJsonFileWithDefault("sessionRevocations.json", []);
      const userIdFromToken = resolveAuthenticatedUserId(request.headers.authorization, sessionRevocations);
      if (!userIdFromToken) {
        response.status(401).json({ message: "Missing or invalid token" });
        return;
      }

      const createResult = await createPost({
        jsonStore,
        userId: userIdFromToken,
        payload: request.body,
        streams: {
          admin: adminEventStream,
          communityPosts: postLikeEventStream,
          notificationInbox: notificationInboxEventStream,
        },
      });
      if (!createResult.ok) {
        const failure = POST_CREATE_FAILURES[createResult.code];
        response.status(failure.status).json({ message: failure.message });
        return;
      }

      response.status(201).json(createResult.result);
    } catch (error) {
      response.status(500).json({
        message: "Unable to create post",
        details: error.message,
      });
    }
  });

  return router;
}

module.exports = { createPostRouter };
