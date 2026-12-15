/**
 * Serves post routes for the mock data service.
 * Role: Handles GET /posts, GET /posts/:id and POST /posts, mounted at /api, and publishes
 *   post.created on the public `posts` channel.
 * Not in this file: Token helpers (src/domain/auth.js) or id generation (src/domain/identifiers.js).
 * Key dependencies: posts.json and users.json via the JSON store, the event hub.
 * See also: src/server.js.
 */

const express = require("express");
const { buildPublicUser, extractUserIdFromToken } = require("../domain/auth");
const { generateIdentifier } = require("../domain/identifiers");
const { toPublicPost } = require("../domain/postLikes");

const POSTS_CHANNEL = "posts";
const POST_CREATED_EVENT = "post.created";

/**
 * Maps user ids to public user records.
 *
 * @param {object[]} usersData - Stored users.
 * @returns {Record<string, object>} Public users by id.
 */
function buildPublicUsersById(usersData) {
  return usersData.reduce((accumulator, userRecord) => {
    accumulator[userRecord.id] = buildPublicUser(userRecord);
    return accumulator;
  }, {});
}

/**
 * Creates the post router.
 *
 * @param {{ readJsonFile: (fileName: string) => Promise<any>, writeJsonFile: (fileName: string, data: any) => Promise<void> }} jsonStore - JSON file store bound to the data directory.
 * @param {{ eventHub: { publish: Function } }} services - Hub that publishes post.created.
 * @returns {import("express").Router} Router with the /posts routes.
 */
function createPostRouter(jsonStore, { eventHub }) {
  const router = express.Router();

  router.get("/posts", async (request, response) => {
    try {
      const viewerId = extractUserIdFromToken(request.headers.authorization);
      const postsData = await jsonStore.readJsonFile("posts.json");
      const usersById = buildPublicUsersById(await jsonStore.readJsonFile("users.json"));

      const postsWithAuthor = postsData
        .map((postRecord) =>
          toPublicPost(postRecord, usersById[postRecord.authorId] || null, viewerId),
        )
        .sort((firstPost, secondPost) =>
          new Date(secondPost.createdAt).getTime() - new Date(firstPost.createdAt).getTime(),
        );

      response.json({
        total: postsWithAuthor.length,
        items: postsWithAuthor,
      });
    } catch (error) {
      response.status(500).json({
        message: "Unable to load posts",
        details: error.message,
      });
    }
  });

  router.get("/posts/:id", async (request, response) => {
    try {
      const viewerId = extractUserIdFromToken(request.headers.authorization);
      const postsData = await jsonStore.readJsonFile("posts.json");
      const postRecord = postsData.find((candidate) => candidate.id === request.params.id);
      if (!postRecord) {
        response.status(404).json({ message: "Post not found" });
        return;
      }
      const usersById = buildPublicUsersById(await jsonStore.readJsonFile("users.json"));
      response.json(toPublicPost(postRecord, usersById[postRecord.authorId] || null, viewerId));
    } catch (error) {
      response.status(500).json({
        message: "Unable to load post",
        details: error.message,
      });
    }
  });

  router.post("/posts", async (request, response) => {
    try {
      const userIdFromToken = extractUserIdFromToken(request.headers.authorization);
      if (!userIdFromToken) {
        response.status(401).json({ message: "Missing or invalid token" });
        return;
      }

      const usersData = await jsonStore.readJsonFile("users.json");
      const matchingUser = usersData.find(
        (userRecord) => userRecord.id === userIdFromToken,
      );
      if (!matchingUser) {
        response.status(404).json({ message: "User not found" });
        return;
      }

      const postPayload = request.body || {};
      const trimmedContent =
        typeof postPayload.content === "string" ? postPayload.content.trim() : "";
      if (!trimmedContent) {
        response.status(400).json({ message: "Post content is required" });
        return;
      }

      const trimmedImageUrl =
        typeof postPayload.imageUrl === "string" ? postPayload.imageUrl.trim() : "";

      const newPost = {
        id: generateIdentifier("post"),
        authorId: matchingUser.id,
        content: trimmedContent,
        imageUrl: trimmedImageUrl || null,
        createdAt: new Date().toISOString(),
        likes: 0,
        comments: 0,
      };

      const postsData = await jsonStore.readJsonFile("posts.json");
      const updatedPosts = [newPost, ...postsData];
      await jsonStore.writeJsonFile("posts.json", updatedPosts);

      const author = buildPublicUser(matchingUser);
      eventHub.publish({
        channel: POSTS_CHANNEL,
        event: POST_CREATED_EVENT,
        data: toPublicPost(newPost, author, null),
      });
      response.status(201).json(toPublicPost(newPost, author, matchingUser.id));
    } catch (error) {
      response.status(500).json({
        message: "Unable to create post",
        details: error.message,
      });
    }
  });

  return router;
}

module.exports = { createPostRouter, POSTS_CHANNEL, POST_CREATED_EVENT };
