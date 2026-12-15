/**
 * Serves the server-sent events endpoint for the mock data service.
 * Role: Handles GET /events, mounted at /api, and hands accepted connections to the event hub.
 * Not in this file: Connection bookkeeping (src/infrastructure/eventHub.js) or session state.
 * Key dependencies: users.json via the JSON store, the session registry, and the event hub.
 * See also: src/server.js.
 */

const express = require("express");
const { extractUserIdFromToken } = require("../domain/auth");

/** Channels a visitor (no token) may subscribe to. */
const PUBLIC_CHANNELS = new Set(["stock", "likes", "posts"]);

/**
 * Parses the comma-separated channels query value.
 *
 * @param {unknown} rawChannels - Value of the channels query parameter.
 * @returns {string[]} Unique, non-empty channel names.
 */
function parseChannels(rawChannels) {
  if (typeof rawChannels !== "string") {
    return [];
  }
  const names = rawChannels.split(",").map((name) => name.trim()).filter(Boolean);
  return [...new Set(names)];
}

/**
 * Creates the events router.
 *
 * GET /events?channels=a,b&token=... Auth: optional token in the query (EventSource cannot send headers).
 * Visitors may only open public channels. Output: a text/event-stream starting with a `ready` event.
 *
 * @param {{ jsonStore: object, sessionRegistry: object, eventHub: object }} dependencies
 * @returns {import("express").Router} Router with the events route.
 */
function createEventRouter({ jsonStore, sessionRegistry, eventHub }) {
  const router = express.Router();

  router.get("/events", async (request, response) => {
    const channels = parseChannels(request.query.channels);
    if (channels.length === 0) {
      response.status(400).json({ message: "At least one channel is required" });
      return;
    }

    const token = typeof request.query.token === "string" ? request.query.token : null;
    if (!token) {
      const privateChannels = channels.filter((name) => !PUBLIC_CHANNELS.has(name));
      if (privateChannels.length > 0) {
        response.status(401).json({ message: "Login required", channels: privateChannels });
        return;
      }
      eventHub.addClient({ response, channels });
      return;
    }

    if (!sessionRegistry.isSessionActive(token)) {
      response.status(401).json({ message: "Session is not active" });
      return;
    }

    try {
      const userId = extractUserIdFromToken(token);
      const usersData = await jsonStore.readJsonFile("users.json");
      const userRecord = usersData.find((user) => user.id === userId);
      if (!userRecord) {
        response.status(401).json({ message: "Unknown user" });
        return;
      }
      eventHub.addClient({
        response,
        userId,
        role: userRecord.role || "customer",
        token,
        channels,
      });
    } catch (error) {
      response.status(500).json({ message: "Unable to open events", details: error.message });
    }
  });

  return router;
}

module.exports = { createEventRouter, parseChannels, PUBLIC_CHANNELS };
